import { internalMutation } from "./_generated/server";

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
