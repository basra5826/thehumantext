"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { authClient } from "@/lib/auth-client";

export default function Home() {
  const user = useQuery(api.auth.getCurrentUser);

  return (
    <main style={{ padding: 40, fontFamily: "sans-serif" }}>
      <h1 style={{ fontSize: 28, marginBottom: 20 }}>The Human Text — login test</h1>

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
          <button
            onClick={() => authClient.signOut()}
            style={{ marginTop: 12, padding: "8px 16px", border: "1px solid #999", borderRadius: 8 }}
          >
            Sign out
          </button>
        </div>
      )}
    </main>
  );
}
