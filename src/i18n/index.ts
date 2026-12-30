"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { Player } from "@/types/player";
import { EN, type TextKey } from "./en";
import { tData, tDay, tHint, tServer, tYears } from "./data";

export type Lang = "tr" | "en";
export type { TextKey };
type Params = Record<string, string | number>;

/** İlk açılışta kullanılan dil; app/layout.tsx içindeki lang ve başlıkla aynı olmalı */
const DEFAULT_LANG: Lang = "en";
const STORAGE_KEY = "football_guess_lang";
const listeners = new Set<() => void>();
let current: Lang | null = null;

/** Dil: adresteki ?lang=, yoksa son seçim, yoksa İngilizce */
function readLang(): Lang {
  if (current) return current;
  current = DEFAULT_LANG;
  try {
    const asked = new URLSearchParams(window.location.search).get("lang");
    const isValid = asked === "en" || asked === "tr";
    if (isValid) localStorage.setItem(STORAGE_KEY, asked);
    const lang = isValid ? asked : localStorage.getItem(STORAGE_KEY);
    if (lang === "en" || lang === "tr") current = lang;
  } catch {}
  return current;
}

export function setLang(lang: Lang) {
  current = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {}
  listeners.forEach((notify) => notify());
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};

export function translate(lang: Lang, key: TextKey, params?: Params): string {
  let text: string = key;
  if (lang === "en") {
    const entry: string | [string, string] = EN[key];
    text = typeof entry === "string" ? entry : entry[params?.n === 1 ? 0 : 1];
  }
  return params ? text.replace(/\{(\w+)\}/g, (m, name) => String(params[name] ?? m)) : text;
}

export function useLang() {
  const lang = useSyncExternalStore(subscribe, readLang, () => DEFAULT_LANG);
  return useMemo(
    () => ({
      lang,
      /** Arayüz metni */
      t: (key: TextKey, params?: Params) => translate(lang, key, params),
      /** Mevki, ülke, kulüp, durum */
      d: (value: string) => tData(value, lang),
      years: (value: string) => tYears(value, lang),
      hint: (player: Player) => tHint(player, lang),
      day: (dateStr: string) => tDay(dateStr, lang),
      server: (text: string) => tServer(text, lang),
    }),
    [lang]
  );
}

/** Sekme başlığını ve sayfanın dilini seçime uydurur (ekran okuyucu ve büyük harf kuralı için) */
export function useDocumentLang(title: TextKey) {
  const { lang, t } = useLang();
  useEffect(() => {
    document.documentElement.lang = lang;
    const apply = () => {
      if (document.title !== t(title)) document.title = t(title);
    };
    apply();
    // Next.js sayfanın İngilizce başlığını yüklemeden sonra yeniden yazar
    const watcher = new MutationObserver(apply);
    watcher.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => watcher.disconnect();
  }, [lang, t, title]);
}
