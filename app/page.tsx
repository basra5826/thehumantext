"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import { authClient } from "@/lib/auth-client";
import { Billing } from "./Billing";

type Lang = "en" | "ar";

const T = {
  en: {
    title: "The Human Text",
    switch: "عربي",
    google: "Continue with Google",
    loading: "Loading…",
    wordsLeft: "Words left",
    paste: "Paste your AI text here…",
    resultHere: "Your human text appears here",
    words: "words",
    humanize: "Humanize",
    humanizing: "Humanizing…",
    copy: "Copy",
    enterCode: "Enter code",
    redeem: "Redeem",
    added: "Added {n} words!",
    signOut: "Sign out",
    error: "Something went wrong",
  },
  ar: {
    title: "النص البشري",
    switch: "English",
    google: "المتابعة باستخدام Google",
    loading: "جارٍ التحميل…",
    wordsLeft: "الكلمات المتبقية",
    paste: "الصق النص المكتوب بالذكاء الاصطناعي هنا…",
    resultHere: "سيظهر النص البشري هنا",
    words: "كلمة",
    humanize: "حوّل إلى نص بشري",
    humanizing: "جارٍ التحويل…",
    copy: "نسخ",
    enterCode: "أدخل الرمز",
    redeem: "استخدام الرمز",
    added: "تمت إضافة {n} كلمة!",
    signOut: "تسجيل الخروج",
    error: "حدث خطأ ما",
  },
};

const EN_STYLES = [
  { id: "normal", label: "Normal" },
  { id: "formal", label: "Formal" },
  { id: "student", label: "Student" },
  { id: "writer", label: "Professional writer" },
  { id: "oldstyle", label: "Old style" },
  { id: "esl", label: "ESL" },
];

export default function Home() {
  const user = useQuery(api.auth.getCurrentUser);
  const account = useQuery(api.accounts.myAccount);
  const ensureAccount = useMutation(api.accounts.ensureAccount);
  const redeemCode = useMutation(api.accounts.redeemCode);
  const humanize = useAction(api.humanize.humanize);

  const [lang, setLang] = useState<Lang>("en");
  const [code, setCode] = useState("");
  const [codeMsg, setCodeMsg] = useState("");
  const [text, setText] = useState("");
  const [style, setStyle] = useState("normal");
  const [typo, setTypo] = useState(0);
  const [output, setOutput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [guestLeft, setGuestLeft] = useState<number | null>(null);

  const t = T[lang];

  useEffect(() => {
    if (user) ensureAccount();
  }, [user, ensureAccount]);

  function toggleLang() {
    const next: Lang = lang === "en" ? "ar" : "en";
    setLang(next);
    setStyle(next === "ar" ? "arabic" : "normal");
    setOutput("");
    setError("");
  }

  function errMsg(e: unknown) {
    if (e instanceof ConvexError) return String(e.data);
    if (e instanceof Error && e.message) return e.message;
    return t.error;
  }

  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;

  async function onHumanize() {
    setError("");
    setOutput("");
    setBusy(true);
    try {
      const chosen = lang === "ar" ? "arabic" : style;
      if (user) {
        const res = await humanize({ text, style: chosen, typoLevel: lang === "ar" ? 0 : typo });
        setOutput(res.result);
      } else {
        const r = await fetch("/api/guest-humanize", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text, style: chosen, typoLevel: lang === "ar" ? 0 : typo }),
        });
        const data = await r.json();
        if (!r.ok) throw new Error(data.error);
        setOutput(data.result);
        setGuestLeft(data.remaining);
      }
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function onRedeem() {
    setCodeMsg("");
    try {
      const res = await redeemCode({ code });
      setCodeMsg(`✅ ${t.added.replace("{n}", String(res.added))}`);
      setCode("");
    } catch (e) {
      setCodeMsg(`❌ ${errMsg(e)}`);
    }
  }

  const box = { padding: 10, border: "1px solid #999", borderRadius: 8 } as const;
  const btn = { padding: "10px 18px", background: "#111", color: "#fff", borderRadius: 8 } as const;

  return (
    <main
      dir={lang === "ar" ? "rtl" : "ltr"}
      lang={lang}
      style={{ padding: 40, fontFamily: "sans-serif", maxWidth: 1100 }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h1 style={{ fontSize: 28 }}>{t.title}</h1>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <Link href="/developers" style={{ textDecoration: "underline" }}>
            API
          </Link>
          <button onClick={toggleLang} style={{ ...box, background: "#fff" }}>
            {t.switch}
          </button>
        </div>
      </div>

      {user === undefined && <p>{t.loading}</p>}

      {user === null && (
        <button onClick={() => authClient.signIn.social({ provider: "google" })} style={btn}>
          {t.google}
        </button>
      )}

      {user !== undefined && (
        <div>
          <p>
            {user
              ? <>✅ {user.email} · {t.wordsLeft}: <b>{account ? account.wordsLeft : "…"}</b></>
              : <>{t.wordsLeft}: <b>{guestLeft ?? 60}</b></>}
          </p>

          {lang === "en" && (
            <div style={{ display: "flex", gap: 8, margin: "20px 0", flexWrap: "wrap" }}>
              {EN_STYLES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setStyle(s.id)}
                  style={{
                    ...box,
                    background: style === s.id ? "#111" : "#fff",
                    color: style === s.id ? "#fff" : "#111",
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
          {lang === "en" && (
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 20 }}>
              <span>Typos:</span>
              {[0, 10, 20, 30].map((n) => (
                <button
                  key={n}
                  onClick={() => setTypo(n)}
                  style={{ ...box, background: typo === n ? "#111" : "#fff", color: typo === n ? "#fff" : "#111" }}
                >
                  {n === 0 ? "Off" : `${n}%`}
                </button>
              ))}
            </div>
          )}
          {lang === "ar" && <div style={{ margin: "20px 0" }} />}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={t.paste}
                rows={14}
                style={{ ...box, width: "100%" }}
                dir="auto"
              />
              <p style={{ color: "#666" }}>
                {wordCount} {t.words}
              </p>
              <button onClick={onHumanize} disabled={busy || wordCount === 0} style={btn}>
                {busy ? t.humanizing : t.humanize}
              </button>
              {error && <p style={{ color: "crimson" }}>❌ {error}</p>}
            </div>
            <div>
              <textarea
                value={output}
                readOnly
                placeholder={t.resultHere}
                rows={14}
                style={{ ...box, width: "100%", background: "#f7f7f7" }}
                dir="auto"
              />
              {output && (
                <button onClick={() => navigator.clipboard.writeText(output)} style={btn}>
                  {t.copy}
                </button>
              )}
            </div>
          </div>

          {user && <Billing lang={lang} plan={account?.plan ?? "free"} />}

          <div style={{ display: "flex", gap: 8, marginTop: 30 }}>
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder={t.enterCode} style={box} />
            <button onClick={onRedeem} style={btn}>{t.redeem}</button>
          </div>
          {codeMsg && <p>{codeMsg}</p>}

          {user && <button onClick={() => authClient.signOut()} style={{ ...box, marginTop: 20, background: "#fff" }}>
            {t.signOut}
          </button>}
        </div>
      )}
    </main>
  );
}
