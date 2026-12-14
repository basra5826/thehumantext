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
    success: "✅ Payment received! Your words are being added.",
    canceled: "Checkout canceled. No charge was made.",
    wait: "Opening…",
  },
  ar: {
    terms: "1.99$ اليوم لتجربة مدتها 3 أيام (3,000 كلمة). ثم 9.99$ شهرياً (20,000 كلمة شهرياً). يمكنك الإلغاء في أي وقت.",
    start: "ابدأ التجربة لمدة 3 أيام — 1.99$",
    manage: "إدارة الاشتراك أو إلغاؤه",
    trial: "الخطة: تجربة 3 أيام",
    pro: "الخطة: احترافية",
    success: "✅ تم استلام الدفع! تتم إضافة كلماتك الآن.",
    canceled: "تم إلغاء الدفع. لم يتم خصم أي مبلغ.",
    wait: "جارٍ الفتح…",
  },
};

export function Billing({ lang, plan }: { lang: "en" | "ar"; plan: string }) {
  const t = TEXT[lang];
  const createCheckout = useAction(api.stripe.createCheckout);
  const createPortal = useAction(api.stripe.createPortal);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("checkout");
    if (p === "success") setMsg(t.success);
    if (p === "cancel") setMsg(t.canceled);
  }, [t]);

  async function go(fn: () => Promise<string>) {
    setBusy(true);
    setMsg("");
    try {
      window.location.href = await fn();
    } catch (e) {
      setMsg(`❌ ${e instanceof ConvexError ? String(e.data) : "Something went wrong"}`);
      setBusy(false);
    }
  }

  const btn = { padding: "10px 18px", background: "#5b21b6", color: "#fff", borderRadius: 8 } as const;

  return (
    <div style={{ margin: "20px 0", padding: 16, border: "1px solid #ddd", borderRadius: 12 }}>
      {plan === "free" ? (
        <>
          <p style={{ marginBottom: 10, color: "#444" }}>{t.terms}</p>
          <button onClick={() => go(() => createCheckout({}))} disabled={busy} style={btn}>
            {busy ? t.wait : t.start}
          </button>
        </>
      ) : (
        <>
          <p style={{ marginBottom: 10 }}>{plan === "trial" ? t.trial : t.pro}</p>
          <button onClick={() => go(() => createPortal({}))} disabled={busy} style={btn}>
            {busy ? t.wait : t.manage}
          </button>
        </>
      )}
      {msg && <p style={{ marginTop: 10 }}>{msg}</p>}
    </div>
  );
}
