import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { authComponent } from "./auth";

// Old Claude Haiku prices. Only rows made before the switch to our own model
// (engine missing or "claude") cost per token; our own model is paid as GPU time on Modal.
const IN_PER_M = 0.1;
const OUT_PER_M = 0.5;
const cents = (rows: Doc<"usageLog">[]) =>
  rows
    .filter((r) => r.engine !== "own")
    .reduce((s, r) => s + ((r.inputTokens * IN_PER_M + r.outputTokens * OUT_PER_M) / 1e6) * 100, 0);

// Who is admin is decided only here on the server, from the ADMIN_EMAILS deployment
// variable (comma separated). Set it with: npx convex env set ADMIN_EMAILS you@gmail.com
// The browser can't change it, and the email must be verified by Google.
export function isAdminEmail(email: string | null | undefined, verified: boolean) {
  if (!email || !verified) return false;
  const list = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.trim().toLowerCase());
}

async function getAdmin(ctx: QueryCtx | MutationCtx) {
  try {
    const user = await authComponent.getAuthUser(ctx);
    if (!user || !isAdminEmail(user.email, user.emailVerified)) return null;
    const acc = await ctx.db
      .query("accounts")
      .withIndex("by_userId", (q) => q.eq("userId", String(user._id)))
      .unique();
    if (!acc || acc.banned) return null;
    return { ...acc, email: user.email };
  } catch {
    return null;
  }
}

async function requireAdmin(ctx: QueryCtx | MutationCtx) {
  const admin = await getAdmin(ctx);
  if (!admin) throw new ConvexError("Not allowed");
  return admin;
}

// Every admin change is written down, so you can see who did what and when.
async function logAction(ctx: MutationCtx, adminEmail: string, action: string, detail: string) {
  await ctx.db.insert("adminLog", { adminEmail, action, detail: detail.slice(0, 200), createdAt: Date.now() });
}

function int(n: number, min: number, max: number, name: string) {
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new ConvexError(`${name} must be a whole number from ${min} to ${max}`);
  }
}

export const amIAdmin = query({
  args: {},
  handler: async (ctx) => (await getAdmin(ctx)) !== null,
});

export const recentActions = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("adminLog").withIndex("by_createdAt").order("desc").take(30);
  },
});

// ---------- Dashboard ----------
export const stats = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const day = new Date();
    day.setUTCHours(0, 0, 0, 0);
    const month = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1));

    const accounts = await ctx.db.query("accounts").collect();
    const monthRows = await ctx.db
      .query("usageLog")
      .withIndex("by_createdAt", (q) => q.gte("createdAt", month.getTime()))
      .collect();
    const todayRows = monthRows.filter((r) => r.createdAt >= day.getTime());

    return {
      totalUsers: accounts.length,
      newToday: accounts.filter((a) => a.createdAt >= day.getTime()).length,
      paidUsers: accounts.filter((a) => a.plan !== "free").length,
      requestsToday: todayRows.length,
      guestRequestsToday: todayRows.filter((r) => r.guestKey).length,
      wordsToday: todayRows.reduce((s, r) => s + r.words, 0),
      wordsMonth: monthRows.reduce((s, r) => s + r.words, 0),
      costTodayCents: Math.round(cents(todayRows) * 100) / 100,
      costMonthCents: Math.round(cents(monthRows) * 100) / 100,
    };
  },
});

// ---------- Codes ----------
export const listCodes = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const codes = await ctx.db.query("codes").order("desc").take(200);
    const now = Date.now();
    return codes.map((c) => ({
      expired: c.expiresAt < now,
      _id: c._id,
      code: c.code,
      bonusWords: c.bonusWords,
      uses: c.uses,
      maxUses: c.maxUses,
      expiresAt: c.expiresAt,
      active: c.active,
      note: c.note ?? "",
    }));
  },
});

export const createCode = mutation({
  args: {
    code: v.string(),
    bonusWords: v.number(),
    days: v.number(),
    maxUses: v.number(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, a) => {
    const admin = await requireAdmin(ctx);
    const clean = a.code.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,32}$/.test(clean)) {
      throw new ConvexError("Code: 3–32 characters, letters, numbers, - or _ only");
    }
    int(a.bonusWords, 1, 100000, "Bonus words");
    int(a.days, 1, 365, "Days");
    int(a.maxUses, 1, 1000000, "Max uses");
    const exists = await ctx.db
      .query("codes")
      .withIndex("by_code", (q) => q.eq("code", clean))
      .unique();
    if (exists) throw new ConvexError("That code already exists");
    await ctx.db.insert("codes", {
      code: clean,
      bonusWords: a.bonusWords,
      expiresAt: Date.now() + a.days * 86400000,
      maxUses: a.maxUses,
      uses: 0,
      active: true,
      note: a.note?.slice(0, 100),
      createdAt: Date.now(),
    });
    await logAction(ctx, admin.email, "Created code", `${clean}: ${a.bonusWords} words, ${a.maxUses} uses, ${a.days} days`);
  },
});

export const setCodeActive = mutation({
  args: { codeId: v.id("codes"), active: v.boolean() },
  handler: async (ctx, { codeId, active }) => {
    const admin = await requireAdmin(ctx);
    const code = await ctx.db.get(codeId);
    if (!code) throw new ConvexError("Code not found");
    await ctx.db.patch(codeId, { active });
    await logAction(ctx, admin.email, active ? "Turned code on" : "Turned code off", code.code);
  },
});

export const deleteCode = mutation({
  args: { codeId: v.id("codes") },
  handler: async (ctx, { codeId }) => {
    const admin = await requireAdmin(ctx);
    const code = await ctx.db.get(codeId);
    if (!code) throw new ConvexError("Code not found");
    await ctx.db.delete(codeId);
    await logAction(ctx, admin.email, "Deleted code", code.code);
  },
});

// ---------- Users ----------
export const listUsers = query({
  args: { search: v.string() },
  handler: async (ctx, { search }) => {
    await requireAdmin(ctx);
    const s = search.trim().toLowerCase();
    const all = await ctx.db.query("accounts").order("desc").take(1000);
    return all
      .filter((a) => !s || (a.email ?? "").toLowerCase().includes(s))
      .slice(0, 50)
      .map((a) => ({
        _id: a._id,
        email: a.email ?? "(no email)",
        wordsLeft: a.wordsLeft,
        plan: a.plan,
        isAdmin: isAdminEmail(a.email, true),
        banned: a.banned,
        createdAt: a.createdAt,
      }));
  },
});

export const addWords = mutation({
  args: { accountId: v.id("accounts"), amount: v.number() },
  handler: async (ctx, { accountId, amount }) => {
    const admin = await requireAdmin(ctx);
    int(amount, -100000, 100000, "Amount");
    if (amount === 0) throw new ConvexError("Amount can't be 0");
    const acc = await ctx.db.get(accountId);
    if (!acc) throw new ConvexError("User not found");
    const wordsLeft = Math.max(0, acc.wordsLeft + amount);
    await ctx.db.patch(accountId, { wordsLeft });
    await logAction(ctx, admin.email, amount > 0 ? "Added words" : "Removed words", `${Math.abs(amount)} for ${acc.email ?? accountId} (now ${wordsLeft})`);
  },
});

export const setBanned = mutation({
  args: { accountId: v.id("accounts"), banned: v.boolean() },
  handler: async (ctx, { accountId, banned }) => {
    const admin = await requireAdmin(ctx);
    if (admin._id === accountId) throw new ConvexError("You can't ban yourself");
    const acc = await ctx.db.get(accountId);
    if (!acc) throw new ConvexError("User not found");
    if (banned && isAdminEmail(acc.email, true)) throw new ConvexError("You can't ban an admin");
    await ctx.db.patch(accountId, { banned });
    await logAction(ctx, admin.email, banned ? "Banned user" : "Unbanned user", acc.email ?? accountId);
  },
});

// ---------- Settings ----------
export const getSettings = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("settings").first();
  },
});

export const updateSettings = mutation({
  args: {
    guestWords: v.number(),
    signupBonusWords: v.number(),
    maxWordsPerRequest: v.number(),
    humanizeEnabled: v.boolean(),
    detectEnabled: v.boolean(),
    citeEnabled: v.boolean(),
    dailySpendCapCents: v.number(),
  },
  handler: async (ctx, s) => {
    const admin = await requireAdmin(ctx);
    int(s.guestWords, 0, 5000, "Guest words");
    int(s.signupBonusWords, 0, 50000, "Signup bonus");
    int(s.maxWordsPerRequest, 50, 5000, "Max words per request");
    int(s.dailySpendCapCents, 0, 10000, "Daily cap (cents)");
    const current = await ctx.db.query("settings").first();
    if (!current) throw new ConvexError("Settings missing");
    const changed = (Object.keys(s) as (keyof typeof s)[])
      .filter((k) => current[k] !== s[k])
      .map((k) => `${k}: ${current[k]} → ${s[k]}`);
    if (changed.length === 0) return;
    await ctx.db.patch(current._id, s);
    await logAction(ctx, admin.email, "Changed settings", changed.join(", "));
  },
});
