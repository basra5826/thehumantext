import { ConvexError, v } from "convex/values";
import { mutation, query, internalMutation } from "./_generated/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import { authComponent } from "./auth";

// Returns the logged-in user's ID, or null if not logged in
async function getUserId(ctx: QueryCtx | MutationCtx): Promise<string | null> {
  try {
    const user = await authComponent.getAuthUser(ctx);
    return user ? String(user._id) : null;
  } catch {
    return null;
  }
}

// Create the account on first login (runs on the server only)
export const ensureAccount = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getUserId(ctx);
    if (!userId) throw new ConvexError("Not logged in");

    const existing = await ctx.db
      .query("accounts")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    if (existing) return;

    const settings = await ctx.db.query("settings").first();
    const startWords = settings
      ? settings.guestWords + settings.signupBonusWords
      : 150;

    await ctx.db.insert("accounts", {
      userId,
      wordsLeft: startWords,
      plan: "free",
      role: "user",
      banned: false,
      createdAt: Date.now(),
    });
  },
});

// The logged-in user's balance (only their own, never anyone else's)
export const myAccount = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getUserId(ctx);
    if (!userId) return null;
    const account = await ctx.db
      .query("accounts")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    if (!account) return null;
    return { wordsLeft: account.wordsLeft, plan: account.plan };
  },
});

// Redeem a promo code. Convex runs this as one locked step,
// so a code can't be used twice, even with fast double-clicks.
export const redeemCode = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const userId = await getUserId(ctx);
    if (!userId) throw new ConvexError("Please log in to use a code");

    const clean = code.trim().toUpperCase();
    if (clean.length < 3 || clean.length > 32 || !/^[A-Z0-9_-]+$/.test(clean)) {
      throw new ConvexError("Invalid or expired code");
    }

    const account = await ctx.db
      .query("accounts")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    if (!account || account.banned) throw new ConvexError("Account not available");

    const promo = await ctx.db
      .query("codes")
      .withIndex("by_code", (q) => q.eq("code", clean))
      .unique();

    // Same message for every failure, so nobody can guess which codes exist
    if (
      !promo ||
      !promo.active ||
      promo.expiresAt < Date.now() ||
      promo.uses >= promo.maxUses
    ) {
      throw new ConvexError("Invalid or expired code");
    }

    const already = await ctx.db
      .query("codeRedemptions")
      .withIndex("by_code_and_user", (q) =>
        q.eq("codeId", promo._id).eq("userId", userId)
      )
      .unique();
    if (already) throw new ConvexError("You already used this code");

    await ctx.db.insert("codeRedemptions", {
      codeId: promo._id,
      userId,
      redeemedAt: Date.now(),
    });
    await ctx.db.patch(promo._id, { uses: promo.uses + 1 });
    await ctx.db.patch(account._id, {
      wordsLeft: account.wordsLeft + promo.bonusWords,
    });

    return { added: promo.bonusWords };
  },
});

// Admin-only for now: create a code from the terminal.
// (Later the admin panel will do this.)
export const createCode = internalMutation({
  args: {
    code: v.string(),
    bonusWords: v.number(),
    days: v.number(),
    maxUses: v.number(),
  },
  handler: async (ctx, { code, bonusWords, days, maxUses }) => {
    const clean = code.trim().toUpperCase();
    const exists = await ctx.db
      .query("codes")
      .withIndex("by_code", (q) => q.eq("code", clean))
      .unique();
    if (exists) return "Code already exists";
    await ctx.db.insert("codes", {
      code: clean,
      bonusWords,
      expiresAt: Date.now() + days * 24 * 60 * 60 * 1000,
      maxUses,
      uses: 0,
      active: true,
      createdAt: Date.now(),
    });
    return `Created ${clean}`;
  },
});
