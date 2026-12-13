"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import { authClient } from "@/lib/auth-client";

export default function Home() {
  const user = useQuery(api.auth.getCurrentUser);
  const account = useQuery(api.accounts.myAccount);
  const ensureAccount = useMutation(api.accounts.ensureAccount);
  const redeemCode = useMutation(api.accounts.redeemCode);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (user) ensureAccount();
  }, [user, ensureAccount]);

  async function onRedeem() {
    setMessage("");
    try {
      const res = await redeemCode({ code });
      setMessage(`✅ Added ${res.added} words!`);
      setCode("");
    } catch (e) {
      setMessage(e instanceof ConvexError ? `❌ ${e.data}` : "❌ Something went wrong");
    }
  }

  return (
    <main style={{ padding: 40, fontFamily: "sans-serif" }}>
      <h1 style={{ fontSize: 28, marginBottom: 20 }}>The Human Text — test</h1>

      {user === undefined && <p>Loading…</p>}

      {user === null && (
        <button
          onClick={() => authClient.signIn.social({ provider: "google" })}
          style={{ padding: "12px 20px", background: "#111", color: "#fff", borderRadius: 8 }}
        >
          Continue with Google
        </button>
      )}

      {user && (
        <div>
          <p>✅ Logged in as: {user.email}</p>
          <p style={{ fontSize: 22, margin: "16px 0" }}>
            Words left: <b>{account ? account.wordsLeft : "…"}</b>
          </p>

          <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Enter code"
              style={{ padding: 8, border: "1px solid #999", borderRadius: 8 }}
            />
            <button
              onClick={onRedeem}
              style={{ padding: "8px 16px", background: "#111", color: "#fff", borderRadius: 8 }}
            >
              Redeem
            </button>
          </div>
          {message && <p>{message}</p>}

          <button
            onClick={() => authClient.signOut()}
            style={{ marginTop: 20, padding: "8px 16px", border: "1px solid #999", borderRadius: 8 }}
          >
            Sign out
          </button>
        </div>
      )}
    </main>
  );
}
