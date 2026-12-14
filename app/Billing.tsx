"use client";

import { useEffect, useState } from "react";
import { useAction } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";

const TEXT = {
  en: {
    terms: "$1.99 today for a 3-day trial (3,000 words). Then $9.99/month (20,000 words/month). Cancel anytime.",
    start: "Start 3-day trial — $1.99",
    manage: "Manage or cancel subscription",
    trial: "Plan: 3-day trial",
    pro: "Plan: Pro",
    upgradeText: "Need more words now? End your trial and get 20,000 words today. Your card on file will be charged $9.99, then $9.99 every month. Cancel anytime.",
    upgrade: "Upgrade to Pro now — $9.99/month",
    upgraded: "✅ You're on Pro! 20,000 words are being added.",
    confirm: "Charge $9.99 now to your saved card and start Pro?",
    success: "✅ Payment received! Your words are being added.",
    canceled: "Checkout canceled. No charge was made.",
    wait: "Please wait…",
  },
  ar: {
    terms: "1.99$ اليوم لتجربة مدتها 3 أيام (3,000 كلمة). ثم 9.99$ شهرياً (20,000 كلمة شهرياً). يمكنك الإلغاء في أي وقت.",
    start: "ابدأ التجربة لمدة 3 أيام — 1.99$",
    manage: "إدارة الاشتراك أو إلغاؤه",
    trial: "الخطة: تجربة 3 أيام",
    pro: "الخطة: احترافية",
    upgradeText: "تحتاج كلمات أكثر الآن؟ أنهِ التجربة واحصل على 20,000 كلمة اليوم. سيتم خصم 9.99$ من بطاقتك المحفوظة، ثم 9.99$ كل شهر. يمكنك الإلغاء في أي وقت.",
    upgrade: "الترقية إلى الخطة الاحترافية الآن — 9.99$ شهرياً",
    upgraded: "✅ أنت الآن على الخطة الاحترافية! تتم إضافة 20,000 كلمة.",
    confirm: "هل تريد خصم 9.99$ الآن من بطاقتك المحفوظة وبدء الخطة الاحترافية؟",
    success: "✅ تم استلام الدفع! تتم إضافة كلماتك الآن.",
    canceled: "تم إلغاء الدفع. لم يتم خصم أي مبلغ.",
    wait: "يرجى الانتظار…",
  },
};

export function Billing({ lang, plan }: { lang: "en" | "ar"; plan: string }) {
  const t = TEXT[lang];
  const createCheckout = useAction(api.stripe.createCheckout);
  const createPortal = useAction(api.stripe.createPortal);
  const upgradeNow = useAction(api.stripe.upgradeNow);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("checkout");
    if (p === "success") setMsg(t.success);
    if (p === "cancel") setMsg(t.canceled);
  }, [t]);

  function errText(e: unknown) {
    return `❌ ${e instanceof ConvexError ? String(e.data) : "Something went wrong"}`;
  }

  async function go(fn: () => Promise<string>) {
    setBusy(true);
    setMsg("");
    try {
      window.location.href = await fn();
    } catch (e) {
      setMsg(errText(e));
      setBusy(false);
    }
  }

  async function onUpgrade() {
    if (!confirm(t.confirm)) return;
    setBusy(true);
    setMsg("");
    try {
      await upgradeNow({});
      setMsg(t.upgraded);
    } catch (e) {
      setMsg(errText(e));
    } finally {
      setBusy(false);
    }
  }

  const btn = { padding: "10px 18px", background: "#5b21b6", color: "#fff", borderRadius: 8 } as const;
  const btn2 = { padding: "10px 18px", border: "1px solid #999", borderRadius: 8, background: "#fff" } as const;

  return (
    <div style={{ margin: "20px 0", padding: 16, border: "1px solid #ddd", borderRadius: 12 }}>
      {plan === "free" && (
        <>
          <p style={{ marginBottom: 10, color: "#444" }}>{t.terms}</p>
          <button onClick={() => go(() => createCheckout({}))} disabled={busy} style={btn}>
            {busy ? t.wait : t.start}
          </button>
        </>
      )}

      {plan === "trial" && (
        <>
          <p style={{ marginBottom: 10 }}>{t.trial}</p>
          <p style={{ marginBottom: 10, color: "#444" }}>{t.upgradeText}</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button onClick={onUpgrade} disabled={busy} style={btn}>
              {busy ? t.wait : t.upgrade}
            </button>
            <button onClick={() => go(() => createPortal({}))} disabled={busy} style={btn2}>
              {t.manage}
            </button>
          </div>
        </>
      )}

      {plan === "pro" && (
        <>
          <p style={{ marginBottom: 10 }}>{t.pro}</p>
          <button onClick={() => go(() => createPortal({}))} disabled={busy} style={btn2}>
            {t.manage}
          </button>
        </>
      )}

      {msg && <p style={{ marginTop: 10 }}>{msg}</p>}
    </div>
  );
}
