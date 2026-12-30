"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
import { useLang } from "@/i18n";
import { ClubCareer } from "@/types/player";
import { ClubLogo } from "@/components/ClubLogo";
import s from "./CareerTimeline.module.css";

interface CareerTimelineProps {
  career: ClubCareer[];
  revealedCount: number;
  isGameOver: boolean;
  showLeague?: boolean;
  showYears?: boolean;
}

const PIN_Y = 12;
const n1 = (v: number) => v.toFixed(1);

/**
 * Kariyer panosu: bütün kulüpler tek bakışta görünür. Satırlar yılan gibi döner,
 * böylece ip satır sonunda panoyu boydan boya geçmez.
 */
export const CareerTimeline: React.FC<CareerTimelineProps> = ({
  career,
  revealedCount,
  isGameOver,
  showLeague = true,
  showYears = true,
}) => {
  const { t, d, years } = useLang();
  const listRef = useRef<HTMLOListElement>(null);
  const [cols, setCols] = useState(3);
  const [pins, setPins] = useState<{ x: number; y: number; w: number }[]>([]);

  const total = career.length;
  const open = isGameOver ? total : Math.min(revealedCount, total);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const width = list.clientWidth;
      setCols(width < 560 ? 3 : width < 660 ? 4 : 5);
      // Kart iğnesinden döner; bu yüzden iğnenin yeri dönüşten etkilenmez
      setPins(
        [...list.children].map((node) => {
          const li = node as HTMLElement;
          return { x: li.offsetLeft + li.offsetWidth / 2, y: li.offsetTop + PIN_Y, w: li.offsetWidth };
        })
      );
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(list);
    return () => watcher.disconnect();
  }, [career, cols, open]);

  const segment = (i: number) => {
    const a = pins[i];
    const b = pins[i + 1];
    if (Math.floor(i / cols) !== Math.floor((i + 1) / cols)) {
      // Satır dönüşü: ip kartın dış kenarından dolanır, yazıların üstünden geçmez
      const side = (Math.floor(i / cols) % 2 ? -1 : 1) * a.w * 0.74;
      return `M${n1(a.x)} ${n1(a.y)}C${n1(a.x + side)} ${n1(a.y + 16)} ${n1(b.x + side)} ${n1(b.y - 22)} ${n1(b.x)} ${n1(b.y)}`;
    }
    const sag = Math.abs(b.x - a.x) * 0.09;
    return `M${n1(a.x)} ${n1(a.y)}Q${n1((a.x + b.x) / 2)} ${n1((a.y + b.y) / 2 + sag)} ${n1(b.x)} ${n1(b.y)}`;
  };

  return (
    <div>
      <div className={s.head}>
        <div>
          <h2 className={s.title}>{t("Transfer & Kariyer Rotası")}</h2>
          <p className={s.sub}>{t("İlk kulüpten günümüze transfer kronolojisi")}</p>
        </div>
        <span className={s.count}>
          {t("{n} / {total} kulüp açık", { n: Math.min(revealedCount, total), total })}
        </span>
      </div>

      <div className={s.wrap}>
        <ol
          ref={listRef}
          className={s.board}
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {career.map((item, i) => {
            const isOpen = i < open;
            const isLatest = i === revealedCount - 1 && !isGameOver;
            const isNext = i === revealedCount && !isGameOver;
            const row = Math.floor(i / cols);
            const col = row % 2 ? cols - 1 - (i % cols) : i % cols;
            const isLong = d(item.club).split(/[\s-]/).some((w) => w.length > 9);

            return (
              <li
                key={i}
                className={s.club}
                data-open={isOpen}
                data-tilt={i % 5}
                data-tagged={isLatest || isNext}
                style={{ gridRow: row + 1, gridColumn: col + 1 }}
              >
                <div className={s.flip}>
                  <div className={s.front}>
                    {isOpen && (
                      <>
                        <ClubLogo clubName={item.club} size="lg" className={s.logo} />
                        <span className={s.name} data-long={isLong}>{d(item.club)}</span>
                        <span className={s.years}>
                          {showYears || isGameOver ? years(item.years) : "???? - ????"}
                        </span>
                        {(showLeague || isGameOver) && item.league && (
                          <span className={s.league}>{d(item.league)}</span>
                        )}
                        {item.isLoan && <span className={s.loan}>{t("Kiralık")}</span>}
                      </>
                    )}
                  </div>
                  <div className={s.back} aria-hidden={isOpen}>
                    {!isOpen && (
                      <>
                        <span className={s.name}>{t("{n}. Kulüp", { n: i + 1 })}</span>
                        <span className={s.years}>???? - ????</span>
                        <span className={s.league}>{isNext ? t("Açılacak") : t("Kilitli")}</span>
                      </>
                    )}
                  </div>
                </div>
                {isLatest && <span className={s.tag}>{t("Son Açılan")}</span>}
                {isNext && <span className={s.tag}>{t("Sıradaki")}</span>}
                <i className={s.pin} />
              </li>
            );
          })}
        </ol>

        <svg className={s.strings} aria-hidden="true">
          {pins.length === total &&
            Array.from({ length: Math.max(0, open - 1) }, (_, i) => (
              <path key={`${cols}-${i}`} d={segment(i)} pathLength={1} />
            ))}
        </svg>
      </div>
    </div>
  );
};
