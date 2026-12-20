import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  accounts: defineTable({
    userId: v.string(),
    email: v.optional(v.string()),
    wordsLeft: v.number(),
    plan: v.union(v.literal("free"), v.literal("trial"), v.literal("pro")),
    role: v.union(v.literal("user"), v.literal("admin")),
    banned: v.boolean(),
    createdAt: v.number(),
    stripeCustomerId: v.optional(v.string()),
    subscriptionId: v.optional(v.string()),
    subscriptionStatus: v.optional(v.string()),
    hadTrial: v.optional(v.boolean()),
  })
    .index("by_userId", ["userId"])
    .index("by_stripeCustomerId", ["stripeCustomerId"]),

  adminLog: defineTable({
    adminEmail: v.string(),
    action: v.string(),
    detail: v.string(),
    createdAt: v.number(),
  }).index("by_createdAt", ["createdAt"]),

  guests: defineTable({
    guestKey: v.string(),
    ipHash: v.string(),
    wordsUsed: v.number(),
    createdAt: v.number(),
  })
    .index("by_guestKey", ["guestKey"])
    .index("by_ipHash", ["ipHash"]),

  codes: defineTable({
    code: v.string(),
    bonusWords: v.number(),
    expiresAt: v.number(),
    maxUses: v.number(),
    uses: v.number(),
    active: v.boolean(),
    note: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_code", ["code"]),

  codeRedemptions: defineTable({
    codeId: v.id("codes"),
    userId: v.string(),
    redeemedAt: v.number(),
  })
    .index("by_code_and_user", ["codeId", "userId"])
    .index("by_userId", ["userId"]),

  usageLog: defineTable({
    userId: v.optional(v.string()),
    guestKey: v.optional(v.string()),
    tool: v.union(v.literal("humanize"), v.literal("detect"), v.literal("cite")),
    words: v.number(),
    inputTokens: v.number(),
    outputTokens: v.number(),
    createdAt: v.number(),
    // "claude" (paid per token) or "own" (our model on Modal). Missing = claude (older rows).
    engine: v.optional(v.string()),
    // "web" or "api"
    source: v.optional(v.string()),
  })
    .index("by_userId", ["userId"])
    .index("by_createdAt", ["createdAt"]),

  // API keys for businesses. Only a SHA-256 hash of the key is stored, never the key itself.
  apiKeys: defineTable({
    userId: v.string(),
    name: v.string(),
    prefix: v.string(), // first characters, shown in the dashboard ("tht_ab12cd…")
    keyHash: v.string(),
    createdAt: v.number(),
    lastUsedAt: v.optional(v.number()),
    revoked: v.boolean(),
    // simple per-key rate limit (fixed 1-minute window)
    windowStart: v.optional(v.number()),
    windowCount: v.optional(v.number()),
  })
    .index("by_keyHash", ["keyHash"])
    .index("by_userId", ["userId"]),

  settings: defineTable({
    guestWords: v.number(),
    signupBonusWords: v.number(),
    maxWordsPerRequest: v.number(),
    humanizeEnabled: v.boolean(),
    detectEnabled: v.boolean(),
    citeEnabled: v.boolean(),
    dailySpendCapCents: v.number(),
  }),

  // Stripe events already handled (so a payment is never counted twice)
  stripeEvents: defineTable({
    eventId: v.string(),
    createdAt: v.number(),
  }).index("by_eventId", ["eventId"]),
});
