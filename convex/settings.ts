import { internalMutation, query } from "./_generated/server";

// Run once: npx convex run settings:seed
export const seed = internalMutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query("settings").first();
    if (existing) return "Settings already exist";
    await ctx.db.insert("settings", {
      guestWords: 60,
      signupBonusWords: 90,
      maxWordsPerRequest: 1000,
      humanizeEnabled: true,
      detectEnabled: false,
      citeEnabled: false,
      dailySpendCapCents: 300,
    });
    return "Settings created";
  },
});

// Public: the word limits shown on the home page and pricing box.
export const limits = query({
  args: {},
  handler: async (ctx) => {
    const s = await ctx.db.query("settings").first();
    return {
      guestWords: s?.guestWords ?? 60,
      signupBonusWords: s?.signupBonusWords ?? 90,
      maxWordsPerRequest: s?.maxWordsPerRequest ?? 1000,
    };
  },
});
