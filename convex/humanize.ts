import { ConvexError, v } from "convex/values";
import { action, internalAction, internalMutation, internalQuery } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { authComponent } from "./auth";

// Writing modes. Every mode runs on our own trained model; the hint is added to the
// training system prompt. "standard" uses the exact training prompt (best quality).
const STYLES: Record<string, string> = {
  standard: "",
  formal: "Use a formal, professional tone.",
  academic: "Use a clear academic tone suitable for an essay or report.",
  simple: "Use plain, simple words and short sentences that are easy to read.",
  casual: "Use a relaxed, conversational tone.",
  arabic: "The text is in Arabic. Write the result in natural Modern Standard Arabic.",
};
// Older style names still accepted (API clients, cached pages)
const STYLE_ALIASES: Record<string, string> = {
  normal: "standard", student: "simple", esl: "simple", writer: "formal", oldstyle: "formal",
};
function resolveStyle(style: string): string {
  return STYLE_ALIASES[style] ?? style;
}

const PAID_MAX_WORDS = 3000;
const CHUNK_WORDS = 700;

function countWords(t: string): number {
  return t.trim().split(/\s+/).filter(Boolean).length;
}

function checkInput(text: string, style: string) {
  if (!(style in STYLES)) throw new ConvexError("Unknown mode");
  if (text.length > 40000) throw new ConvexError("Text is too long");
}

function chunkText(text: string, maxWords: number = CHUNK_WORDS): string[] {
  const paras = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let cur: string[] = [];
  let curWords = 0;
  const flush = () => {
    if (cur.length) {
      chunks.push(cur.join("\n\n"));
      cur = [];
      curWords = 0;
    }
  };
  for (const p of paras) {
    const w = countWords(p);
    if (w > maxWords) {
      flush();
      const sentences = p.match(/[^.!?؟]+[.!?؟]*\s*/g) ?? [p];
      let s: string[] = [];
      let sw = 0;
      for (const sen of sentences) {
        const n = countWords(sen);
        if (sw + n > maxWords && s.length) {
          chunks.push(s.join("").trim());
          s = [];
          sw = 0;
        }
        s.push(sen);
        sw += n;
      }
      if (s.length) chunks.push(s.join("").trim());
      continue;
    }
    if (curWords + w > maxWords) flush();
    cur.push(p);
    curWords += w;
  }
  flush();
  return chunks.length ? chunks : [text];
}

async function getUserId(ctx: MutationCtx): Promise<string | null> {
  try {
    const user = await authComponent.getAuthUser(ctx);
    return user ? String(user._id) : null;
  } catch {
    return null;
  }
}

async function checkSiteLimits(
  ctx: MutationCtx,
  words: number,
  paid: boolean
): Promise<Doc<"settings">> {
  const settings = await ctx.db.query("settings").first();
  if (!settings || !settings.humanizeEnabled) {
    throw new ConvexError("The humanizer is paused right now. Please try later.");
  }
  if (words < 1) throw new ConvexError("Please paste some text");
  const limit = paid
    ? Math.max(PAID_MAX_WORDS, settings.maxWordsPerRequest)
    : settings.maxWordsPerRequest;
  if (words > limit) {
    throw new ConvexError(
      paid
        ? `Max ${limit} words per request`
        : `Max ${limit} words per request. Upgrade to humanize up to ${PAID_MAX_WORDS} words at once.`
    );
  }
  return settings;
}

// ---------- Our own trained model (served on Modal) ----------

// Must match the system prompt used in training (Colab notebook, Step 4).
const SYSTEM_PROMPT =
  "Rewrite the user's text so it reads like natural human writing. " +
  "Keep the exact meaning, every fact, name, number and citation. " +
  "Return only the rewritten text.";
// The model was trained on paragraphs of up to ~220 words, so send it pieces that size.
const MODEL_CHUNK_WORDS = 220;

// How many versions the model writes per paragraph. More = more consistent results, more GPU time.
const CANDIDATES = 3;

const normWord = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** Numbers and proper names in `src` that are missing from `out` (0 = all kept). */
function missingFacts(src: string, out: string) {
  const numRe = /\d+(?:[.,]\d+)*%?/g;
  const clean = (n: string) => n.replace(/,/g, "").replace(/\.$/, "");
  const outNums = new Set((out.match(numRe) ?? []).map(clean));
  const low = out.toLowerCase();
  const starts = new Set(
    (src.match(/(?:^|[.!?]\s+)([A-Z][a-z]+)/g) ?? []).map((x) => x.replace(/^[.!?\s]+/, ""))
  );
  const names = new Set(
    (src.match(/\b[A-Z][a-zA-Z]+(?:\s[A-Z][a-zA-Z]+)*/g) ?? []).filter(
      (c) => !(c.split(" ").length === 1 && starts.has(c))
    )
  );
  let miss = 0;
  new Set((src.match(numRe) ?? []).map(clean)).forEach((n) => {
    if (!outNums.has(n)) miss++;
  });
  names.forEach((n) => {
    if (!low.includes(n.toLowerCase())) miss++;
  });
  return miss;
}

/** Share of the output's word pairs that also appear in the input (lower = more rewritten). */
function overlap(src: string, out: string) {
  const pairs = (t: string) => {
    const w = t.split(/\s+/).map(normWord).filter(Boolean);
    return w.slice(1).map((x, i) => w[i] + " " + x);
  };
  const a = new Set(pairs(src));
  const b = pairs(out);
  return b.length ? b.filter((p) => a.has(p)).length / b.length : 1;
}

/** Keep the version that keeps every fact, stays close in length, and changes the most. */
function pickBest(src: string, candidates: string[]) {
  const n = countWords(src);
  const scored = candidates.map((c) => {
    const ratio = countWords(c) / Math.max(1, n);
    const lengthPenalty = ratio < 0.55 || ratio > 1.35 ? 1 : 0;
    return { c, key: [missingFacts(src, c), lengthPenalty, overlap(src, c)] };
  });
  scored.sort((x, y) => x.key[0] - y.key[0] || x.key[1] - y.key[1] || x.key[2] - y.key[2]);
  return scored[0].c;
}

/** Remove heading-like lines ("Professional career") that the model added but the input doesn't have. */
function dropInventedHeadings(input: string, output: string) {
  const low = input.toLowerCase();
  return output
    .split("\n")
    .filter((line) => !(isHeading(line) && !low.includes(line.trim().toLowerCase())))
    .join("\n");
}

export async function callModel(text: string, style: string) {
  const base = process.env.MODAL_HUMANIZER_URL?.replace(/\/+$/, "");
  const key = process.env.MODAL_HUMANIZER_KEY;
  if (!base || !key) throw new Error("Missing MODAL_HUMANIZER_URL / MODAL_HUMANIZER_KEY");
  const words = countWords(text);
  const hint = STYLES[style];
  const body = JSON.stringify({
    model: "humanizer",
    messages: [
      { role: "system", content: hint ? `${SYSTEM_PROMPT} ${hint}` : SYSTEM_PROMPT },
      { role: "user", content: text },
    ],
    n: CANDIDATES, // several versions at once; the best one is picked below
    temperature: 0.8,
    top_p: 0.9,
    max_tokens: Math.min(1200, Math.ceil(words * 1.8) + 40),
  });

  // The GPU may be waking up (cold start), so retry a few times before giving up.
  let lastErr = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`${base}/v1/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
        body,
        signal: AbortSignal.timeout(180_000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
          usage?: { prompt_tokens: number; completion_tokens: number };
        };
        const candidates = (data.choices ?? [])
          .map((c) => (c.message?.content ?? "").trim())
          .filter(Boolean)
          // each piece is one paragraph: keep the model from splitting it into one-line paragraphs
          .map((c) => capLength(text, dropInventedHeadings(text, c).replace(/\s*\n+\s*/g, " ")));
        if (!candidates.length) throw new Error("Empty response from model");
        return {
          result: pickBest(text, candidates),
          inputTokens: data.usage?.prompt_tokens ?? 0,
          outputTokens: data.usage?.completion_tokens ?? 0,
        };
      }
      lastErr = `Model error ${res.status}: ${(await res.text()).slice(0, 200)}`;
      if (res.status < 500 && res.status !== 429) break; // not worth retrying
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
    }
    await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
  }
  throw new Error(lastErr || "Model unavailable");
}

// A short line with no ending punctuation ("Introduction", "Conclusion") is a heading:
// keep it as written instead of letting the model merge it into the paragraph.
function isHeading(line: string) {
  const t = line.trim();
  return t.length > 0 && countWords(t) <= 8 && !/[.!?؟:;,"'”’)]$/.test(t);
}

// The model must not add sentences. Cut anything well past the input's length,
// ending on a full sentence where possible.
function capLength(input: string, output: string) {
  const limit = Math.ceil(countWords(input) * 1.3) + 5;
  if (countWords(output) <= limit) return output;
  const sentences = output.match(/[^.!?؟]+[.!?؟]+["'”’)]?\s*/g) ?? [output];
  let kept = "";
  for (const sen of sentences) {
    if (countWords(kept + sen) > limit) break;
    kept += sen;
  }
  return (kept || output.split(/\s+/).slice(0, limit).join(" ")).trim();
}

async function humanizeText(text: string, style: string) {
  // Split into headings (kept) and body paragraphs (rewritten)
  const parts: { heading: boolean; text: string }[] = [];
  for (const block of text.split(/\n\s*\n/)) {
    let body: string[] = [];
    const flush = () => {
      if (body.length) parts.push({ heading: false, text: body.join(" ") });
      body = [];
    };
    for (const line of block.split("\n")) {
      if (!line.trim()) continue;
      if (isHeading(line)) {
        flush();
        parts.push({ heading: true, text: line.trim() });
      } else body.push(line.trim());
    }
    flush();
  }

  const jobs = parts.map(async (part) => {
    if (part.heading) return { text: part.text, inputTokens: 0, outputTokens: 0 };
    const pieces = chunkText(part.text, MODEL_CHUNK_WORDS);
    const outs = await Promise.all(pieces.map((p) => callModel(p, style)));
    return {
      text: outs.map((o) => o.result).join(" "),
      inputTokens: outs.reduce((n, o) => n + o.inputTokens, 0),
      outputTokens: outs.reduce((n, o) => n + o.outputTokens, 0),
    };
  });
  const done = await Promise.all(jobs);
  // Headings go on their own line directly above their paragraph
  let result = "";
  done.forEach((d, i) => {
    if (i > 0) result += parts[i - 1].heading ? "\n" : "\n\n";
    result += d.text;
  });
  return {
    result,
    engine: "own" as const,
    inputTokens: done.reduce((n, d) => n + d.inputTokens, 0),
    outputTokens: done.reduce((n, d) => n + d.outputTokens, 0),
  };
}

// ---------- Logged-in users ----------

export const reserve = internalMutation({
  args: { words: v.number() },
  handler: async (ctx, { words }) => {
    const userId = await getUserId(ctx);
    if (!userId) throw new ConvexError("Please log in to use the humanizer");
    const account = await ctx.db
      .query("accounts")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    if (!account || account.banned) throw new ConvexError("Account not available");
    await checkSiteLimits(ctx, words, account.plan !== "free");
    if (account.wordsLeft < words) {
      throw new ConvexError("Not enough words left. Enter a code or subscribe.");
    }
    await ctx.db.patch(account._id, { wordsLeft: account.wordsLeft - words });
    return { userId };
  },
});

export const refund = internalMutation({
  args: { userId: v.string(), words: v.number() },
  handler: async (ctx, { userId, words }) => {
    const account = await ctx.db
      .query("accounts")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    if (account) await ctx.db.patch(account._id, { wordsLeft: account.wordsLeft + words });
  },
});

export const humanize = action({
  args: { text: v.string(), style: v.string() },
  handler: async (ctx, args): Promise<{ result: string; wordsUsed: number }> => {
    const { text } = args;
    const style = resolveStyle(args.style);
    checkInput(text, style);
    const words = countWords(text);
    const reserved: { userId: string } = await ctx.runMutation(internal.humanize.reserve, { words });
    try {
      const ai = await humanizeText(text, style);
      await ctx.runMutation(internal.humanize.logUsage, {
        userId: reserved.userId,
        words,
        inputTokens: ai.inputTokens,
        outputTokens: ai.outputTokens,
        engine: ai.engine,
        source: "web",
      });
      return { result: ai.result, wordsUsed: words };
    } catch (e) {
      await ctx.runMutation(internal.humanize.refund, { userId: reserved.userId, words });
      console.error("humanize failed:", e instanceof Error ? e.message : e);
      throw new ConvexError("Something went wrong. Your words were not charged. Please try again.");
    }
  },
});

// ---------- Guests ----------

export const reserveGuest = internalMutation({
  args: { guestKey: v.string(), ipHash: v.string(), words: v.number() },
  handler: async (ctx, { guestKey, ipHash, words }) => {
    const settings = await checkSiteLimits(ctx, words, false);
    const guest = await ctx.db
      .query("guests")
      .withIndex("by_guestKey", (q) => q.eq("guestKey", guestKey))
      .unique();
    const sameIp = await ctx.db
      .query("guests")
      .withIndex("by_ipHash", (q) => q.eq("ipHash", ipHash))
      .collect();
    const usedByIp = sameIp.reduce((s, g) => s + g.wordsUsed, 0);
    const remaining = Math.min(
      settings.guestWords - (guest?.wordsUsed ?? 0),
      settings.guestWords - usedByIp
    );
    if (words > remaining) {
      throw new ConvexError(
        remaining > 0
          ? `Only ${remaining} free words left. Log in to get 150 free words.`
          : "Free words used up. Log in to get 150 free words."
      );
    }
    if (guest) {
      await ctx.db.patch(guest._id, { wordsUsed: guest.wordsUsed + words });
    } else {
      await ctx.db.insert("guests", { guestKey, ipHash, wordsUsed: words, createdAt: Date.now() });
    }
    return { remaining: remaining - words };
  },
});

export const refundGuest = internalMutation({
  args: { guestKey: v.string(), words: v.number() },
  handler: async (ctx, { guestKey, words }) => {
    const guest = await ctx.db
      .query("guests")
      .withIndex("by_guestKey", (q) => q.eq("guestKey", guestKey))
      .unique();
    if (guest) await ctx.db.patch(guest._id, { wordsUsed: Math.max(0, guest.wordsUsed - words) });
  },
});

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const guestHumanize = action({
  args: {
    secret: v.string(),
    guestKey: v.string(),
    ipHash: v.string(),
    text: v.string(),
    style: v.string(),
  },
  handler: async (
    ctx,
    { secret, guestKey, ipHash, text, style: rawStyle }
  ): Promise<{ result: string; remaining: number }> => {
    const style = resolveStyle(rawStyle);
    const expected = process.env.GUEST_SERVER_SECRET ?? "";
    if (!expected || !safeEqual(secret, expected)) throw new ConvexError("Not allowed");
    if (!/^[a-f0-9]{64}$/.test(guestKey) || !/^[a-f0-9]{64}$/.test(ipHash)) {
      throw new ConvexError("Not allowed");
    }
    checkInput(text, style);
    const words = countWords(text);
    const reserved: { remaining: number } = await ctx.runMutation(internal.humanize.reserveGuest, {
      guestKey,
      ipHash,
      words,
    });
    try {
      const ai = await humanizeText(text, style);
      await ctx.runMutation(internal.humanize.logUsage, {
        guestKey,
        words,
        inputTokens: ai.inputTokens,
        outputTokens: ai.outputTokens,
        engine: ai.engine,
        source: "web",
      });
      return { result: ai.result, remaining: reserved.remaining };
    } catch (e) {
      await ctx.runMutation(internal.humanize.refundGuest, { guestKey, words });
      console.error("guest humanize failed:", e instanceof Error ? e.message : e);
      throw new ConvexError("Something went wrong. Your words were not charged. Please try again.");
    }
  },
});

// ---------- Logging (counts only, never the text) ----------

export const logUsage = internalMutation({
  args: {
    userId: v.optional(v.string()),
    guestKey: v.optional(v.string()),
    words: v.number(),
    inputTokens: v.number(),
    outputTokens: v.number(),
    engine: v.optional(v.string()),
    source: v.optional(v.string()),
  },
  handler: async (ctx, a) => {
    await ctx.db.insert("usageLog", {
      userId: a.userId,
      guestKey: a.guestKey,
      tool: "humanize",
      words: a.words,
      inputTokens: a.inputTokens,
      outputTokens: a.outputTokens,
      engine: a.engine,
      source: a.source,
      createdAt: Date.now(),
    });
  },
});

// ---------- Public API (businesses, with API keys) ----------

const API_RATE_PER_MINUTE = 60;

type ApiFail = { ok: false; status: number; error: string };

export const reserveForApiKey = internalMutation({
  args: { keyHash: v.string(), words: v.number() },
  handler: async (ctx, { keyHash, words }): Promise<{ ok: true; userId: string } | ApiFail> => {
    const key = await ctx.db
      .query("apiKeys")
      .withIndex("by_keyHash", (q) => q.eq("keyHash", keyHash))
      .unique();
    if (!key || key.revoked) return { ok: false, status: 401, error: "Invalid API key" };

    const account = await ctx.db
      .query("accounts")
      .withIndex("by_userId", (q) => q.eq("userId", key.userId))
      .unique();
    if (!account || account.banned) return { ok: false, status: 403, error: "Account not available" };

    // rate limit: fixed 1-minute window per key
    const now = Date.now();
    const inWindow = key.windowStart !== undefined && now - key.windowStart < 60_000;
    const count = inWindow ? (key.windowCount ?? 0) : 0;
    if (count >= API_RATE_PER_MINUTE) {
      return { ok: false, status: 429, error: `Rate limit: max ${API_RATE_PER_MINUTE} requests per minute` };
    }

    try {
      await checkSiteLimits(ctx, words, account.plan !== "free");
    } catch (e) {
      const msg = e instanceof ConvexError ? String(e.data) : "Service unavailable";
      const status = msg.includes("paused") || msg.includes("busy") ? 503 : 400;
      return { ok: false, status, error: msg };
    }
    if (account.wordsLeft < words) {
      return { ok: false, status: 402, error: "Not enough words left. Top up or upgrade your plan." };
    }

    await ctx.db.patch(account._id, { wordsLeft: account.wordsLeft - words });
    await ctx.db.patch(key._id, {
      lastUsedAt: now,
      windowStart: inWindow ? key.windowStart : now,
      windowCount: count + 1,
    });
    return { ok: true, userId: key.userId };
  },
});

export const apiHumanize = internalAction({
  args: { keyHash: v.string(), text: v.string(), style: v.string() },
  handler: async (
    ctx,
    { keyHash, text, style: rawStyle }
  ): Promise<{ ok: true; result: string; wordsUsed: number; wordsLeft: number } | ApiFail> => {
    const style = resolveStyle(rawStyle);
    if (!(style in STYLES)) return { ok: false, status: 400, error: `Unknown mode. Use one of: ${Object.keys(STYLES).join(", ")}` };
    if (text.length > 40000) return { ok: false, status: 400, error: "Text is too long" };
    const words = countWords(text);
    if (words < 1) return { ok: false, status: 400, error: "text is empty" };

    const reserved = await ctx.runMutation(internal.humanize.reserveForApiKey, { keyHash, words });
    if (!reserved.ok) return reserved;

    try {
      const ai = await humanizeText(text, style);
      await ctx.runMutation(internal.humanize.logUsage, {
        userId: reserved.userId,
        words,
        inputTokens: ai.inputTokens,
        outputTokens: ai.outputTokens,
        engine: ai.engine,
        source: "api",
      });
      const left = await ctx.runQuery(internal.humanize.wordsLeftFor, { userId: reserved.userId });
      return { ok: true, result: ai.result, wordsUsed: words, wordsLeft: left };
    } catch (e) {
      await ctx.runMutation(internal.humanize.refund, { userId: reserved.userId, words });
      console.error("api humanize failed:", e instanceof Error ? e.message : e);
      return { ok: false, status: 500, error: "Something went wrong. Your words were not charged. Please retry." };
    }
  },
});

export const wordsLeftFor = internalQuery({
  args: { userId: v.string() },
  handler: async (ctx, { userId }): Promise<number> => {
    const account = await ctx.db
      .query("accounts")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    return account?.wordsLeft ?? 0;
  },
});

export const apiAccount = internalQuery({
  args: { keyHash: v.string() },
  handler: async (ctx, { keyHash }) => {
    const key = await ctx.db
      .query("apiKeys")
      .withIndex("by_keyHash", (q) => q.eq("keyHash", keyHash))
      .unique();
    if (!key || key.revoked) return null;
    const account = await ctx.db
      .query("accounts")
      .withIndex("by_userId", (q) => q.eq("userId", key.userId))
      .unique();
    if (!account || account.banned) return null;
    return { wordsLeft: account.wordsLeft, plan: account.plan };
  },
});
