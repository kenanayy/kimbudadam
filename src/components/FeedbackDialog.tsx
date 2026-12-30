"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { DialogShell } from "@/components/DialogShell";
import { useLang, type TextKey } from "@/i18n";
import ui from "./ui.module.css";
import s from "./FeedbackDialog.module.css";

/** Netlify Forms adresi. Boşsa (itch.io paketi) form hiç gösterilmez. */
export const FEEDBACK_URL = process.env.NEXT_PUBLIC_FEEDBACK_URL ?? "";

// Değerler public/__forms.html içindekilerle aynı; mailde hep Türkçe görünür
const TOPICS: TextKey[] = ["Hata", "Yanlış futbolcu bilgisi", "Öneri", "Diğer"];

type Status = "idle" | "sending" | "sent" | "error";

export const FeedbackDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t, lang } = useLang();
  const [status, setStatus] = useState<Status>("idle");

  const send = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (!String(form.get("message")).trim()) return;
    setStatus("sending");
    try {
      const response = await fetch(FEEDBACK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams([...form].map(([name, value]) => [name, String(value)])).toString(),
      });
      setStatus(response.ok ? "sent" : "error");
    } catch {
      setStatus("error");
    }
  };

  return (
    <DialogShell label={t("Şikayet & Öneri")} onClose={onClose} className={ui.overlay}>
      <div className={ui.dialog}>
        <button type="button" onClick={onClose} aria-label={t("Kapat")} className={ui.close}>
          <X size={22} />
        </button>
        <h2 className={ui.title}>{t("Şikayet & Öneri")}</h2>

        {status === "sent" ? (
          <div className={s.form}>
            <p role="status">{t("Mesajın ulaştı, teşekkürler!")}</p>
            <button type="button" onClick={onClose} className={`${ui.btn} ${ui.wide}`}>{t("Kapat")}</button>
          </div>
        ) : (
          <form name="feedback" onSubmit={send} className={s.form}>
            <input type="hidden" name="form-name" value="feedback" />
            <input type="hidden" name="subject" value="Kim Bu Adam: yeni şikayet (%{submissionId})" />
            <input type="hidden" name="language" value={lang} />
            {/* Botlar doldurur, insanlar görmez */}
            <input name="bot-field" tabIndex={-1} autoComplete="off" aria-hidden="true" className={s.trap} />

            <div>
              <label htmlFor="fb-topic" className={ui.label}>{t("Konu")}</label>
              <select id="fb-topic" name="topic" className={ui.field}>
                {TOPICS.map((topic) => (
                  <option key={topic} value={topic}>{t(topic)}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="fb-message" className={ui.label}>{t("Mesajın")}</label>
              <textarea
                id="fb-message"
                name="message"
                required
                maxLength={1000}
                rows={5}
                placeholder={t("Ne oldu? Futbolcuyla ilgiliyse adını da yaz.")}
                className={`${ui.field} ${s.message}`}
              />
            </div>
            <div>
              <label htmlFor="fb-email" className={ui.label}>{t("E-posta (yalnızca cevap istersen)")}</label>
              <input id="fb-email" name="email" type="email" autoComplete="email" maxLength={120} className={ui.field} />
            </div>

            {status === "error" && (
              <p role="alert" className={ui.alert}>{t("Mesaj gönderilemedi. Biraz sonra tekrar dene.")}</p>
            )}
            <button type="submit" disabled={status === "sending"} className={`${ui.btn} ${ui.wide}`}>
              {status === "sending" ? t("Gönderiliyor...") : t("Gönder")}
            </button>
          </form>
        )}
      </div>
    </DialogShell>
  );
};
