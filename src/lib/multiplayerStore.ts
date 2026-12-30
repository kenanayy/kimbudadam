import { MultiplayerRoom, MultiplayerPlayer } from "@/types/multiplayer";
import { getFame } from "@/data/fame";
import { PLAYERS, GUESSABLE_PLAYERS } from "@/data/players";
import { getStore } from "@netlify/blobs";

// Next.js dev reloads ve serverless process'lerde kaybolmaması için globalThis kullanımı
declare global {
  var __multiplayer_rooms: Map<string, MultiplayerRoom> | undefined;
}

if (!globalThis.__multiplayer_rooms) {
  globalThis.__multiplayer_rooms = new Map<string, MultiplayerRoom>();
}

const memoryRooms = globalThis.__multiplayer_rooms;

/**
 * Netlify Blobs Kalıcı Deposu (Tüm sunucu ve lambdalar arasında paylaşımlı)
 * Netlify ortamında otomatik çalışır, yerel geliştirmede sessizce RAM'e fallback yapar.
 */
const STORE_TIMEOUT_MS = 4000;

/** Depodan gelen son hata; sorun ararken yanıt başlığında görünür */
let lastStoreFailure = "";

/**
 * Kütüphane hatalı isteği 5'er saniye arayla 5 kez yineler ve sunucu süresini doldurur.
 * Burada kısa sürede bir kez yinelenir; yine olmazsa yinelenmeyen bir hata (424) döner,
 * böylece loadRoom öbür okuma yoluna geçebilir.
 */
const quickFetch: typeof fetch = async (input, init) => {
  for (let attempt = 0; attempt < 2; attempt++) {
    let failure: string;
    try {
      const response = await fetch(input, {
        ...init,
        cache: "no-store",
        signal: AbortSignal.timeout(STORE_TIMEOUT_MS),
      });
      if (response.status < 500 && response.status !== 429) return response;
      failure = String(response.status);
    } catch (error) {
      failure = error instanceof Error ? error.name : "network";
    }
    lastStoreFailure = `${init?.method ?? "GET"} ${failure}`;
    console.error("1v1 deposu:", lastStoreFailure);
    if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 150));
  }
  return new Response(null, { status: 424 });
};

function getBlobStore() {
  try {
    return getStore({ name: "multiplayer_rooms", fetch: quickFetch });
  } catch {
    return null;
  }
}

interface LoadedRoom {
  room: MultiplayerRoom;
  /** Kaydederken aranacak koşul: okuduğumuz sürüm hâlâ güncel mi? */
  condition: SaveCondition;
}

type SaveCondition = { onlyIfMatch: string } | { onlyIfNew: true } | undefined;

/** "strong" okuma hata verdiyse bu ana kadar yalnızca "eventual" okunur */
let skipStrongUntil = 0;

/**
 * Odayı önce Netlify Blobs'tan, bulunamazsa yerel RAM'den getirir.
 * Varsayılan "eventual" okuma eski veri döndürebildiği için (kurulan oda diğer
 * oyuncuya "bulunamadı" görünür) önce "strong" okuma denenir.
 */
async function loadRoom(code: string): Promise<LoadedRoom | null> {
  const cleanCode = sanitizeInput(code, 6).toUpperCase();
  if (!cleanCode) return null;

  const store = getBlobStore();
  if (store) {
    const order = Date.now() < skipStrongUntil ? (["eventual"] as const) : (["strong", "eventual"] as const);
    for (const consistency of order) {
      try {
        const entry = await store.getWithMetadata(cleanCode, { type: "json", consistency });
        if (entry?.data && typeof entry.data === "object" && "code" in entry.data) {
          return {
            room: entry.data as MultiplayerRoom,
            // Etiket gelmezse çakışma denetlenemez; koşulsuz yazılır
            condition: entry.etag ? { onlyIfMatch: entry.etag } : undefined,
          };
        }
        break; // Okuma başarılı ama oda yok
      } catch {
        // Bu okuma türü çalışmıyorsa sıradakini dene ve bir süre hiç deneme
        if (consistency === "strong") skipStrongUntil = Date.now() + 5 * 60 * 1000;
      }
    }
  }

  const memoryRoom = memoryRooms.get(cleanCode);
  if (memoryRoom && isExpired(memoryRoom)) return null;
  return memoryRoom ? { room: memoryRoom, condition: { onlyIfNew: true } } : null;
}

/**
 * Odayı kaydeder. Oda okunduktan sonra başka bir istek onu değiştirdiyse
 * üzerine yazmaz ve false döner.
 */
async function saveRoom(room: MultiplayerRoom, condition: SaveCondition): Promise<boolean> {
  const store = getBlobStore();
  if (store) {
    try {
      const { modified } = await store.setJSON(room.code, room, condition);
      if (!modified) return false;
    } catch {
      // Blobs erişilemiyorsa RAM ile devam et
    }
  }
  memoryRooms.set(room.code, room);
  return true;
}

/**
 * Odayı okur, değiştirir ve kaydeder. İki oyuncu aynı anda işlem yaparsa güncel
 * odayla yeniden dener; böylece tahmin, gol veya emoji kaybolmaz.
 * `change` hata metni döndürürse hiçbir şey kaydedilmez.
 */
async function updateRoom(
  code: string,
  change: (room: MultiplayerRoom) => { error: string } | void
): Promise<{ room: MultiplayerRoom } | { error: string }> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const loaded = await loadRoom(code);
    if (!loaded) return { error: "Oda bulunamadı" };

    const failure = change(loaded.room);
    if (failure) return failure;

    if (await saveRoom(loaded.room, loaded.condition)) return { room: loaded.room };
    await new Promise((resolve) => setTimeout(resolve, 40 + Math.random() * 120));
  }
  return { error: "Sunucu yoğun, lütfen tekrar deneyin" };
}

/** Oyuncunun bu odadaki rolünü bulur */
function findRole(room: MultiplayerRoom, playerId: string): "host" | "guest" | null {
  if (!playerId) return null;
  if (room.host.id === playerId) return "host";
  if (room.guest?.id === playerId) return "guest";
  return null;
}

const NOT_IN_ROOM = { error: "Geçersiz veya yetkisiz oyuncu kimliği" };

/** Turu bitirir, golü yazar ve sıradaki geçişi zamanlar */
function endRound(room: MultiplayerRoom, winnerId: string | null, notice: string): void {
  room.status = "ROUND_OVER";
  room.roundWinnerId = winnerId;
  room.transitionAt = Date.now() + 3500; // 3.5 saniye sonra sonraki tura geç
  room.actionNotice = notice;
  if (winnerId) {
    if (room.host.id === winnerId) room.host.score += 1;
    else if (room.guest?.id === winnerId) room.guest.score += 1;
  }
}

// Güvenlik & Bellek Sınırları
const MAX_CONCURRENT_ROOMS = 500;
const ALLOWED_EMOJIS = new Set([
  "🔥", "👏", "😱", "😂", "⚽", "🧤", "🤫", "🎯", "👑", "💪", "👀", "🤦‍♂️", "🥶", "🤝", "🎉"
]);

/**
 * Kullanıcı girdilerini temizler (XSS & UI Bozulma Koruması)
 */
function sanitizeInput(str: unknown, maxLen: number = 20): string {
  if (typeof str !== "string") return "";
  return str
    .replace(/[<>&"'/`]/g, "")
    .trim()
    .slice(0, maxLen);
}

/**
 * 5 adet rastgele futbolcu seçer
 */
function pickRandomPlayerIds(count: number = 5): string[] {
  // 1v1 süreli olduğu için yalnızca meraklısının bildiği futbolcular sorulmaz
  const pool = GUESSABLE_PLAYERS.filter((p) => getFame(p.id) <= 3);
  const size = Math.min(count, pool.length);
  // Fisher-Yates: her futbolcunun çıkma ihtimali eşit olur
  for (let i = 0; i < size; i++) {
    const j = i + Math.floor(Math.random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, size).map((p) => p.id);
}

/**
 * Güvenli ve çakışmasız oda kodu üretir (Sonsuz özyineleme/recursion engellendi)
 */
async function generateRoomCode(): Promise<string> {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const numbers = "23456789";

  for (let attempt = 0; attempt < 30; attempt++) {
    let code = "";
    for (let i = 0; i < 2; i++) {
      code += letters.charAt(Math.floor(Math.random() * letters.length));
    }
    for (let i = 0; i < 2; i++) {
      code += numbers.charAt(Math.floor(Math.random() * numbers.length));
    }
    const existing = await loadRoom(code);
    if (!existing) {
      return code;
    }
  }

  // Aşırı yoğunluk durumunda 6 haneli benzersiz güvenli kod
  return "M" + Math.random().toString(36).substring(2, 7).toUpperCase();
}

const ROOM_IDLE_LIMIT_MS = 60 * 60 * 1000;
const OPPONENT_AWAY_MS = 25 * 1000;

/** Son 1 saattir hiçbir oyuncunun uğramadığı oda terk edilmiş sayılır */
function isExpired(room: MultiplayerRoom): boolean {
  const lastActive = Math.max(
    room.createdAt,
    room.host?.lastActive || 0,
    room.guest?.lastActive || 0
  );
  return Date.now() - lastActive > ROOM_IDLE_LIMIT_MS;
}

async function deleteRoom(code: string): Promise<void> {
  memoryRooms.delete(code);
  try {
    await getBlobStore()?.delete(code);
  } catch {}
}

/**
 * Terk edilmiş odaları siler. Her yeni odada depodan rastgele birkaç oda denetlenir;
 * böylece istek yavaşlamaz ve eski odalar zamanla tamamen temizlenir.
 */
async function cleanupExpiredRooms() {
  const codes = new Set<string>();
  for (const [code, room] of memoryRooms.entries()) {
    if (isExpired(room)) codes.add(code);
  }
  await Promise.all([...codes].map(deleteRoom));

  const store = getBlobStore();
  if (!store) return;
  try {
    const { blobs } = await store.list();
    const sample = blobs.sort(() => Math.random() - 0.5).slice(0, 12);
    await Promise.all(
      sample.map(async ({ key }) => {
        const room = (await store.get(key, { type: "json" })) as MultiplayerRoom | null;
        if (room && isExpired(room)) await deleteRoom(key);
      })
    );
  } catch {}
}

/**
 * 🛡️ HİLE KORUMASI: İstemciye giden oda verisini sansürler
 * Oyuncu kimliği parola gibidir: herkese yalnızca kendi kimliği gönderilir, rakibinki
 * "host" / "guest" olarak görünür. Aksi halde rakibin adına oynanabilir.
 * Tur devam ederken gizli futbolcu kimliği (ID, İsim, Fotoğraf) asla istemciye gönderilmez!
 * Yalnızca o turun kulüp transfer rotası gönderilir.
 */
export function sanitizeRoomForClient(rawRoom: MultiplayerRoom, viewerId?: string): MultiplayerRoom {
  const targetId = rawRoom.playerIds?.[rawRoom.currentRoundIndex];
  const targetPlayer = PLAYERS.find((p) => p.id === targetId);

  const isRoundFinished = rawRoom.status === "ROUND_OVER" || rawRoom.status === "GAME_OVER";

  const { host, guest } = rawRoom;
  const toPublicId = (id: string): string => {
    if (id === viewerId) return id;
    if (id === host.id) return "host";
    if (id === guest?.id) return "guest";
    return "unknown";
  };
  const viewerRole = viewerId ? findRole(rawRoom, viewerId) : null;
  const opponent = viewerRole === "host" ? guest : viewerRole === "guest" ? host : null;

  return {
    ...rawRoom,
    host: { ...host, id: toPublicId(host.id) },
    guest: guest ? { ...guest, id: toPublicId(guest.id) } : null,
    roundWinnerId: rawRoom.roundWinnerId ? toPublicId(rawRoom.roundWinnerId) : null,
    recentGuesses: (rawRoom.recentGuesses || []).map((g) => ({
      ...g,
      playerId: toPublicId(g.playerId),
    })),
    latestReaction: rawRoom.latestReaction && {
      ...rawRoom.latestReaction,
      senderId: toPublicId(rawRoom.latestReaction.senderId),
    },
    rematchVotes: rawRoom.rematchVotes.map(toPublicId),
    isOpponentAway: Boolean(opponent && Date.now() - opponent.lastActive > OPPONENT_AWAY_MS),
    // playerIds dizisi ASLA istemciye sızdırılmaz!
    playerIds: isRoundFinished ? [targetId || ""] : [],
    // O anki turun kariyeri (CareerTimeline için anonim liste)
    currentCareer: targetPlayer ? targetPlayer.career : [],
    // Yalnızca tur bittiğinde veya maç tamamlandığında oyuncu bilgisi açılır
    revealedPlayer: isRoundFinished ? targetPlayer || null : null,
  };
}

export const multiplayerStore = {
  storeFailure: () => lastStoreFailure,

  sanitizeRoomForClient,

  /**
   * Yeni bir 1v1 oda oluşturur
   */
  async createRoom(
    hostName: string,
    customCode?: string
  ): Promise<{ room: MultiplayerRoom; playerId: string } | { error: string }> {
    await cleanupExpiredRooms();

    if (memoryRooms.size >= MAX_CONCURRENT_ROOMS) {
      return { error: "Sunucu oda kapasitesi dolu. Lütfen birkaç dakika sonra tekrar deneyin." };
    }

    const cleanHostName = sanitizeInput(hostName, 20) || "1. Oyuncu";
    const cleanCustomCode = customCode
      ? sanitizeInput(customCode, 6).toUpperCase().replace(/[^A-Z0-9]/g, "")
      : "";

    let code = cleanCustomCode;
    if (code) {
      const existing = await loadRoom(code);
      if (existing) {
        return { error: `"${code}" kodlu oda zaten mevcut! Başka bir kod seçin veya boş bırakın.` };
      }
    } else {
      code = await generateRoomCode();
    }

    const hostId = "p_" + crypto.randomUUID();
    const playerIds = pickRandomPlayerIds(5);

    const host: MultiplayerPlayer = {
      id: hostId,
      name: cleanHostName,
      score: 0,
      isReady: true,
      lastActive: Date.now(),
    };

    const newRoom: MultiplayerRoom = {
      code,
      status: "WAITING",
      host,
      guest: null,
      roundWinnerId: null,
      roundsCount: 5,
      currentRoundIndex: 0,
      playerIds,
      revealedClubCount: 1,
      roundStartTime: Date.now(),
      roundDurationSeconds: 45,
      actionNotice: `Oda kuruldu! Kod: ${code}. 2. Oyuncu bekleniyor...`,
      recentGuesses: [],
      rematchVotes: [],
      createdAt: Date.now(),
    };

    if (!(await saveRoom(newRoom, { onlyIfNew: true }))) {
      return { error: "Bu oda kodu az önce alındı, lütfen tekrar deneyin." };
    }
    return { room: newRoom, playerId: hostId };
  },

  /**
   * Mevcut bir odaya katılır
   */
  async joinRoom(code: string, guestName: string): Promise<{ room: MultiplayerRoom; playerId: string } | { error: string }> {
    const guest: MultiplayerPlayer = {
      id: "p_" + crypto.randomUUID(),
      name: sanitizeInput(guestName, 20) || "2. Oyuncu",
      score: 0,
      isReady: true,
      lastActive: Date.now(),
    };

    const res = await updateRoom(code, (room) => {
      if (room.guest?.id) return { error: "Bu oda maalesef dolu! (2/2 oyuncu)" };
      room.guest = guest;
      room.status = "STARTING";
      room.actionNotice = `${guest.name} odaya katıldı! Maç birazdan başlıyor...`;
      room.roundStartTime = Date.now();
      room.transitionAt = Date.now() + 2500; // 2.5 saniye sonra PLAYING durumuna geç
    });

    if ("error" in res) {
      return res.error === "Oda bulunamadı"
        ? { error: "Oda bulunamadı! Lütfen kodu kontrol edin." }
        : res;
    }
    return { room: res.room, playerId: guest.id };
  },

  /**
   * Serverless Uyumlu Durum Senkronizasyonu:
   * Node süreci (container) dursa bile zaman damgaları (timestamp) ile
   * odayı her sorgulamada otomatik olarak doğru faza ilerletir.
   */
  syncRoomState(room: MultiplayerRoom): boolean {
    const now = Date.now();
    let changed = false;

    // 1. STARTING -> PLAYING geçişi (Maç başlangıcı sayacı)
    if (room.status === "STARTING") {
      if (room.transitionAt && now >= room.transitionAt) {
        room.status = "PLAYING";
        room.transitionAt = undefined;
        room.roundStartTime = now;
        room.revealedClubCount = 1;
        room.recentGuesses = [];
        room.actionNotice = "1. Tur Başladı! Kim Bu Adam?";
        changed = true;
      }
    }

    // 2. PLAYING -> ROUND_OVER geçişi (45 saniyelik sürenin dolması)
    if (room.status === "PLAYING") {
      const elapsedSeconds = Math.floor((now - room.roundStartTime) / 1000);
      if (elapsedSeconds >= room.roundDurationSeconds) {
        room.status = "ROUND_OVER";
        room.roundWinnerId = null;
        room.transitionAt = now + 3500; // 3.5 saniye kutlama / açığa çıkma süresi
        room.actionNotice = "⏱️ Süre Doldu! Bu turda gol çıkmadı.";
        changed = true;
      }
    }

    // 3. ROUND_OVER -> Sıradaki Tura (PLAYING) veya Maç Sonuna (GAME_OVER) geçiş
    if (room.status === "ROUND_OVER") {
      if (room.transitionAt && now >= room.transitionAt) {
        const nextRound = room.currentRoundIndex + 1;
        if (nextRound >= room.roundsCount) {
          // MAÇ TAMAMLANDI
          room.status = "GAME_OVER";
          room.transitionAt = undefined;
          const hostScore = room.host.score;
          const guestScore = room.guest?.score || 0;
          if (hostScore > guestScore) {
            room.actionNotice = `🏆 MAÇ SONUCU: ${room.host.name} KAZANDI! (${hostScore} - ${guestScore})`;
          } else if (guestScore > hostScore) {
            room.actionNotice = `🏆 MAÇ SONUCU: ${room.guest?.name || "Misafir"} KAZANDI! (${guestScore} - ${hostScore})`;
          } else {
            room.actionNotice = `🤝 MAÇ SONUCU: DOSTLUK KAZANDI! BERABERE (${hostScore} - ${guestScore})`;
          }
          changed = true;
        } else {
          // YENİ TUR BAŞLAT
          room.currentRoundIndex = nextRound;
          room.revealedClubCount = 1;
          room.roundWinnerId = null;
          room.status = "PLAYING";
          room.transitionAt = undefined;
          room.roundStartTime = now;
          room.actionNotice = `${nextRound + 1}. Tur Başladı! Hızlı olan kazanır!`;
          room.recentGuesses = [];
          if (room.host) {
            room.host.lastGuess = undefined;
            room.host.isCorrect = undefined;
          }
          if (room.guest) {
            room.guest.lastGuess = undefined;
            room.guest.isCorrect = undefined;
          }
          changed = true;
        }
      }
    }

    return changed;
  },

  /**
   * Odanın durumunu sorgular (Heartbeat / Polling)
   */
  async getRoom(code: string, playerId?: string): Promise<MultiplayerRoom | null> {
    const loaded = await loadRoom(code);
    if (!loaded) return null;
    const { room, condition } = loaded;

    // Her sorguda yazmak rakibin hamlesiyle çakışır; aktifliği 10 sn'de bir kaydet
    const role = playerId ? findRole(room, playerId) : null;
    const me = role ? room[role] : null;
    const needsHeartbeat = Boolean(me && Date.now() - me.lastActive > 10000);
    if (me && needsHeartbeat) me.lastActive = Date.now();

    const stateChanged = this.syncRoomState(room);
    if (stateChanged || needsHeartbeat) {
      if (!(await saveRoom(room, condition))) {
        // Oda bu arada değişti: güncel halini döndür
        return (await loadRoom(code))?.room ?? room;
      }
    }

    return room;
  },

  /**
   * Tahmin yapar
   */
  async submitGuess(
    code: string,
    playerId: string,
    guessedPlayerId: string
  ): Promise<{ room: MultiplayerRoom; isCorrect: boolean } | { error: string }> {
    const cleanPlayerId = sanitizeInput(playerId, 40);
    const cleanGuessedId = sanitizeInput(guessedPlayerId, 60);
    const guessedPlayer = PLAYERS.find((p) => p.id === cleanGuessedId);
    if (!guessedPlayer) return { error: "Futbolcu bulunamadı" };

    let isCorrect = false;

    const res = await updateRoom(code, (room) => {
      const role = findRole(room, cleanPlayerId);
      if (!role) return NOT_IN_ROOM;

      // Önce durum senkronizasyonu yap (Süre dolduysa durumu günceller)
      this.syncRoomState(room);
      if (room.status !== "PLAYING") return { error: "Oyun şu anda tahmin kabul etmiyor" };

      const player = room[role]!;
      isCorrect = guessedPlayer.id === room.playerIds[room.currentRoundIndex];

      room.recentGuesses = [
        {
          id: "g_" + Math.random().toString(36).substring(2, 9),
          playerId: cleanPlayerId,
          playerName: player.name,
          guessedPlayerName: guessedPlayer.name,
          isCorrect,
          timestamp: Date.now(),
        },
        ...(room.recentGuesses || []),
      ].slice(0, 10);
      player.lastGuess = guessedPlayer.name;
      player.isCorrect = isCorrect;

      if (isCorrect) {
        endRound(room, cleanPlayerId, `⚽ GOOOOL! ${player.name} doğru bildi: ${guessedPlayer.name}`);
      } else {
        room.actionNotice = `${player.name} yanlış tahmin yaptı: "${guessedPlayer.name}"`;
      }
    });

    return "error" in res ? res : { room: res.room, isCorrect };
  },

  /**
   * Pes etme / Turu terk etme
   */
  async forfeitRound(code: string, playerId: string): Promise<{ room: MultiplayerRoom } | { error: string }> {
    const cleanPlayerId = sanitizeInput(playerId, 40);

    return updateRoom(code, (room) => {
      const role = findRole(room, cleanPlayerId);
      if (!role) return NOT_IN_ROOM;

      this.syncRoomState(room);
      if (room.status !== "PLAYING") return { error: "Oyun şu anda aktif değil" };

      const opponent = role === "host" ? room.guest : room.host;
      const target = PLAYERS.find((p) => p.id === room.playerIds[room.currentRoundIndex]);
      endRound(
        room,
        opponent?.id || null,
        `🏳️ ${room[role]!.name} pes etti! Golü alan: ${opponent?.name || "Rakip"}. Doğru cevap: ${target?.name || ""}`
      );
    });
  },

  /**
   * Oyuncu maçtan çıkar: rakip bunu hemen görür, süren maçı kazanır.
   * Rakip henüz gelmediyse veya o da çıktıysa oda silinir.
   */
  async leaveRoom(code: string, playerId: string): Promise<{ ok: true } | { error: string }> {
    const cleanPlayerId = sanitizeInput(playerId, 40);
    let isRoomEmpty = false;

    const res = await updateRoom(code, (room) => {
      const role = findRole(room, cleanPlayerId);
      if (!role) return NOT_IN_ROOM;

      isRoomEmpty = !room.guest || Boolean(room.leftRole && room.leftRole !== role);
      room.leftRole ??= role;
      if (room.status !== "GAME_OVER") {
        const opponent = role === "host" ? room.guest : room.host;
        room.status = "GAME_OVER";
        room.transitionAt = undefined;
        room.actionNotice = `🏆 ${room[role]!.name} maçtan ayrıldı. Kazanan: ${opponent?.name || "Rakip"}`;
      }
    });
    if ("error" in res) return res;
    if (isRoomEmpty) await deleteRoom(res.room.code);
    return { ok: true };
  },

  /**
   * Pas geçildiğinde sıradaki kulübü açar
   */
  async skipPass(code: string, playerId: string): Promise<{ room: MultiplayerRoom } | { error: string }> {
    const cleanPlayerId = sanitizeInput(playerId, 40);

    return updateRoom(code, (room) => {
      const role = findRole(room, cleanPlayerId);
      if (!role) return NOT_IN_ROOM;

      this.syncRoomState(room);
      if (room.status !== "PLAYING") return { error: "Şu an pas geçilemez" };

      const target = PLAYERS.find((p) => p.id === room.playerIds[room.currentRoundIndex]);
      room.revealedClubCount = Math.min(room.revealedClubCount + 1, target?.career.length || 6);
      room.actionNotice = `${room[role]!.name} pas geçti (+1 Kulüp Açıldı)`;
    });
  },

  /**
   * Rövanş isteği
   */
  async requestRematch(code: string, playerId: string): Promise<MultiplayerRoom | null> {
    const cleanPlayerId = sanitizeInput(playerId, 40);

    const res = await updateRoom(code, (room) => {
      const role = findRole(room, cleanPlayerId);
      if (!role) return NOT_IN_ROOM;
      if (room.status !== "GAME_OVER") return; // Rövanş zaten başladı
      if (room.leftRole) return { error: "Rakip maçtan ayrıldı" };

      if (!room.rematchVotes.includes(cleanPlayerId)) room.rematchVotes.push(cleanPlayerId);

      if (room.rematchVotes.length < 2) {
        room.actionNotice = `${room[role]!.name} rövanş istiyor! (1/2)`;
        return;
      }

      // Her iki oyuncu da istedi: maçı sıfırla ve yeniden başlat
      for (const player of [room.host, room.guest]) {
        if (!player) continue;
        player.score = 0;
        player.lastGuess = undefined;
        player.isCorrect = undefined;
      }
      room.playerIds = pickRandomPlayerIds(5);
      room.currentRoundIndex = 0;
      room.revealedClubCount = 1;
      room.roundWinnerId = null;
      room.recentGuesses = [];
      room.rematchVotes = [];
      room.status = "PLAYING";
      room.transitionAt = undefined;
      room.roundStartTime = Date.now();
      room.actionNotice = "🔥 RÖVANŞ BAŞLADI! 1. Tur!";
    });

    return "error" in res ? null : res.room;
  },

  /**
   * Canlı emoji reaksiyonu gönderir (Emoji Whitelist korumalı)
   */
  async sendReaction(code: string, playerId: string, emoji: string): Promise<{ room: MultiplayerRoom } | { error: string }> {
    const cleanPlayerId = sanitizeInput(playerId, 40);

    return updateRoom(code, (room) => {
      const role = findRole(room, cleanPlayerId);
      if (!role) return NOT_IN_ROOM;
      room.latestReaction = {
        id: "r_" + Math.random().toString(36).substring(2, 9),
        senderId: cleanPlayerId,
        senderName: room[role]!.name,
        emoji: ALLOWED_EMOJIS.has(emoji) ? emoji : "⚽",
        timestamp: Date.now(),
      };
    });
  },
};
