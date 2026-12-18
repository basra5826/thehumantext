import { ConvexError, v } from "convex/values";
import { action, internalMutation, mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { authComponent } from "./auth";

const MAX_ACTIVE_KEYS = 5;

async function getUserId(ctx: QueryCtx | MutationCtx): Promise<string | null> {
  try {
    const user = await authComponent.getAuthUser(ctx);
    return user ? String(user._id) : null;
  } catch {
    return null;
  }
}

export async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function newKey(): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let s = "";
  while (s.length < 40) {
    const bytes = new Uint8Array(64);
    crypto.getRandomValues(bytes);
    for (const b of bytes) {
      if (b < 248 && s.length < 40) s += alphabet[b % 62]; // 248 = 4*62: no bias
    }
  }
  return `tht_${s}`;
}

// Create a key. The full key is returned ONCE; only its hash is stored.
export const create = action({
  args: { name: v.string() },
  handler: async (ctx, { name }): Promise<{ key: string; prefix: string }> => {
    const clean = name.trim().slice(0, 40) || "My key";
    const key = newKey();
    const keyHash = await sha256Hex(key);
    const prefix = key.slice(0, 12);
    await ctx.runMutation(internal.apiKeys.insert, { name: clean, prefix, keyHash });
    return { key, prefix };
  },
});

export const insert = internalMutation({
  args: { name: v.string(), prefix: v.string(), keyHash: v.string() },
  handler: async (ctx, { name, prefix, keyHash }) => {
    const userId = await getUserId(ctx);
    if (!userId) throw new ConvexError("Please log in");
    const account = await ctx.db
      .query("accounts")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    if (!account || account.banned) throw new ConvexError("Account not available");
    const active = (
      await ctx.db
        .query("apiKeys")
        .withIndex("by_userId", (q) => q.eq("userId", userId))
        .collect()
    ).filter((k) => !k.revoked);
    if (active.length >= MAX_ACTIVE_KEYS) {
      throw new ConvexError(`You can have up to ${MAX_ACTIVE_KEYS} active keys. Revoke one first.`);
    }
    await ctx.db.insert("apiKeys", {
      userId,
      name,
      prefix,
      keyHash,
      createdAt: Date.now(),
      revoked: false,
    });
  },
});

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getUserId(ctx);
    if (!userId) return [];
    const keys = await ctx.db
      .query("apiKeys")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();
    return keys
      .filter((k) => !k.revoked)
      .map((k) => ({
        _id: k._id,
        name: k.name,
        prefix: k.prefix,
        createdAt: k.createdAt,
        lastUsedAt: k.lastUsedAt ?? null,
      }));
  },
});

export const revoke = mutation({
  args: { id: v.id("apiKeys") },
  handler: async (ctx, { id }) => {
    const userId = await getUserId(ctx);
    if (!userId) throw new ConvexError("Please log in");
    const key = await ctx.db.get(id);
    if (!key || key.userId !== userId) throw new ConvexError("Key not found");
    await ctx.db.patch(id, { revoked: true });
  },
});
