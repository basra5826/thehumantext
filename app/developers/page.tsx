"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { authClient } from "@/lib/auth-client";

const STYLES = [
  ["normal", "Natural, everyday English (uses our own trained model)"],
  ["formal", "Formal, professional"],
  ["student", "High-school / early-college student"],
  ["writer", "Professional writer"],
  ["oldstyle", "Classic, early-1900s style"],
  ["esl", "Fluent English-as-a-second-language writer"],
  ["arabic", "Modern Standard Arabic"],
];

const ERRORS = [
  ["400", "Bad request: missing text, unknown style, too many words for your plan"],
  ["401", "Missing, malformed or revoked API key"],
  ["402", "Not enough words left: top up or upgrade"],
  ["403", "Account not available"],
  ["429", "Rate limit: more than 60 requests per minute for this key"],
  ["500", "Our error. Your words were not charged; retry"],
  ["503", "Service paused or at capacity; retry later"],
];

function errMsg(e: unknown) {
  if (e instanceof ConvexError) return String(e.data);
  if (e instanceof Error && e.message) return e.message;
  return "Something went wrong";
}

function fmt(ts: number | null) {
  return ts ? new Date(ts).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "Never";
}

function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative">
      <pre className="overflow-x-auto rounded-lg bg-neutral-900 p-4 text-sm leading-relaxed text-neutral-100">
        <code>{code}</code>
      </pre>
      <button
        onClick={() => {
          navigator.clipboard.writeText(code);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="absolute right-2 top-2 rounded-md bg-neutral-700 px-2 py-1 text-xs text-white hover:bg-neutral-600"
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

export default function Developers() {
  const user = useQuery(api.auth.getCurrentUser);
  const account = useQuery(api.accounts.myAccount);
  const keys = useQuery(api.apiKeys.list);
  const ensureAccount = useMutation(api.accounts.ensureAccount);
  const createKey = useAction(api.apiKeys.create);
  const revokeKey = useMutation(api.apiKeys.revoke);

  const [name, setName] = useState("");
  const [newKey, setNewKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const base = useSyncExternalStore(
    () => () => {},
    () => `${window.location.origin}/v1`,
    () => "https://thehumantext.com/v1"
  );
  const [tab, setTab] = useState<"curl" | "python" | "js">("curl");

  useEffect(() => {
    if (user) ensureAccount();
  }, [user, ensureAccount]);

  async function onCreate() {
    setMsg("");
    setBusy(true);
    try {
      const r = await createKey({ name });
      setNewKey(r.key);
      setName("");
    } catch (e) {
      setMsg(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function onRevoke(id: Id<"apiKeys">, keyName: string) {
    if (!window.confirm(`Revoke "${keyName}"? Apps using it will stop working immediately.`)) return;
    try {
      await revokeKey({ id });
    } catch (e) {
      setMsg(errMsg(e));
    }
  }

  const examples = {
    curl: `curl ${base}/humanize \\
  -H "Authorization: Bearer $THT_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"text": "Your AI-generated text here.", "style": "normal"}'`,
    python: `import os, requests

r = requests.post(
    "${base}/humanize",
    headers={"Authorization": f"Bearer {os.environ['THT_API_KEY']}"},
    json={"text": "Your AI-generated text here.", "style": "normal"},
    timeout=120,
)
r.raise_for_status()
print(r.json()["text"])`,
    js: `const r = await fetch("${base}/humanize", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.THT_API_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ text: "Your AI-generated text here.", style: "normal" }),
});
if (!r.ok) throw new Error((await r.json()).error);
const { text, words_used, words_left } = await r.json();`,
  };

  return (
    <main className="mx-auto max-w-4xl px-6 py-10 text-neutral-900">
      <div className="mb-10 flex items-center justify-between">
        <Link href="/" className="text-xl font-semibold">
          The Human Text
        </Link>
        <span className="rounded-full bg-neutral-100 px-3 py-1 text-sm">Developers</span>
      </div>

      <h1 className="text-3xl font-bold">Humanizer API</h1>
      <p className="mt-2 text-neutral-600">
        Rewrite AI-generated text into natural, human-sounding writing from your own app or workflow.
        Requests use the same word balance as your account.
      </p>

      {/* ---------- Keys ---------- */}
      <section className="mt-10 rounded-xl border border-neutral-200 p-6">
        <h2 className="text-xl font-semibold">Your API keys</h2>

        {user === undefined && <p className="mt-4 text-neutral-500">Loading…</p>}

        {user === null && (
          <div className="mt-4">
            <p className="mb-3 text-neutral-600">Sign in to create API keys.</p>
            <button
              onClick={() => authClient.signIn.social({ provider: "google", callbackURL: "/developers" })}
              className="rounded-lg bg-neutral-900 px-4 py-2 text-white hover:bg-neutral-700"
            >
              Continue with Google
            </button>
          </div>
        )}

        {user && (
          <>
            <p className="mt-2 text-sm text-neutral-600">
              Balance: <b>{account ? account.wordsLeft.toLocaleString() : "…"}</b> words · Plan:{" "}
              <b className="capitalize">{account?.plan ?? "…"}</b> ·{" "}
              <Link href="/" className="underline">
                Top up or upgrade
              </Link>
            </p>

            {newKey && (
              <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4">
                <p className="font-medium">Copy your new key now. You won&apos;t be able to see it again.</p>
                <div className="mt-2 flex gap-2">
                  <code className="flex-1 overflow-x-auto rounded bg-white px-3 py-2 text-sm">{newKey}</code>
                  <button
                    onClick={() => navigator.clipboard.writeText(newKey)}
                    className="rounded-lg bg-neutral-900 px-3 py-2 text-sm text-white"
                  >
                    Copy
                  </button>
                </div>
                <button onClick={() => setNewKey(null)} className="mt-2 text-sm text-neutral-600 underline">
                  I saved it
                </button>
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Key name, e.g. Production"
                maxLength={40}
                className="min-w-0 flex-1 rounded-lg border border-neutral-300 px-3 py-2"
              />
              <button
                onClick={onCreate}
                disabled={busy}
                className="rounded-lg bg-neutral-900 px-4 py-2 text-white hover:bg-neutral-700 disabled:opacity-50"
              >
                {busy ? "Creating…" : "Create key"}
              </button>
            </div>
            {msg && <p className="mt-2 text-sm text-red-600">{msg}</p>}

            <div className="mt-6 overflow-x-auto">
              {keys && keys.length === 0 && <p className="text-sm text-neutral-500">No keys yet.</p>}
              {keys && keys.length > 0 && (
                <table className="w-full text-left text-sm">
                  <thead className="text-neutral-500">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Name</th>
                      <th className="py-2 pr-4 font-medium">Key</th>
                      <th className="py-2 pr-4 font-medium">Created</th>
                      <th className="py-2 pr-4 font-medium">Last used</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {keys.map((k) => (
                      <tr key={k._id} className="border-t border-neutral-100">
                        <td className="py-2 pr-4">{k.name}</td>
                        <td className="py-2 pr-4 font-mono">{k.prefix}…</td>
                        <td className="py-2 pr-4">{fmt(k.createdAt)}</td>
                        <td className="py-2 pr-4">{fmt(k.lastUsedAt)}</td>
                        <td className="py-2 text-right">
                          <button onClick={() => onRevoke(k._id, k.name)} className="text-red-600 hover:underline">
                            Revoke
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </section>

      {/* ---------- Docs ---------- */}
      <section className="mt-12 space-y-10">
        <div>
          <h2 className="text-xl font-semibold">Quick start</h2>
          <p className="mt-2 text-neutral-600">
            Send your key in the <code className="rounded bg-neutral-100 px-1">Authorization</code> header. Keep keys
            on your server: never put them in a web page or mobile app.
          </p>
          <div className="mt-4 flex gap-2">
            {(["curl", "python", "js"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-md px-3 py-1 text-sm ${tab === t ? "bg-neutral-900 text-white" : "bg-neutral-100"}`}
              >
                {t === "js" ? "JavaScript" : t === "python" ? "Python" : "cURL"}
              </button>
            ))}
          </div>
          <div className="mt-3">
            <CodeBlock code={examples[tab]} />
          </div>
        </div>

        <div>
          <h2 className="text-xl font-semibold">
            <span className="mr-2 rounded bg-green-100 px-2 py-0.5 text-sm text-green-800">POST</span>
            /v1/humanize
          </h2>
          <p className="mt-2 text-neutral-600">Rewrites text. Words are charged per input word; failed requests are refunded.</p>
          <table className="mt-4 w-full text-left text-sm">
            <thead className="text-neutral-500">
              <tr>
                <th className="py-2 pr-4 font-medium">Field</th>
                <th className="py-2 pr-4 font-medium">Type</th>
                <th className="py-2 font-medium">Description</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-neutral-100">
                <td className="py-2 pr-4 font-mono">text</td>
                <td className="py-2 pr-4">string, required</td>
                <td className="py-2">The text to rewrite. Up to 1,000 words per request on Free, 3,000 on paid plans.</td>
              </tr>
              <tr className="border-t border-neutral-100">
                <td className="py-2 pr-4 font-mono">style</td>
                <td className="py-2 pr-4">string</td>
                <td className="py-2">One of the styles below. Default <code>normal</code>.</td>
              </tr>
              <tr className="border-t border-neutral-100">
                <td className="py-2 pr-4 font-mono">typo_level</td>
                <td className="py-2 pr-4">number</td>
                <td className="py-2">Add small natural typos to 0, 10, 20 or 30% of sentences (English only). Default 0.</td>
              </tr>
            </tbody>
          </table>
          <p className="mt-4 text-sm font-medium">Response</p>
          <CodeBlock code={`{\n  "text": "The rewritten text…",\n  "words_used": 128,\n  "words_left": 19872\n}`} />
        </div>

        <div>
          <h2 className="text-xl font-semibold">
            <span className="mr-2 rounded bg-blue-100 px-2 py-0.5 text-sm text-blue-800">GET</span>
            /v1/account
          </h2>
          <p className="mt-2 text-neutral-600">Returns your remaining words and plan.</p>
          <CodeBlock code={`{\n  "words_left": 19872,\n  "plan": "pro"\n}`} />
        </div>

        <div>
          <h2 className="text-xl font-semibold">Styles</h2>
          <ul className="mt-3 space-y-1 text-sm">
            {STYLES.map(([id, d]) => (
              <li key={id}>
                <code className="rounded bg-neutral-100 px-1">{id}</code> · {d}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="text-xl font-semibold">Errors</h2>
          <p className="mt-2 text-neutral-600">
            Errors return JSON: <code className="rounded bg-neutral-100 px-1">{`{"error": "message"}`}</code>
          </p>
          <table className="mt-3 w-full text-left text-sm">
            <tbody>
              {ERRORS.map(([code, d]) => (
                <tr key={code} className="border-t border-neutral-100">
                  <td className="py-2 pr-4 font-mono">{code}</td>
                  <td className="py-2">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <h2 className="text-xl font-semibold">Limits & privacy</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-neutral-700">
            <li>60 requests per minute per key. Up to 5 active keys per account.</li>
            <li>Long texts are split into paragraphs and rewritten in parallel; typical requests take a few seconds.</li>
            <li>We don&apos;t store your text. Usage logs keep word counts only.</li>
          </ul>
        </div>
      </section>

      <footer className="mt-16 border-t border-neutral-200 pt-6 text-sm text-neutral-500">
        <Link href="/" className="underline">
          Back to The Human Text
        </Link>
      </footer>
    </main>
  );
}
