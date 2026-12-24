"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useAction, useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import { authClient } from "@/lib/auth-client";
import { Billing, CheckoutNotice } from "./Billing";
import { checkFacts, countWords, markChanges, sentenceRhythm } from "@/lib/textCheck";
import { Wordmark } from "./Wordmark";
import { FAQ_EN } from "@/lib/faq";

type Lang = "en" | "ar";
type Mode = "standard" | "formal" | "academic" | "simple" | "casual";

const MODES: Mode[] = ["standard", "formal", "academic", "simple", "casual"];

const T = {
  en: {
    nav: { how: "How it works", pricing: "Pricing", api: "API", faq: "FAQ" },
    switchLang: "العربية",
    signIn: "Sign in with Google",
    signOut: "Sign out",
    headline: "Make AI drafts read like a person wrote them.",
    sub: "A free AI humanizer. Paste your AI text and get it back in natural, varied sentences. Your meaning, names, numbers and citations stay put, and every changed word is highlighted so you can check it.",
    modes: { standard: "Standard", formal: "Formal", academic: "Academic", simple: "Simple", casual: "Casual" },
    modeHelp: {
      standard: "Our best all-round rewrite",
      formal: "Professional and polished",
      academic: "For essays and reports",
      simple: "Plain words, short sentences",
      casual: "Relaxed and conversational",
    },
    yourText: "Your text",
    result: "Humanized",
    placeholder: "Paste the text you want to rewrite…",
    empty: "Your humanized text appears here, with changed words highlighted.",
    words: (n: number) => `${n.toLocaleString()} ${n === 1 ? "word" : "words"}`,
    go: "Humanize",
    working: "Humanizing…",
    slow: "Starting the model. The first one after a quiet spell takes up to a minute.",
    clear: "Clear",
    copy: "Copy",
    copied: "Copied",
    paste: "Paste",
    tryLabel: "Or try an example:",
    samples: [
      ["ChatGPT essay", "In today's rapidly evolving world, technology plays a pivotal role in shaping education. Moreover, digital tools have transformed the way students learn, offering unprecedented access to information. Additionally, online platforms foster collaboration and creativity. Ultimately, embracing technology in classrooms is essential for preparing students to thrive in an increasingly interconnected global society."],
      ["Cold email", "I hope this email finds you well. I am reaching out to introduce our innovative platform, which helps businesses streamline their operations and boost productivity. Our solution leverages cutting-edge technology to deliver seamless results. I would love the opportunity to schedule a brief call to explore how we can support your goals."],
      ["Blog intro", "Are you looking to elevate your morning routine? In this comprehensive guide, we will delve into the essential habits that can transform your day. From mindful breathing to a nutritious breakfast, each step plays a crucial role in boosting your energy and focus. Let's explore these game-changing strategies together."],
    ] as [string, string][],
    again: "Try again",
    againHelp: "Rewrite the same text again. Uses words from your balance.",
    was: "Was:",
    added: "Added",
    rhythm: "Sentence rhythm",
    before: "Before",
    after: "After",
    rhythmNote: (v: number) =>
      v >= 0.5 ? "varied, like human writing" : v >= 0.35 ? "somewhat varied" : "even, like most AI drafts",
    showChanges: "Highlight changes",
    factsOk: (n: number) => `All ${n} names and numbers kept`,
    factsMiss: (m: string[]) => `Check these, they may have changed: ${m.join(", ")}`,
    noFacts: "No names or numbers to check",
    changedPct: (p: number) => `${p}% of words changed`,
    guestLeft: (n: number, bonus: number) => `${n} free words left. Sign in for ${bonus.toLocaleString()} more.`,
    guestStart: (g: number) => `Try ${g.toLocaleString()} words free, no account needed.`,
    freeLines: (g: number, b: number, m: number) => [`${g.toLocaleString()} words without an account`, `${b.toLocaleString()} more when you sign in`, `Up to ${m.toLocaleString()} words at a time`],
    left: (n: number) => `${n.toLocaleString()} words left`,
    perRequest: (n: number) => `Up to ${n.toLocaleString()} words at a time`,
    more: ["Enter a ", "promo code", " or ", "subscribe", " for more words."],
    admin: "Admin",
    tooLong: (n: number) => `Shorten your text to ${n.toLocaleString()} words or fewer.`,
    error: "The rewrite didn't finish. Try again in a moment.",
    howTitle: "How it works",
    how: [
      ["Paste", "Drop in a draft from ChatGPT, Claude, Gemini or anywhere else. Pick a mode that fits where it's going."],
      ["Rewrite", "Our own model, trained on human-written essays and articles, rewrites it paragraph by paragraph. No third-party AI sees your text."],
      ["Check", "Changed words are highlighted and names and numbers are checked against your original, so nothing slips through unnoticed."],
    ],
    pricingTitle: "Pricing",
    pricingSub: "Pay for words you rewrite. No hidden fees, cancel anytime.",
    plans: {
      free: { name: "Free", price: "$0", per: "", lines: ["60 words without an account", "90 more when you sign in", "Up to 1,000 words at a time"] },
      trial: { name: "3-day trial", price: "$1.99", per: "once", lines: ["3,000 words for 3 days", "All modes", "Becomes Pro at $9.99/month unless you cancel"] },
      pro: { name: "Pro", price: "$9.99", per: "/month", lines: ["20,000 words every month", "Up to 3,000 words at a time", "API access for your apps"] },
    },
    freeCta: "Use it above",
    signInToBuy: "Sign in to start",
    codeLabel: "Have a promo code?",
    codeApply: "Apply",
    codeAdded: (n: number) => `${n.toLocaleString()} words added.`,
    apiTitle: "Build it into your product",
    apiSub: "The same model is available over a simple HTTPS API. Create a key, send text, get the rewrite back. Words come from the same balance as the website.",
    apiCta: "Read the API docs",
    faqTitle: "Questions",
    faq: FAQ_EN,
    footer: "The Human Text",
    privacy: "We store word counts, never your text.",
    privacyLink: "Privacy",
    termsLink: "Terms",
    contact: "Contact",
    beta: "Beta",
  },
  ar: {
    nav: { how: "طريقة العمل", pricing: "الأسعار", api: "واجهة API", faq: "أسئلة" },
    switchLang: "English",
    signIn: "تسجيل الدخول عبر Google",
    signOut: "تسجيل الخروج",
    headline: "اجعل نصوص الذكاء الاصطناعي تبدو كأن إنساناً كتبها.",
    sub: "أداة مجانية لأنسنة نصوص الذكاء الاصطناعي. الصق نصك واستلمه بجمل طبيعية ومتنوعة. يبقى المعنى والأسماء والأرقام والمراجع كما هي، وتظهر كل كلمة تغيّرت بلون مميز لتراجعها.",
    modes: { standard: "عادي", formal: "رسمي", academic: "أكاديمي", simple: "بسيط", casual: "ودّي" },
    modeHelp: {
      standard: "أفضل إعادة صياغة عامة",
      formal: "مهني ومصقول",
      academic: "للمقالات والتقارير",
      simple: "كلمات سهلة وجمل قصيرة",
      casual: "أسلوب حواري مريح",
    },
    yourText: "نصك",
    result: "النص البشري",
    placeholder: "الصق النص الذي تريد إعادة صياغته…",
    empty: "ستظهر النتيجة هنا مع تمييز الكلمات التي تغيّرت.",
    words: (n: number) => `${n.toLocaleString("ar")} كلمة`,
    go: "حوّله لنص بشري",
    working: "جارٍ التحويل…",
    slow: "يتم تشغيل النموذج. قد تستغرق أول عملية بعد فترة هدوء حتى دقيقة.",
    clear: "مسح",
    copy: "نسخ",
    copied: "تم النسخ",
    paste: "لصق",
    tryLabel: "",
    samples: [] as [string, string][],
    again: "أعد المحاولة",
    againHelp: "أعد صياغة النص نفسه مرة أخرى. تُخصم الكلمات من رصيدك.",
    was: "كان:",
    added: "مُضاف",
    rhythm: "إيقاع الجمل",
    before: "قبل",
    after: "بعد",
    rhythmNote: (v: number) =>
      v >= 0.5 ? "متنوع مثل الكتابة البشرية" : v >= 0.35 ? "متنوع إلى حد ما" : "متساوٍ مثل أغلب نصوص الذكاء الاصطناعي",
    showChanges: "تمييز التغييرات",
    factsOk: (n: number) => `تم الحفاظ على جميع الأسماء والأرقام (${n})`,
    factsMiss: (m: string[]) => `راجع هذه، ربما تغيّرت: ${m.join("، ")}`,
    noFacts: "لا توجد أسماء أو أرقام للتحقق منها",
    changedPct: (p: number) => `تغيّرت ${p}% من الكلمات`,
    guestLeft: (n: number, bonus: number) => `تبقّى لك ${n} كلمة مجانية. سجّل الدخول لتحصل على ${bonus.toLocaleString()} كلمة إضافية.`,
    guestStart: (g: number) => `جرّب ${g.toLocaleString()} كلمة مجاناً بدون حساب.`,
    freeLines: (g: number, b: number, m: number) => [`${g.toLocaleString()} كلمة بدون حساب`, `${b.toLocaleString()} كلمة إضافية عند تسجيل الدخول`, `حتى ${m.toLocaleString()} كلمة في المرة`],
    left: (n: number) => `تبقّى ${n.toLocaleString("ar")} كلمة`,
    perRequest: (n: number) => `حتى ${n.toLocaleString("ar")} كلمة في المرة`,
    more: ["أدخل ", "رمزًا ترويجيًا", " أو ", "اشترك", " للحصول على كلمات أكثر."],
    admin: "لوحة الإدارة",
    tooLong: (n: number) => `اختصر النص إلى ${n.toLocaleString("ar")} كلمة أو أقل.`,
    error: "لم تكتمل إعادة الصياغة. حاول مرة أخرى بعد قليل.",
    howTitle: "طريقة العمل",
    how: [
      ["الصق", "ضع مسودة من ChatGPT أو Claude أو Gemini أو أي مصدر آخر."],
      ["أعد الصياغة", "نموذجنا الخاص المدرَّب على نصوص بشرية يعيد صياغة النص فقرة فقرة. لا يرى نصك أي ذكاء اصطناعي من طرف ثالث."],
      ["راجع", "تظهر الكلمات المتغيّرة بلون مميز، ونتحقق من الأسماء والأرقام مقارنة بالنص الأصلي."],
    ],
    pricingTitle: "الأسعار",
    pricingSub: "تدفع مقابل الكلمات التي تعيد صياغتها. بدون رسوم خفية، ويمكنك الإلغاء في أي وقت.",
    plans: {
      free: { name: "مجاني", price: "0$", per: "", lines: ["60 كلمة بدون حساب", "90 كلمة إضافية عند تسجيل الدخول", "حتى 1,000 كلمة في المرة"] },
      trial: { name: "تجربة 3 أيام", price: "1.99$", per: "مرة واحدة", lines: ["3,000 كلمة لمدة 3 أيام", "جميع الأنماط", "تتحول إلى الاحترافية بـ 9.99$ شهرياً ما لم تلغِها"] },
      pro: { name: "احترافية", price: "9.99$", per: "/شهرياً", lines: ["20,000 كلمة كل شهر", "حتى 3,000 كلمة في المرة", "الوصول إلى واجهة API"] },
    },
    freeCta: "استخدمه في الأعلى",
    signInToBuy: "سجّل الدخول للبدء",
    codeLabel: "لديك رمز ترويجي؟",
    codeApply: "تطبيق",
    codeAdded: (n: number) => `تمت إضافة ${n.toLocaleString("ar")} كلمة.`,
    apiTitle: "أضفه إلى منتجك",
    apiSub: "النموذج نفسه متاح عبر واجهة HTTPS بسيطة. أنشئ مفتاحاً، أرسل النص، واستلم النتيجة. تُخصم الكلمات من رصيدك نفسه.",
    apiCta: "اقرأ توثيق الواجهة",
    faqTitle: "أسئلة شائعة",
    faq: [
      ["ما هي أداة أنسنة النصوص؟", "أداة تعيد صياغة النصوص المكتوبة بـ ChatGPT أو Claude أو Gemini أو غيرها لتبدو كأن إنساناً كتبها: جمل متنوعة الطول، وكلمات طبيعية، وأسلوب أقل جموداً. يقوم «النص البشري» بذلك بنموذجه الخاص ويحافظ على المعنى والأسماء والأرقام."],
      ["هل «النص البشري» مجاني؟", "نعم. يمكنك أنسنة النصوص مجاناً بدون حساب، وتحصل على كلمات مجانية إضافية عند تسجيل الدخول بحساب Google. التجربة والخطة الاحترافية لمن يحتاج كلمات أكثر."],
      ["هل ستتجاوز النتيجة أدوات كشف الذكاء الاصطناعي؟", "لا يمكن لأي أداة أن تعد بذلك بصدق. أدوات الكشف تختلف فيما بينها وتتغير باستمرار. نختبر كل إصدار جديد من نموذجنا ولا نطلق إلا الإصدارات الأفضل من سابقتها، لكننا لا نضمن نتيجة أي أداة كشف."],
      ["هل يتم حفظ نصي؟", "لا. نحفظ عدد الكلمات المستخدمة للفوترة فقط، ولا نحفظ النص نفسه، ولا نستخدمه في التدريب."],
      ["ما اللغات المدعومة؟", "الإنجليزية مدعومة بالكامل. العربية في مرحلة تجريبية."],
      ["هل يغيّر الحقائق؟", "النموذج مدرَّب على الحفاظ على الأسماء والأرقام والمراجع، وبعد كل عملية نتحقق منها وننبهك إلى أي اختلاف."],
      ["هل يمكنني الإلغاء؟", "نعم، في أي وقت من «إدارة الاشتراك». التجربة 1.99$ مرة واحدة، وإن لم تلغِها خلال 3 أيام تتحول إلى الاحترافية بـ 9.99$ شهرياً."],
    ],
    privacyLink: "الخصوصية",
    termsLink: "الشروط",
    contact: "تواصل معنا",
    footer: "النص البشري",
    privacy: "نحفظ عدد الكلمات فقط، ولا نحفظ نصك أبداً.",
    beta: "تجريبي",
  },
};

const FREE_LIMIT = 1000;
const PAID_LIMIT = 3000;

export default function Home() {
  const user = useQuery(api.auth.getCurrentUser);
  const account = useQuery(api.accounts.myAccount);
  const lim = useQuery(api.settings.limits) ?? { guestWords: 60, signupBonusWords: 90, maxWordsPerRequest: 1000 };
  const ensureAccount = useMutation(api.accounts.ensureAccount);
  const redeemCode = useMutation(api.accounts.redeemCode);
  const humanize = useAction(api.humanize.humanize);

  const [lang, setLang] = useState<Lang>("en");
  const [mode, setMode] = useState<Mode>("standard");
  const [text, setText] = useState("");
  const [source, setSource] = useState(""); // the text the current output was made from
  const [output, setOutput] = useState("");
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState("");
  const [guestLeft, setGuestLeft] = useState<number | null>(null);
  const [showChanges, setShowChanges] = useState(true);
  const [copied, setCopied] = useState(false);
  const [code, setCode] = useState("");
  const [codeMsg, setCodeMsg] = useState("");
  const [codeFrom, setCodeFrom] = useState<"inline" | "pricing">("pricing");
  const isMac = useSyncExternalStore(
    () => () => {},
    () => /Mac|iPhone|iPad/.test(navigator.userAgent),
    () => true
  );

  const t = T[lang];
  const ar = lang === "ar";

  useEffect(() => {
    if (user) ensureAccount();
  }, [user, ensureAccount]);

  const words = countWords(text);
  const limit = account && account.plan !== "free" ? PAID_LIMIT : FREE_LIMIT;
  const tooLong = words > limit;

  const pieces = useMemo(() => (output ? markChanges(source, output) : []), [source, output]);
  const facts = useMemo(() => (output ? checkFacts(source, output) : null), [source, output]);
  const changedPct = useMemo(() => {
    const words = pieces.flatMap((p) => p.text.split(/\s+/).filter(Boolean).map(() => p.changed));
    return words.length ? Math.round((100 * words.filter(Boolean).length) / words.length) : 0;
  }, [pieces]);
  const rhythm = useMemo(
    () => (output ? { before: sentenceRhythm(source), after: sentenceRhythm(output) } : null),
    [source, output]
  );

  async function onPaste() {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) setText(clip);
    } catch {
      document.getElementById("src")?.focus(); // permission refused: let them paste by hand
    }
  }

  function errMsg(e: unknown) {
    if (e instanceof ConvexError) return String(e.data);
    if (e instanceof Error && e.message && !/fetch|network|Server Error/i.test(e.message)) return e.message;
    return t.error;
  }

  async function onRewrite() {
    if (!text.trim() || busy || tooLong) return;
    setError("");
    setBusy(true);
    setSlow(false);
    const slowTimer = setTimeout(() => setSlow(true), 8000);
    const style = ar ? "arabic" : mode;
    try {
      if (user) {
        const res = await humanize({ text, style });
        setOutput(res.result);
      } else {
        const r = await fetch("/api/guest-humanize", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text, style }),
        });
        const data = await r.json();
        if (!r.ok) throw new Error(data.error);
        setOutput(data.result);
        setGuestLeft(data.remaining);
      }
      setSource(text);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      clearTimeout(slowTimer);
      setBusy(false);
      setSlow(false);
    }
  }

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked: user can still select the text */
    }
  }

  async function onRedeem(from: "inline" | "pricing") {
    setCodeFrom(from);
    setCodeMsg("");
    try {
      const res = await redeemCode({ code });
      setCodeMsg(t.codeAdded(res.added));
      setCode("");
    } catch (e) {
      setCodeMsg(errMsg(e));
    }
  }

  const paneText = ar ? "font-arabic text-[19px] leading-[1.9]" : "font-serif text-[18px] leading-[1.7]";
  const signIn = () => authClient.signIn.social({ provider: "google" });

  return (
    <div dir={ar ? "rtl" : "ltr"} lang={lang} className={ar ? "font-arabic" : ""}>
      <CheckoutNotice lang={lang} />

      {/* Header */}
      <header className="border-b border-rule bg-sheet">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-5 py-3.5">
          <Link href="/" className="flex items-baseline gap-2 text-ink">
            <Wordmark ar={ar} />
          </Link>
          <nav className="hidden items-center gap-5 text-sm text-muted md:flex">
            <a href="#how" className="hover:text-ink">{t.nav.how}</a>
            <a href="#pricing" className="hover:text-ink">{t.nav.pricing}</a>
            <Link href="/developers" className="hover:text-ink">{t.nav.api}</Link>
            <a href="#faq" className="hover:text-ink">{t.nav.faq}</a>
          </nav>
          <div className="ms-auto flex items-center gap-3 text-sm">
            <button
              onClick={() => {
                setLang(ar ? "en" : "ar");
                setOutput("");
                setError("");
              }}
              className="rounded px-2 py-1 text-muted hover:text-ink"
              lang={ar ? "en" : "ar"}
            >
              {t.switchLang}
            </button>
            {user ? (
              <>
                {account && (
                  <span className="hidden rounded-full bg-paper px-3 py-1 text-muted sm:inline">
                    {t.left(account.wordsLeft)}
                  </span>
                )}
                {account?.isAdmin && (
                  <a href="/admin" className="font-semibold text-pencil hover:text-pencil-dark">
                    {t.admin}
                  </a>
                )}
                <button onClick={() => authClient.signOut()} className="text-muted hover:text-ink">
                  {t.signOut}
                </button>
              </>
            ) : (
              user === null && (
                <button
                  onClick={signIn}
                  className="rounded-md border border-rule bg-sheet px-3 py-1.5 font-semibold text-ink hover:border-ink"
                >
                  {t.signIn}
                </button>
              )
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero + tool */}
        <section className="mx-auto max-w-6xl px-5 pt-10 pb-16 md:pt-14">
          <h1
            className={`mx-auto text-balance text-center text-ink ${
              ar
                ? "text-[34px] leading-[1.4] md:text-[44px]"
                : "font-serif text-[36px] leading-[1.08] tracking-[-0.01em] md:text-[46px] lg:text-[54px]"
            }`}
          >
            {t.headline}
          </h1>
          <p className="mx-auto mt-4 max-w-5xl text-pretty text-center text-[17px] leading-relaxed text-muted">{t.sub}</p>

          {/* Mode picker (Arabic has a single beta mode) */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2" role="radiogroup" aria-label="Mode">
            {ar ? (
              <span className="inline-flex items-center gap-2 rounded-md border border-ink bg-sheet px-3 py-1.5 text-sm font-semibold">
                العربية <span className="rounded bg-mark px-1.5 text-xs text-ink">{t.beta}</span>
              </span>
            ) : (
              MODES.map((m) => (
                <button
                  key={m}
                  role="radio"
                  aria-checked={mode === m}
                  title={t.modeHelp[m]}
                  onClick={() => setMode(m)}
                  className={`rounded-md border px-3 py-1.5 text-sm transition-colors ${
                    mode === m
                      ? "border-ink bg-ink font-semibold text-white"
                      : "border-rule bg-sheet text-ink hover:border-ink"
                  }`}
                >
                  {t.modes[m]}
                </button>
              ))
            )}
            {!ar && <span className="ms-1 text-sm text-muted">{t.modeHelp[mode]}</span>}
          </div>

          {/* Editor */}
          <div className="mt-4 grid overflow-hidden rounded-lg border border-rule bg-sheet shadow-[0_1px_0_rgba(24,33,47,0.04),0_12px_32px_-18px_rgba(24,33,47,0.25)] md:grid-cols-2">
            {/* Input */}
            <div className="flex min-h-[380px] flex-col border-b border-rule md:border-b-0 md:border-e">
              <div className="flex items-center justify-between px-5 pt-4 text-sm">
                <span className="font-semibold">{t.yourText}</span>
                {text ? (
                  <button
                    onClick={() => {
                      setText("");
                      setOutput("");
                      setError("");
                    }}
                    className="text-muted hover:text-ink"
                  >
                    {t.clear}
                  </button>
                ) : (
                  <button onClick={onPaste} className="inline-flex items-center gap-1.5 font-semibold text-pencil hover:text-pencil-dark">
                    <ClipboardIcon /> {t.paste}
                  </button>
                )}
              </div>
              <label htmlFor="src" className="sr-only">{t.yourText}</label>
              <textarea
                id="src"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") onRewrite();
                }}
                placeholder={t.placeholder}
                className={`flex-1 resize-none bg-transparent px-5 py-3 text-ink outline-none focus-visible:outline-none focus-visible:bg-pencil/[0.02] placeholder:text-muted/70 ${paneText}`}
              />
              {!text && t.samples.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 px-5 pb-4 text-sm">
                  <span className="text-muted">{t.tryLabel}</span>
                  {t.samples.map(([label, sample]) => (
                    <button
                      key={label}
                      onClick={() => setText(sample)}
                      className="rounded-full border border-rule px-3 py-1 text-ink hover:border-ink"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-3 border-t border-rule px-5 py-3">
                <span className={`text-sm ${tooLong ? "font-semibold text-alert" : "text-muted"}`}>
                  {tooLong ? t.tooLong(limit) : t.words(words)}
                </span>
                <button
                  onClick={onRewrite}
                  disabled={!text.trim() || busy || tooLong}
                  className="ms-auto inline-flex items-center gap-2 rounded-md bg-pencil px-5 py-2.5 text-sm font-semibold text-white hover:bg-pencil-dark disabled:cursor-not-allowed disabled:bg-rule disabled:text-muted [&:disabled_kbd]:bg-black/5 [&:disabled_kbd]:text-muted"
                >
                  {busy && <span className="size-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
                  {busy ? t.working : t.go}
                  {!busy && (
                    <kbd dir="ltr" className="hidden rounded bg-white/15 px-1.5 py-0.5 font-sans text-[11px] font-medium text-white/80 md:inline">
                      {isMac ? "⌘ ↵" : "Ctrl ↵"}
                    </kbd>
                  )}
                </button>
              </div>
            </div>

            {/* Output */}
            <div className="flex min-h-[380px] flex-col bg-[#fbfcfd]">
              <div className="flex items-center justify-between gap-3 px-5 pt-4 text-sm">
                <span className="font-semibold">{t.result}</span>
                {output && (
                  <div className="flex items-center gap-4">
                    <label className="flex cursor-pointer items-center gap-1.5 text-muted">
                      <input
                        type="checkbox"
                        checked={showChanges}
                        onChange={(e) => setShowChanges(e.target.checked)}
                        className="accent-pencil"
                      />
                      {t.showChanges}
                    </label>
                    {text === source && (
                      <button
                        onClick={onRewrite}
                        disabled={busy}
                        title={t.againHelp}
                        className="text-muted hover:text-ink disabled:opacity-50"
                      >
                        {t.again}
                      </button>
                    )}
                    <button onClick={onCopy} className="font-semibold text-pencil hover:text-pencil-dark">
                      {copied ? t.copied : t.copy}
                    </button>
                  </div>
                )}
              </div>
              <div
                className={`flex-1 whitespace-pre-wrap px-5 py-3 ${paneText} ${output ? "text-ink" : "text-muted/80"}`}
                aria-live="polite"
              >
                {busy && !output ? (
                  <span className="text-muted">{slow ? t.slow : t.working}</span>
                ) : output ? (
                  showChanges ? (
                    pieces.map((p, i) =>
                      p.changed ? (
                        <mark
                          key={i}
                          tabIndex={0}
                          data-was={p.was ? `${t.was} ${p.was}` : t.added}
                          className="changed text-ink"
                        >
                          {p.text}
                        </mark>
                      ) : (
                        <span key={i}>{p.text}</span>
                      )
                    )
                  ) : (
                    output
                  )
                ) : (
                  <span className="text-[16px] font-sans">{t.empty}</span>
                )}
              </div>
              {output && facts && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-rule px-5 py-3 text-sm">
                  {facts.total === 0 ? (
                    <span className="text-muted">{t.noFacts}</span>
                  ) : facts.missing.length === 0 ? (
                    <span className="flex items-center gap-1.5 font-semibold text-kept">
                      <Check /> {t.factsOk(facts.total)}
                    </span>
                  ) : (
                    <span className="font-semibold text-alert">{t.factsMiss(facts.missing.slice(0, 6))}</span>
                  )}
                  <span className="text-muted">{t.changedPct(changedPct)}</span>
                </div>
              )}
              {output && rhythm && rhythm.after.lengths.length > 1 && (
                <div className="flex flex-wrap items-end gap-x-5 gap-y-2 border-t border-rule px-5 py-3 text-sm">
                  <span className="text-muted">
                    <span className="font-semibold text-ink">{t.rhythm}:</span> {t.rhythmNote(rhythm.after.variety)}
                  </span>
                  <div className="ms-auto flex items-end gap-4" dir="ltr">
                    {(
                      [
                        [t.before, rhythm.before.lengths, "bg-muted/40"],
                        [t.after, rhythm.after.lengths, "bg-ink"],
                      ] as const
                    ).map(([label, lengths, color]) => {
                      const max = Math.max(...rhythm.before.lengths, ...rhythm.after.lengths, 1);
                      return (
                        <div key={label} className="flex items-end gap-1.5" aria-label={`${label}: ${lengths.join(", ")}`} role="img">
                          <span className="text-xs text-muted">{label}</span>
                          <div className="flex h-6 items-end gap-[2px]">
                            {lengths.slice(0, 40).map((n, i) => (
                              <span key={i} className={`w-[3px] rounded-sm ${color}`} style={{ height: `${Math.max(12, (100 * n) / max)}%` }} />
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Status line under the editor */}
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted">
            {error ? (
              <span role="alert" className="font-semibold text-alert">{error}</span>
            ) : user ? (
              account && (
                <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1.5">
                  <span>
                    {t.left(account.wordsLeft)} · {t.perRequest(limit)}
                  </span>
                  {account.plan !== "pro" && (
                    <>
                      <span aria-hidden="true">·</span>
                      <form
                        className="inline-flex items-center gap-1.5"
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (code.trim()) onRedeem("inline");
                        }}
                      >
                        <label htmlFor="code-inline">
                          {t.more[0]}
                          {t.more[1]}
                        </label>
                        <input
                          id="code-inline"
                          value={code}
                          onChange={(e) => setCode(e.target.value)}
                          placeholder="CODE"
                          autoComplete="off"
                          spellCheck={false}
                          dir="ltr"
                          className="h-7 w-28 rounded-md border border-rule bg-sheet px-2 text-sm uppercase text-ink outline-none placeholder:text-muted/60 focus:border-ink"
                        />
                        <button
                          disabled={!code.trim()}
                          className="h-7 rounded-md border border-rule bg-sheet px-2.5 font-semibold text-ink hover:border-ink disabled:text-muted disabled:hover:border-rule"
                        >
                          {t.codeApply}
                        </button>
                      </form>
                      <span>
                        {t.more[2].trim()}{" "}
                        <a href="#pricing" className="font-semibold text-pencil underline-offset-2 hover:underline">
                          {t.more[3]}
                        </a>
                        {t.more[4]}
                      </span>
                      {codeMsg && codeFrom === "inline" && (
                        <span role="status" className="font-semibold text-ink">
                          {codeMsg}
                        </span>
                      )}
                    </>
                  )}
                </span>
              )
            ) : (
              user === null && (
                <span>
                  {guestLeft !== null ? t.guestLeft(guestLeft, lim.signupBonusWords) : t.guestStart(lim.guestWords)}{" "}
                  <button onClick={signIn} className="font-semibold text-pencil underline-offset-2 hover:underline">
                    {t.signIn}
                  </button>
                </span>
              )
            )}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="border-t border-rule bg-sheet">
          <div className="mx-auto max-w-6xl px-5 py-16">
            <h2 className={`text-ink ${ar ? "text-3xl" : "font-serif text-[34px] leading-tight"}`}>{t.howTitle}</h2>
            <ol className="mt-8 grid gap-10 md:grid-cols-3">
              {t.how.map(([title, body], i) => (
                <li key={title} className="border-t-2 border-ink pt-4">
                  <div className="flex items-baseline gap-3">
                    <span className={`text-2xl text-muted ${ar ? "" : "font-serif italic"}`}>{i + 1}</span>
                    <h3 className="text-lg font-semibold">{title}</h3>
                  </div>
                  <p className="mt-2 text-muted">{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="border-t border-rule">
          <div className="mx-auto max-w-6xl px-5 py-16">
            <h2 className={`text-ink ${ar ? "text-3xl" : "font-serif text-[34px] leading-tight"}`}>{t.pricingTitle}</h2>
            <p className="mt-2 text-muted">{t.pricingSub}</p>

            <div className="mt-8 grid overflow-hidden rounded-lg border border-rule bg-sheet md:grid-cols-3">
              {(["free", "trial", "pro"] as const).map((key) => {
                const p = t.plans[key];
                const featured = key === "pro";
                return (
                  <div
                    key={key}
                    className={`flex flex-col p-6 ${key !== "pro" ? "border-b border-rule md:border-b-0 md:border-e" : ""} ${
                      featured ? "bg-ink text-white" : ""
                    }`}
                  >
                    <h3 className="text-base font-semibold">{p.name}</h3>
                    <p className="mt-3 flex items-baseline gap-1">
                      <span className={`text-4xl ${ar ? "" : "font-serif"}`}>{p.price}</span>
                      {p.per && <span className={featured ? "text-white/70" : "text-muted"}>{p.per}</span>}
                    </p>
                    <ul className={`mt-5 flex-1 space-y-2 text-[15px] ${featured ? "text-white/85" : "text-muted"}`}>
                      {(key === "free" ? t.freeLines(lim.guestWords, lim.signupBonusWords, lim.maxWordsPerRequest) : p.lines).map((l) => (
                        <li key={l} className="flex gap-2">
                          <Check className={featured ? "mt-1 text-mark" : "mt-1 text-kept"} />
                          <span>{l}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-6">
                      {key === "free" ? (
                        <a
                          href="#src"
                          className="inline-flex w-full items-center justify-center rounded-md border border-rule px-4 py-2.5 text-sm font-semibold hover:border-ink"
                        >
                          {t.freeCta}
                        </a>
                      ) : user && account ? (
                        <div className={featured ? "[&_.text-muted]:text-white/70 [&_.text-kept]:text-mark" : ""}>
                          <Billing lang={lang} plan={account.plan} column={key} />
                        </div>
                      ) : (
                        <button
                          onClick={signIn}
                          className={`inline-flex w-full items-center justify-center rounded-md px-4 py-2.5 text-sm font-semibold ${
                            featured ? "bg-white text-ink hover:bg-paper" : "bg-pencil text-white hover:bg-pencil-dark"
                          }`}
                        >
                          {t.signInToBuy}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {user && (
              <form
                className="mt-6 flex flex-wrap items-center gap-2 text-sm"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (code.trim()) onRedeem("pricing");
                }}
              >
                <label htmlFor="code" className="text-muted">{t.codeLabel}</label>
                <input
                  id="code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-40 rounded-md border border-rule bg-sheet px-3 py-1.5 uppercase outline-none focus:border-ink"
                  dir="ltr"
                />
                <button className="rounded-md border border-rule bg-sheet px-3 py-1.5 font-semibold hover:border-ink">
                  {t.codeApply}
                </button>
                {codeMsg && codeFrom === "pricing" && <span role="status">{codeMsg}</span>}
              </form>
            )}
          </div>
        </section>

        {/* API */}
        <section className="border-t border-rule bg-ink text-white">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 md:grid-cols-2">
            <div>
              <h2 className={`${ar ? "text-3xl" : "font-serif text-[34px] leading-tight"}`}>{t.apiTitle}</h2>
              <p className="mt-3 max-w-md text-white/75">{t.apiSub}</p>
              <Link
                href="/developers"
                className="mt-6 inline-flex rounded-md bg-white px-4 py-2.5 text-sm font-semibold text-ink hover:bg-paper"
              >
                {t.apiCta}
              </Link>
            </div>
            <pre
              dir="ltr"
              className="overflow-x-auto rounded-lg border border-white/15 bg-black/25 p-5 text-left font-mono text-[13px] leading-relaxed text-white/90"
            >
{`curl https://thehumantext.com/v1/humanize \\
  -H "Authorization: Bearer tht_…" \\
  -H "Content-Type: application/json" \\
  -d '{"text": "Your draft…", "style": "standard"}'

{ "text": "The rewrite…",
  "words_used": 212,
  "words_left": 19788 }`}
            </pre>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="border-t border-rule bg-sheet">
          <div className="mx-auto max-w-3xl px-5 py-16">
            <h2 className={`text-ink ${ar ? "text-3xl" : "font-serif text-[34px] leading-tight"}`}>{t.faqTitle}</h2>
            <div className="mt-6 divide-y divide-rule border-y border-rule">
              {t.faq.map(([q, a]) => (
                <details key={q} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                    {q}
                    <span className="text-xl text-muted transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-2 text-muted">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-8 text-sm text-muted">
          <span className="font-semibold text-ink">{t.footer}</span>
          <span>{t.privacy}</span>
          <span className="ms-auto flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/developers" className="hover:text-ink">{t.nav.api}</Link>
            <Link href="/privacy" className="hover:text-ink">{t.privacyLink}</Link>
            <Link href="/terms" className="hover:text-ink">{t.termsLink}</Link>
            <a href="mailto:info@aayhtech.com" className="hover:text-ink">{t.contact}</a>
          </span>
        </div>
      </footer>
    </div>
  );
}

function ClipboardIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="3.5" y="3" width="9" height="11" rx="1.5" />
      <path d="M6 3V2.5A.5.5 0 0 1 6.5 2h3a.5.5 0 0 1 .5.5V3" strokeLinecap="round" />
    </svg>
  );
}

function Check({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={`size-4 shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="2.2">
      <path d="M3 8.5l3.2 3L13 4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
