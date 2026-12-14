import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // One row per logged-in user: their word balance and status
  accounts: defineTable({
    userId: v.string(),
    email: v.optional(v.string()),
    wordsLeft: v.number(),
    plan: v.union(v.literal("free"), v.literal("trial"), v.literal("pro")),
    role: v.union(v.literal("user"), v.literal("admin")),
    banned: v.boolean(),
    createdAt: v.number(),
  }).index("by_userId", ["userId"]),

  // Visitors who are not logged in (tracked by cookie + IP, both hashed)
  guests: defineTable({
    guestKey: v.string(),
    ipHash: v.string(),
    wordsUsed: v.number(),
    createdAt: v.number(),
  })
    .index("by_guestKey", ["guestKey"])
    .index("by_ipHash", ["ipHash"]),

  // Promo codes you create in the admin panel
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

  // Who used which code (one use per account per code)
  codeRedemptions: defineTable({
    codeId: v.id("codes"),
    userId: v.string(),
    redeemedAt: v.number(),
  })
    .index("by_code_and_user", ["codeId", "userId"])
    .index("by_userId", ["userId"]),

  // Every tool use: word counts and AI tokens only, never the user's text
  usageLog: defineTable({
    userId: v.optional(v.string()),
    guestKey: v.optional(v.string()),
    tool: v.union(v.literal("humanize"), v.literal("detect"), v.literal("cite")),
    words: v.number(),
    inputTokens: v.number(),
    outputTokens: v.number(),
    createdAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_createdAt", ["createdAt"]),

  // Site settings you can change from the admin panel (one row)
  settings: defineTable({
    guestWords: v.number(),
    signupBonusWords: v.number(),
    maxWordsPerRequest: v.number(),
    humanizeEnabled: v.boolean(),
    detectEnabled: v.boolean(),
    citeEnabled: v.boolean(),
    dailySpendCapCents: v.number(),
  }),
});
