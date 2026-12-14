import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import { authComponent } from "./auth";

export const TRIAL_WORDS = 3000;
export const PRO_WORDS = 20000;

export const myBillingInfo = internalQuery({
  args: {},
  handler: async (ctx) => {
    let user;
    try {
      user = await authComponent.getAuthUser(ctx);
    } catch {
      return null;
    }
    if (!user) return null;
    const acc = await ctx.db
      .query("accounts")
      .withIndex("by_userId", (q) => q.eq("userId", String(user._id)))
      .unique();
    if (!acc) return null;
    return {
      accountId: acc._id,
      userId: acc.userId,
      email: acc.email ?? user.email ?? null,
      stripeCustomerId: acc.stripeCustomerId ?? null,
      subscriptionId: acc.subscriptionId ?? null,
      plan: acc.plan,
      banned: acc.banned,
      hadTrial: acc.hadTrial ?? false,
    };
  },
});

export const setCustomerId = internalMutation({
  args: { accountId: v.id("accounts"), customerId: v.string() },
  handler: async (ctx, { accountId, customerId }) => {
    await ctx.db.patch(accountId, { stripeCustomerId: customerId });
  },
});

export const isProcessed = internalQuery({
  args: { eventId: v.string() },
  handler: async (ctx, { eventId }) => {
    const e = await ctx.db
      .query("stripeEvents")
      .withIndex("by_eventId", (q) => q.eq("eventId", eventId))
      .unique();
    return e !== null;
  },
});

export const markProcessed = internalMutation({
  args: { eventId: v.string() },
  handler: async (ctx, { eventId }) => {
    await ctx.db.insert("stripeEvents", { eventId, createdAt: Date.now() });
  },
});

// After checkout: start the trial (or Pro if they already had a trial)
export const activateFromCheckout = internalMutation({
  args: {
    userId: v.string(),
    customerId: v.string(),
    subscriptionId: v.string(),
    trial: v.boolean(),
  },
  handler: async (ctx, a) => {
    const acc = await ctx.db
      .query("accounts")
      .withIndex("by_userId", (q) => q.eq("userId", a.userId))
      .unique();
    if (!acc) return;
    await ctx.db.patch(acc._id, {
      plan: a.trial ? "trial" : "pro",
      stripeCustomerId: a.customerId,
      subscriptionId: a.subscriptionId,
      subscriptionStatus: a.trial ? "trialing" : "active",
      hadTrial: true,
      wordsLeft: a.trial
        ? acc.wordsLeft + TRIAL_WORDS
        : Math.max(acc.wordsLeft, PRO_WORDS),
    });
  },
});

// Every monthly payment: become Pro and refill to 20,000 words
export const renewPro = internalMutation({
  args: { customerId: v.string() },
  handler: async (ctx, { customerId }) => {
    const acc = await ctx.db
      .query("accounts")
      .withIndex("by_stripeCustomerId", (q) => q.eq("stripeCustomerId", customerId))
      .unique();
    if (!acc) return;
    await ctx.db.patch(acc._id, {
      plan: "pro",
      subscriptionStatus: "active",
      wordsLeft: Math.max(acc.wordsLeft, PRO_WORDS),
    });
  },
});

// Canceled or failed payment: back to free
export const setSubscriptionStatus = internalMutation({
  args: { customerId: v.string(), status: v.string() },
  handler: async (ctx, { customerId, status }) => {
    const acc = await ctx.db
      .query("accounts")
      .withIndex("by_stripeCustomerId", (q) => q.eq("stripeCustomerId", customerId))
      .unique();
    if (!acc) return;
    const ended = ["canceled", "unpaid", "incomplete_expired"].includes(status);
    await ctx.db.patch(acc._id, {
      subscriptionStatus: status,
      ...(ended ? { plan: "free" as const } : {}),
    });
  },
});
