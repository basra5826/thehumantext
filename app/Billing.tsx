"use client";

import { useEffect, useState } from "react";
import { useAction } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";

const TEXT = {
  en: {
    start: "Start the 3-day trial for $1.99",
    again: "Subscribe for $9.99/month",
    manage: "Manage or cancel",
    upgrade: "Switch to Pro now",
    upgradeNote: "Ends your trial today: $9.99 is charged to your saved card and 20,000 words are added.",
    upgraded: "You're on Pro. 20,000 words are being added.",
    confirm: "Charge $9.99 now to your saved card and start Pro?",
    success: "Payment received. Your words are being added.",
    canceled: "Checkout canceled. You weren't charged.",
    current: "Your current plan",
    wait: "Opening…",
    failed: "Something went wrong. Try again.",
  },
  ar: {
    start: "ابدأ تجربة 3 أيام بـ 1.99$",
    again: "اشترك بـ 9.99$ شهرياً",
    manage: "إدارة الاشتراك أو إلغاؤه",
    upgrade: "انتقل إلى الخطة الاحترافية الآن",
    upgradeNote: "تنتهي تجربتك اليوم: يُخصم 9.99$ من بطاقتك المحفوظة وتُضاف 20,000 كلمة.",
    upgraded: "أنت الآن على الخطة الاحترافية. تتم إضافة 20,000 كلمة.",
    confirm: "هل تريد خصم 9.99$ الآن من بطاقتك المحفوظة وبدء الخطة الاحترافية؟",
    success: "تم استلام الدفع. تتم إضافة كلماتك الآن.",
    canceled: "أُلغي الدفع. لم يتم خصم أي مبلغ.",
    current: "خطتك الحالية",
    wait: "جارٍ الفتح…",
    failed: "حدث خطأ. حاول مرة أخرى.",
  },
};

const primary =
  "inline-flex w-full items-center justify-center rounded-md bg-pencil px-4 py-2.5 text-sm font-semibold text-white hover:bg-pencil-dark disabled:opacity-60";
const secondary =
  "inline-flex w-full items-center justify-center rounded-md border border-rule bg-sheet px-4 py-2.5 text-sm font-semibold text-ink hover:border-ink disabled:opacity-60";

/** Plan buttons for a signed-in user. `column` says which pricing column is asking. */
export function Billing({
  lang,
  plan,
  column,
}: {
  lang: "en" | "ar";
  plan: string;
  column: "trial" | "pro";
}) {
  const t = TEXT[lang];
  const createCheckout = useAction(api.stripe.createCheckout);
  const createPortal = useAction(api.stripe.createPortal);
  const upgradeNow = useAction(api.stripe.upgradeNow);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  function errText(e: unknown) {
    return e instanceof ConvexError ? String(e.data) : t.failed;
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

  let body: React.ReactNode = null;
  if (column === "trial") {
    if (plan === "free")
      body = (
        <button className={primary} disabled={busy} onClick={() => go(() => createCheckout({}))}>
          {busy ? t.wait : t.start}
        </button>
      );
    else if (plan === "trial") body = <p className="text-sm font-semibold text-kept">{t.current}</p>;
  } else {
    if (plan === "pro")
      body = (
        <>
          <p className="mb-2 text-sm font-semibold text-kept">{t.current}</p>
          <button className={secondary} disabled={busy} onClick={() => go(() => createPortal({}))}>
            {t.manage}
          </button>
        </>
      );
    else if (plan === "trial")
      body = (
        <>
          <button className={primary} disabled={busy} onClick={onUpgrade}>
            {busy ? t.wait : t.upgrade}
          </button>
          <p className="mt-2 text-xs text-muted">{t.upgradeNote}</p>
          <button className={`${secondary} mt-2`} disabled={busy} onClick={() => go(() => createPortal({}))}>
            {t.manage}
          </button>
        </>
      );
    else
      body = (
        <button className={secondary} disabled={busy} onClick={() => go(() => createCheckout({}))}>
          {busy ? t.wait : t.again}
        </button>
      );
  }

  return (
    <div>
      {body}
      {msg && (
        <p role="status" className="mt-2 text-sm">
          {msg}
        </p>
      )}
    </div>
  );
}

/** Banner shown after returning from Stripe Checkout. */
export function CheckoutNotice({ lang }: { lang: "en" | "ar" }) {
  const t = TEXT[lang];
  const [state, setState] = useState<"" | "success" | "cancel">("");
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("checkout");
    // Read once from the URL after returning from Stripe
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (p === "success" || p === "cancel") setState(p);
  }, []);
  if (!state) return null;
  return (
    <div
      role="status"
      className={`border-b px-6 py-3 text-center text-sm ${
        state === "success" ? "border-kept/30 bg-kept/10 text-kept" : "border-rule bg-sheet text-muted"
      }`}
    >
      {state === "success" ? t.success : t.canceled}
    </div>
  );
}
