import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import { authComponent } from "./auth";
import { isAdminEmail } from "./admin";

async function getAuthUser(ctx: QueryCtx | MutationCtx) {
  try {
    return await authComponent.getAuthUser(ctx);
  } catch {
    return null;
  }
}

export const ensureAccount = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await getAuthUser(ctx);
    if (!user) throw new ConvexError("Not logged in");
    const userId = String(user._id);

    const existing = await ctx.db
      .query("accounts")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    // Shown in the admin list only; access itself is checked in admin.ts on every call.
    const role = isAdminEmail(user.email, user.emailVerified) ? "admin" : "user";
    if (existing) {
      const patch: { email?: string; role?: "admin" | "user" } = {};
      if (!existing.email && user.email) patch.email = user.email;
      if (existing.role !== role) patch.role = role;
      if (Object.keys(patch).length) await ctx.db.patch(existing._id, patch);
      return;
    }

    const settings = await ctx.db.query("settings").first();
    const startWords = settings ? settings.guestWords + settings.signupBonusWords : 150;

    await ctx.db.insert("accounts", {
      userId,
      email: user.email ?? undefined,
      wordsLeft: startWords,
      plan: "free",
      role,
      banned: false,
      createdAt: Date.now(),
    });
  },
});

export const myAccount = query({
  args: {},
  handler: async (ctx) => {
    const user = await getAuthUser(ctx);
    if (!user) return null;
    const account = await ctx.db
      .query("accounts")
      .withIndex("by_userId", (q) => q.eq("userId", String(user._id)))
      .unique();
    if (!account) return null;
    return { wordsLeft: account.wordsLeft, plan: account.plan, isAdmin: isAdminEmail(user.email, user.emailVerified) };
  },
});

export const redeemCode = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const user = await getAuthUser(ctx);
    if (!user) throw new ConvexError("Please log in to use a code");
    const userId = String(user._id);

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
    if (!promo || !promo.active || promo.expiresAt < Date.now() || promo.uses >= promo.maxUses) {
      throw new ConvexError("Invalid or expired code");
    }

    const already = await ctx.db
      .query("codeRedemptions")
      .withIndex("by_code_and_user", (q) => q.eq("codeId", promo._id).eq("userId", userId))
      .unique();
    if (already) throw new ConvexError("You already used this code");

    await ctx.db.insert("codeRedemptions", { codeId: promo._id, userId, redeemedAt: Date.now() });
    await ctx.db.patch(promo._id, { uses: promo.uses + 1 });
    await ctx.db.patch(account._id, { wordsLeft: account.wordsLeft + promo.bonusWords });
    return { added: promo.bonusWords };
  },
});
