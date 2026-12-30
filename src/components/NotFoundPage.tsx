"use client";

import React from "react";
import { useDocumentLang, useLang } from "@/i18n";
import ui from "./ui.module.css";
import s from "./NotFoundPage.module.css";

export const NotFoundPage: React.FC = () => {
  const { t } = useLang();
  useDocumentLang("Sayfa bulunamadı - Kim Bu Adam?");
  return (
    <main className={`${ui.page} ${s.wrap}`}>
      <p className={s.code} aria-hidden="true">
        <span>4</span>
        <span>0</span>
        <span>4</span>
      </p>
      <h1 className={s.title}>{t("Bu sayfayı kimse tanımıyor")}</h1>
      <p className={s.text}>{t("Aradığın sayfa taşınmış ya da hiç olmamış. Futbolcular hâlâ yerinde.")}</p>
      {/* Tam yükleme: menü baştan açılsın */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className={`${ui.btn} ${s.home}`}>{t("Ana Menüye Dön")}</a>
    </main>
  );
};
