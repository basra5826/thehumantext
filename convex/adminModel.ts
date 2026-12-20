import { ConvexError } from "convex/values";
import { action } from "./_generated/server";
import { api, internal } from "./_generated/api";
import { callModel } from "./humanize";

const SAMPLE =
  "Moreover, it is important to note that regular exercise plays a pivotal role in maintaining overall well-being and enhancing productivity.";

// Admin-only: send one short sentence to the live model and time the answer.
export const testModel = action({
  args: {},
  handler: async (ctx): Promise<{ ok: boolean; ms: number; input: string; output: string; error?: string }> => {
    const email = await ctx.runQuery(api.admin.adminEmail, {});
    if (!email) throw new ConvexError("Not allowed");
    const start = Date.now();
    try {
      const { result } = await callModel(SAMPLE, "standard");
      const ms = Date.now() - start;
      await ctx.runMutation(internal.admin.logModelCheck, { adminEmail: email, detail: `OK in ${(ms / 1000).toFixed(1)} s` });
      return { ok: true, ms, input: SAMPLE, output: result };
    } catch (e) {
      const ms = Date.now() - start;
      const error = e instanceof Error ? e.message.slice(0, 200) : "Unknown error";
      await ctx.runMutation(internal.admin.logModelCheck, { adminEmail: email, detail: `Failed: ${error}` });
      return { ok: false, ms, input: SAMPLE, output: "", error };
    }
  },
});
