import { HINTS_EN } from "@/data/hints.en";
import { Player } from "@/types/player";
import type { Lang } from "./index";

/**
 * Oyuncu verisi Türkçe tutulur, çünkü logo eşleşmesi ve karşılaştırmalar ona bağlıdır.
 * İngilizcesi yalnızca ekrana yazılırken üretilir.
 */
const WORDS_EN: Record<string, string> = {
  // Mevki
  "Kaleci": "Goalkeeper", "Defans": "Defender", "Orta Saha": "Midfielder", "Forvet": "Forward",
  // Durum
  "Emekli": "Retired", "Emekli (Teknik Direktör)": "Retired (Manager)",
  "Emekli (Kulüp Sahibi)": "Retired (Club Owner)", "Serbest Oyuncu": "Free Agent",
  "Vefat etti": "Passed away", "Le Havre (Kiralık)": "Le Havre (Loan)",
  // Kıta
  "Avrupa": "Europe", "Afrika": "Africa", "Asya": "Asia", "Güney Amerika": "South America", "Kuzey Amerika": "North America",
  // Ülke
  "ABD": "USA", "ABD (MLS)": "USA (MLS)", "ABD / Kanada": "USA / Canada", "Almanya": "Germany",
  "Arjantin": "Argentina", "Arnavutluk": "Albania", "Avustralya": "Australia", "Avusturya": "Austria",
  "Azerbaycan": "Azerbaijan", "BAE": "UAE", "Belçika": "Belgium", "Birleşik Arap Emirlikleri": "UAE",
  "Bosna-Hersek": "Bosnia and Herzegovina", "Brezilya": "Brazil", "Bulgaristan": "Bulgaria",
  "Burkina Faso": "Burkina Faso", "Cezayir": "Algeria", "Danimarka": "Denmark", "Ekvador": "Ecuador",
  "Endonezya": "Indonesia", "Ermenistan": "Armenia", "Estonya": "Estonia", "Fas": "Morocco",
  "Fildişi Sahili": "Ivory Coast", "Finlandiya": "Finland", "Fransa": "France", "Gabon": "Gabon",
  "Galler": "Wales", "Gambiya": "Gambia", "Gana": "Ghana", "Gine": "Guinea", "Güney Kore": "South Korea",
  "Gürcistan": "Georgia", "Hindistan": "India", "Hollanda": "Netherlands", "Hırvatistan": "Croatia",
  "Irak": "Iraq", "Jamaika": "Jamaica", "Japonya": "Japan", "Kamerun": "Cameroon", "Kanada": "Canada",
  "Karadağ": "Montenegro", "Katar": "Qatar", "Kazakistan": "Kazakhstan", "Kolombiya": "Colombia",
  "Kongo DC": "DR Congo", "Kosova": "Kosovo", "Kosta Rika": "Costa Rica", "Kuzey Makedonya": "North Macedonia",
  "Kıbrıs": "Cyprus", "Liberya": "Liberia", "Libya": "Libya", "Litvanya": "Lithuania", "Macaristan": "Hungary",
  "Malezya": "Malaysia", "Mali": "Mali", "Meksika": "Mexico", "Mısır": "Egypt", "Nijerya": "Nigeria",
  "Norveç": "Norway", "Orta Afrika Cumhuriyeti": "Central African Republic", "Paraguay": "Paraguay",
  "Peru": "Peru", "Polonya": "Poland", "Portekiz": "Portugal", "Romanya": "Romania", "Rusya": "Russia",
  "Senegal": "Senegal", "Slovakya": "Slovakia", "Slovenya": "Slovenia", "Surinam": "Suriname",
  "Suudi Arabistan": "Saudi Arabia", "Sırbistan": "Serbia", "Togo": "Togo", "Tunus": "Tunisia",
  "Türkiye": "Türkiye", "Ukrayna": "Ukraine", "Uruguay": "Uruguay", "Venezuela": "Venezuela",
  "Yeni Zelanda": "New Zealand", "Yeşil Burun": "Cape Verde", "Yugoslavya": "Yugoslavia",
  "Yunanistan": "Greece", "Zambiya": "Zambia", "Çad": "Chad", "Çekya": "Czechia", "Çin": "China",
  "İngiltere": "England", "İran": "Iran", "İrlanda": "Ireland", "İskoçya": "Scotland", "İspanya": "Spain",
  "İsrail": "Israel", "İsveç": "Sweden", "İsviçre": "Switzerland", "İtalya": "Italy", "İzlanda": "Iceland",
  "Şili": "Chile",
};

/** Türkçe yazılan yabancı kulüp adları */
const CLUBS_EN: Record<string, string> = {
  "1860 Münih": "1860 Munich", "AEK Atina": "AEK Athens", "Bayern Münih": "Bayern Munich",
  "CSKA Moskova": "CSKA Moscow", "CSKA Sofya": "CSKA Sofia", "Dinamo Bükreş": "Dinamo Bucharest",
  "Dinamo Kiev": "Dynamo Kyiv", "Dinamo Moskova": "Dynamo Moscow", "Dinamo Tiflis": "Dinamo Tbilisi",
  "Dukla Prag": "Dukla Prague", "Kopenhag": "Copenhagen", "Kızılyıldız": "Red Star Belgrade",
  "Legia Varşova": "Legia Warsaw", "Levski Sofya": "Levski Sofia", "Locomotive Tiflis": "Locomotive Tbilisi",
  "Lokomotiv Moskova": "Lokomotiv Moscow", "Neftçi Bakü": "Neftchi Baku", "OFI Girit": "OFI Crete",
  "Olympiakos": "Olympiacos", "Rodina Moskova": "Rodina Moscow", "Slavia Prag": "Slavia Prague",
  "Sparta Prag": "Sparta Prague", "Spartak Moskova": "Spartak Moscow", "Steaua Bükreş": "Steaua Bucharest",
};

/** Mevki, ülke, kıta, durum ve kulüp adı */
export const tData = (value: string, lang: Lang): string =>
  lang === "tr" ? value : WORDS_EN[value] ?? CLUBS_EN[value] ?? value;

/** "2019 - Günümüz" */
export const tYears = (years: string, lang: Lang): string =>
  lang === "tr" ? years : years.replace("Günümüz", "Present");

export const tHint = (player: Player, lang: Lang): string | undefined =>
  lang === "tr" ? player.hint : HINTS_EN[player.id] ?? player.hint;

/** "2026-12-30" -> "30 Aralık 2026" / "30 December 2026" */
export const tDay = (dateStr: string, lang: Lang): string =>
  new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${dateStr}T12:00:00Z`));

/** 1v1 sunucusu metinleri Türkçe üretir; iki oyuncu farklı dilde olabileceği için ekranda çevrilir */
const SERVER_EN: [RegExp, string][] = [
  [/^Oda bulunamadı! Lütfen kodu kontrol edin\.$/, "Room not found! Please check the code."],
  [/^Oda bulunamadı$/, "Room not found"],
  [/^Sunucu yoğun, lütfen tekrar deneyin$/, "The server is busy, please try again"],
  [/^Geçersiz veya yetkisiz oyuncu kimliği$/, "Invalid or unauthorised player ID"],
  [/^Sunucu oda kapasitesi dolu\..*$/, "The server has no free rooms. Please try again in a few minutes."],
  [/^"(.*)" kodlu oda zaten mevcut!.*$/, 'Room "$1" already exists! Pick another code or leave it empty.'],
  [/^Bu oda kodu az önce alındı, lütfen tekrar deneyin\.$/, "That room code was just taken, please try again."],
  [/^Bu oda maalesef dolu! \(2\/2 oyuncu\)$/, "Sorry, this room is full! (2/2 players)"],
  [/^Futbolcu bulunamadı$/, "Player not found"],
  [/^Oyun şu anda tahmin kabul etmiyor$/, "The game is not taking guesses right now"],
  [/^Oyun şu anda aktif değil$/, "The game is not active right now"],
  [/^Şu an pas geçilemez$/, "You can't skip right now"],
  [/^Rakip maçtan ayrıldı$/, "Your opponent left the match"],
  [/^Oda kodu gerekli$/, "A room code is required"],
  [/^Eksik parametre$/, "Missing information"],
  [/^Geçersiz eylem$/, "Invalid action"],
  [/^Sunucu hatası$/, "Server error"],
  [/^(.*) odaya katıldı! Maç birazdan başlıyor\.\.\.$/, "$1 joined! The match is about to start..."],
  [/^(\d+)\. Tur Başladı! Kim Bu Adam\?$/, "Round $1 is on! Who is this?"],
  [/^(\d+)\. Tur Başladı! Hızlı olan kazanır!$/, "Round $1 is on! Fastest wins!"],
  [/^RÖVANŞ BAŞLADI! 1\. Tur!$/, "THE REMATCH IS ON! Round 1!"],
  [/^Süre Doldu! Bu turda gol çıkmadı\.$/, "Time's up! No goal this round."],
  [/^MAÇ SONUCU: DOSTLUK KAZANDI! BERABERE (\(.*\))$/, "FULL TIME: IT'S A DRAW! $1"],
  [/^MAÇ SONUCU: (.*) KAZANDI! (\(.*\))$/, "FULL TIME: $1 WINS! $2"],
  [/^GOOOOL! (.*) doğru bildi: (.*)$/, "GOOOAL! $1 got it right: $2"],
  [/^(.*) yanlış tahmin yaptı: "(.*)"$/, '$1 guessed wrong: "$2"'],
  [/^(.*) pes etti! Golü alan: (.*)\. Doğru cevap: (.*)$/, "$1 gave up! Goal to $2. The answer: $3"],
  [/^(.*) maçtan ayrıldı\. Kazanan: (.*)$/, "$1 left the match. Winner: $2"],
  [/^(.*) pas geçti \(\+1 Kulüp Açıldı\)$/, "$1 skipped (+1 Club Revealed)"],
  [/^(.*) rövanş istiyor! \(1\/2\)$/, "$1 wants a rematch! (1/2)"],
];

export const tServer = (text: string, lang: Lang): string => {
  if (lang === "tr") return text;
  const hit = SERVER_EN.find(([pattern]) => pattern.test(text));
  return hit ? text.replace(hit[0], hit[1]) : text;
};
