"use client";

import React, { useCallback, useMemo, useRef, useState } from "react";
import { useLang } from "@/i18n";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { ClubLogo } from "@/components/ClubLogo";
import { DailyChallengeCard } from "@/components/DailyChallengeCard";
import { PLAYERS } from "@/data/players";
import { PLAYER_IMAGES } from "@/data/playerImages";
import { soundManager } from "@/utils/sound";
import s from "./EvidenceBoardHero.module.css";

gsap.registerPlugin(useGSAP);

// Panodaki örnek dosya. Günün futbolcusu burada asla gösterilmez, cevabı ele verirdi.
const SAMPLE = PLAYERS.find((p) => p.id === "wesley-sneijder") ?? PLAYERS[0];
const CLUBS = SAMPLE.career.slice(0, 6);
const LAST = CLUBS.length; // portrenin sırası

// Başlık iki satır: ilk iki kelime üstte, sonuncusu altta
const splitTitle = (title: string) => {
  const [a, b, c] = title.split(" ");
  return [[a, b], [c]];
};

type Point = { x: number; y: number };
type Moving = Point & { vx: number; vy: number };
type Box = { left: number; top: number; right: number; bottom: number };

const curve = (a: Point, c: Point, b: Point) =>
  `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${c.x.toFixed(1)} ${c.y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;

/** Gergin ipin kendi ağırlığıyla yaptığı hafif sarkma */
const sagOf = (a: Point, b: Point, slack = 0.07): Point => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2 + Math.hypot(b.x - a.x, b.y - a.y) * slack,
});

const spring = (p: Moving, to: Point, stiffness: number, damping: number) => {
  p.vx = (p.vx + (to.x - p.x) * stiffness) * damping;
  p.vy = (p.vy + (to.y - p.y) * stiffness) * damping;
  p.x += p.vx;
  p.y += p.vy;
};

interface EvidenceBoardHeroProps {
  onStartDaily: () => void;
  onOpenDailyResult: () => void;
}

export const EvidenceBoardHero: React.FC<EvidenceBoardHeroProps> = ({
  onStartDaily,
  onOpenDailyResult,
}) => {
  const { t, d, years } = useLang();
  const root = useRef<HTMLElement>(null);
  const handle = useRef<HTMLDivElement>(null);
  const live = useRef<SVGPathElement>(null);
  const tied = useRef<(SVGPathElement | null)[]>([]);

  // Kaç kart açık: ilk kulüp baştan açıktır
  const [opened, setOpened] = useState(1);
  const solved = opened > LAST;

  // Her karede değişen değerler React durumuna girmez, doğrudan çizilir
  const sim = useRef({
    pins: [] as Point[],
    boxes: [] as Box[],
    start: null as Point | null,
    opened: 1,
    mode: "rest" as "rest" | "drag" | "auto",
    end: { x: 0, y: 0, vx: 0, vy: 0 } as Moving,
    mid: { x: 0, y: 0, vx: 0, vy: 0 } as Moving,
    grab: { x: 0, y: 0 },
    pluck: 0,
    pluckT: 0,
    running: false,
    reduced: false,
  });

  /** İpin ucu, bağlı olduğu kartın hemen dışında sıradaki kulübü göstererek bekler */
  const restPoint = useCallback((): Point => {
    const { pins, boxes, opened: n } = sim.current;
    const from = pins[n - 1];
    const to = pins[n];
    const box = boxes[n - 1];
    let t = 0.2;
    for (; t < 0.8; t += 0.04) {
      const x = from.x + (to.x - from.x) * t;
      const y = from.y + (to.y - from.y) * t + 10;
      if (x < box.left - 20 || x > box.right + 20 || y < box.top - 20 || y > box.bottom + 20) break;
    }
    return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t + 10 };
  }, []);

  const draw = useCallback(() => {
    const m = sim.current;
    if (!m.pins.length) return;
    for (let i = 0; i < m.opened; i++) {
      const from = i === 0 ? m.start : m.pins[i - 1];
      const path = tied.current[i];
      if (!path) continue;
      if (!from) {
        path.setAttribute("d", "");
        continue;
      }
      const c = sagOf(from, m.pins[i]);
      // Yeni bağlanan ip bir kez titrer
      if (i === m.opened - 1) c.y += m.pluck * Math.sin(m.pluckT);
      path.setAttribute("d", curve(from, c, m.pins[i]));
    }
    if (m.opened <= LAST) {
      live.current?.setAttribute("d", curve(m.pins[m.opened - 1], m.mid, m.end));
      if (handle.current)
        handle.current.style.transform = `translate3d(${m.end.x}px, ${m.end.y}px, 0)`;
    } else live.current?.setAttribute("d", "");
  }, []);

  const tick = useCallback(() => {
    const m = sim.current;
    if (!m.pins.length) return;
    if (m.pluck > 0.2) {
      m.pluck *= 0.93;
      m.pluckT += 0.75;
    } else m.pluck = 0;

    let still = m.pluck === 0;
    if (m.opened <= LAST) {
      if (m.mode === "rest") spring(m.end, restPoint(), 0.09, 0.8);
      spring(m.mid, sagOf(m.pins[m.opened - 1], m.end, 0.2), 0.14, 0.82);
      still &&=
        m.mode === "rest" &&
        Math.abs(m.end.vx) + Math.abs(m.end.vy) + Math.abs(m.mid.vx) + Math.abs(m.mid.vy) < 0.05;
    }
    draw();
    // Hareket bitince döngü durur, boşta işlemci harcanmaz
    if (still) {
      m.running = false;
      gsap.ticker.remove(tick);
    }
  }, [draw, restPoint]);

  const wake = useCallback(() => {
    if (sim.current.running) return;
    sim.current.running = true;
    gsap.ticker.add(tick);
  }, [tick]);

  const connect = useCallback(() => {
    const m = sim.current;
    if (m.opened > LAST) return;
    m.opened += 1;
    m.mode = "rest";
    const pin = m.pins[m.opened - 1];
    Object.assign(m.end, pin, { vx: 0, vy: 0 });
    Object.assign(m.mid, pin, { vx: 0, vy: 0 });
    if (m.reduced) {
      if (m.opened <= LAST) {
        Object.assign(m.end, restPoint());
        Object.assign(m.mid, sagOf(pin, m.end, 0.2));
      }
    } else {
      m.pluck = 16;
      m.pluckT = 0;
    }
    soundManager.playClick();
    setOpened(m.opened);
    wake();
  }, [restPoint, wake]);

  const { contextSafe } = useGSAP(
    () => {
      const m = sim.current;
      const el = root.current!;
      m.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const measure = () => {
        const base = el.getBoundingClientRect();
        const at = (node: Element): Point => {
          const r = node.getBoundingClientRect();
          return { x: r.left + r.width / 2 - base.left, y: r.top + r.height / 2 - base.top };
        };
        m.pins = gsap.utils.toArray<Element>("[data-pin]", el).map(at);
        m.boxes = gsap.utils.toArray<Element>("[data-card]", el).map((c) => {
          const r = c.getBoundingClientRect();
          return {
            left: r.left - base.left,
            top: r.top - base.top,
            right: r.right - base.left,
            bottom: r.bottom - base.top,
          };
        });
        const first = el.querySelector("[data-start]");
        m.start = first && first.getClientRects().length ? at(first) : null;
        if (m.opened <= LAST && m.mode === "rest") {
          Object.assign(m.end, restPoint(), { vx: 0, vy: 0 });
          Object.assign(m.mid, sagOf(m.pins[m.opened - 1], m.end, 0.2), { vx: 0, vy: 0 });
        }
        draw();
      };

      measure();
      const watcher = new ResizeObserver(measure);
      watcher.observe(el);
      document.fonts?.ready.then(measure);

      // Açılışta ip ilk kulüpten fırlayıp yerine oturur
      if (!m.reduced) {
        Object.assign(m.end, m.pins[0]);
        Object.assign(m.mid, m.pins[0]);
        m.pluck = 14;
        wake();
      }
      return () => {
        watcher.disconnect();
        gsap.ticker.remove(tick);
        m.running = false;
      };
    },
    { scope: root }
  );

  const local = (e: React.PointerEvent): Point => {
    const r = root.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const m = sim.current;
    if (m.mode === "auto" || !e.isPrimary || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = local(e);
    m.mode = "drag";
    m.grab = { x: m.end.x - p.x, y: m.end.y - p.y };
    m.end.vx = m.end.vy = 0;
    wake();
  };

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const m = sim.current;
    if (m.mode !== "drag") return;
    const p = local(e);
    m.end.x = p.x + m.grab.x;
    m.end.y = p.y + m.grab.y;
    const pin = m.pins[m.opened];
    const box = m.boxes[m.opened];
    const near = Math.hypot(pin.x - m.end.x, pin.y - m.end.y) < 34;
    const over =
      m.end.x > box.left && m.end.x < box.right && m.end.y > box.top && m.end.y < box.bottom;
    if (near || over) connect();
  };

  const onUp = () => {
    const m = sim.current;
    if (m.mode === "drag") m.mode = "rest";
    wake();
  };

  /** Karta dokunmak ya da Enter: ip kendiliğinden gider */
  const pull = contextSafe((e: React.MouseEvent<HTMLButtonElement>) => {
    const m = sim.current;
    if (m.mode !== "rest" || m.opened > LAST) return;
    const byKeyboard = e.detail === 0;
    const done = () => {
      connect();
      if (byKeyboard)
        requestAnimationFrame(() =>
          root.current?.querySelector<HTMLElement>(m.opened > LAST ? "[data-last]" : "[data-next]")?.focus()
        );
    };
    if (m.reduced) return done();
    m.mode = "auto";
    wake();
    gsap.to(m.end, {
      x: m.pins[m.opened].x,
      y: m.pins[m.opened].y,
      duration: 0.32,
      ease: "power3.out",
      onComplete: done,
    });
  });

  const letters = useMemo(() => {
    let i = 0;
    return splitTitle(t("KİM BU ADAM?")).map((line) => line.map((word) => [...word].map((ch) => ({ ch, i: i++ }))));
  }, [t]);

  const [photoFailed, setPhotoFailed] = useState(false);
  const photo = PLAYER_IMAGES[SAMPLE.id];
  const justOpened = opened > 1 ? (solved ? SAMPLE.name : d(CLUBS[opened - 1].club)) : "";

  return (
    <section ref={root} className={s.hero}>
      <h1 className={s.title} aria-label={t("KİM BU ADAM?")}>
        {letters.map((line, l) => (
          <span key={l} className={s.line} aria-hidden="true">
            {line.map((word, w) => (
              <span key={w} className={s.word}>
                {word.map(({ ch, i }) => (
                  <span key={i} className={s.scrap} data-n={i}>
                    <span className={s.glyph}>{ch}</span>
                    {ch === "?" && <i className={s.titlePin} data-start />}
                  </span>
                ))}
              </span>
            ))}
          </span>
        ))}
      </h1>

      <div className={s.note}>
        <DailyChallengeCard onStartDaily={onStartDaily} onOpenDailyResult={onOpenDailyResult} />
      </div>

      <ol className={s.board}>
        {CLUBS.map((c, i) => (
          <li key={i} className={s.club} data-n={i} data-card data-open={i < opened}>
            <div className={s.flip}>
              <div className={s.front} aria-hidden={i >= opened}>
                {i < opened && (
                  <>
                    <ClubLogo clubName={c.club} size="lg" className={s.logo} />
                    <span className={s.clubName}>{d(c.club)}</span>
                    <span className={s.years}>{years(c.years)}</span>
                  </>
                )}
              </div>
              <div className={s.back} aria-hidden={i < opened}>
                <span className={s.backName}>{t("{n}. Kulüp", { n: i + 1 })}</span>
                {i === opened && <span className={s.nextTag}>{t("Sıradaki")}</span>}
              </div>
            </div>
            {i === opened && (
              <button
                type="button"
                data-next
                className={s.hit}
                aria-label={t("{n}. Kulüp, Sıradaki", { n: i + 1 })}
                onClick={pull}
              />
            )}
            <i className={s.pin} data-pin />
          </li>
        ))}

        <li className={s.portrait} data-card data-open={solved} data-last tabIndex={-1}>
          <div className={s.photo}>
            {opened === 1 ? null : photo && !photoFailed ? (
              // Fotoğraf ilk ip çekilince iner; boş yere yüklenmez
              // eslint-disable-next-line @next/next/no-img-element -- itch.io paketi statik dosya ister
              <img
                src={photo}
                alt=""
                referrerPolicy="no-referrer"
                draggable={false}
                onError={() => setPhotoFailed(true)}
              />
            ) : (
              <span className={s.initials}>
                {SAMPLE.name.split(" ").map((w) => w[0]).join("")}
              </span>
            )}
            <span className={s.cover}>?</span>
          </div>
          <span className={s.who}>{solved ? SAMPLE.name : t("Gizemli Futbolcu")}</span>
          {opened === LAST && (
            <button
              type="button"
              data-next
              className={s.hit}
              aria-label={t("Gizemli Futbolcu, Sıradaki")}
              onClick={pull}
            />
          )}
          <i className={s.pin} data-pin />
        </li>
      </ol>

      <svg className={s.strings} aria-hidden="true">
        {Array.from({ length: LAST + 1 }, (_, i) => (
          <path key={i} ref={(n) => { tied.current[i] = n; }} />
        ))}
        <path ref={live} />
      </svg>

      <div
        ref={handle}
        className={s.handle}
        data-hidden={solved}
        aria-hidden="true"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />

      <p className="sr-only" aria-live="polite">{justOpened}</p>
    </section>
  );
};
