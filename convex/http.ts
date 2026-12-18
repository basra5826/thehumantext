import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { authComponent, createAuth } from "./auth";
import { sha256Hex } from "./apiKeys";

const http = httpRouter();
authComponent.registerRoutes(http, createAuth);

http.route({
  path: "/stripe",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const signature = req.headers.get("stripe-signature");
    if (!signature) return new Response("Missing signature", { status: 400 });
    const ok = await ctx.runAction(internal.stripe.fulfill, {
      signature,
      payload: await req.text(),
    });
    return new Response(null, { status: ok ? 200 : 400 });
  }),
});

// ---------- Public API for businesses ----------
// Base URL: https://<your-deployment>.convex.site/v1  (the website also proxies it at /v1)

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function keyHashFrom(req: Request): Promise<string | null> {
  const auth = req.headers.get("authorization") ?? "";
  const m = auth.match(/^Bearer\s+(tht_[A-Za-z0-9]{40})$/);
  return m ? await sha256Hex(m[1]) : null;
}

http.route({
  path: "/v1/humanize",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const keyHash = await keyHashFrom(req);
    if (!keyHash) {
      return json({ error: "Missing or malformed API key. Send: Authorization: Bearer tht_..." }, 401);
    }
    let body: { text?: unknown; style?: unknown; typo_level?: unknown };
    try {
      body = await req.json();
    } catch {
      return json({ error: "Body must be JSON" }, 400);
    }
    if (typeof body.text !== "string") return json({ error: "'text' (string) is required" }, 400);
    const style = typeof body.style === "string" ? body.style : "normal";
    const typoLevel = typeof body.typo_level === "number" ? body.typo_level : 0;

    const r = await ctx.runAction(internal.humanize.apiHumanize, {
      keyHash,
      text: body.text,
      style,
      typoLevel,
    });
    if (!r.ok) return json({ error: r.error }, r.status);
    return json({ text: r.result, words_used: r.wordsUsed, words_left: r.wordsLeft });
  }),
});

http.route({
  path: "/v1/account",
  method: "GET",
  handler: httpAction(async (ctx, req) => {
    const keyHash = await keyHashFrom(req);
    if (!keyHash) return json({ error: "Missing or malformed API key" }, 401);
    const acct = await ctx.runQuery(internal.humanize.apiAccount, { keyHash });
    if (!acct) return json({ error: "Invalid API key" }, 401);
    return json({ words_left: acct.wordsLeft, plan: acct.plan });
  }),
});

export default http;
