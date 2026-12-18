"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { authClient } from "@/lib/auth-client";
import { Wordmark } from "../Wordmark";

const STYLES = [
  ["standard", "Our best all-round rewrite (default)"],
  ["formal", "Professional and polished"],
  ["academic", "Clear academic tone for essays and reports"],
  ["simple", "Plain words and short sentences"],
  ["casual", "Relaxed and conversational"],
  ["arabic", "Modern Standard Arabic (beta)"],
];

const ERRORS = [
  ["400", "Bad request: missing text, unknown style, too many words for your plan"],
  ["401", "Missing, malformed or revoked API key"],
  ["402", "Not enough words left: top up or upgrade"],
  ["403", "Account not available"],
  ["429", "Rate limit: more than 60 requests per minute for this key"],
  ["500", "Our error. Your words were not charged; retry"],
  ["503", "Model is starting or at capacity; retry in a few seconds"],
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
      <pre className="overflow-x-auto rounded-lg bg-ink p-4 text-sm leading-relaxed text-neutral-100">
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
  -d '{"text": "Your AI-generated text here.", "style": "standard"}'`,
    python: `import os, requests

r = requests.post(
    "${base}/humanize",
    headers={"Authorization": f"Bearer {os.environ['THT_API_KEY']}"},
    json={"text": "Your AI-generated text here.", "style": "standard"},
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
  body: JSON.stringify({ text: "Your AI-generated text here.", style: "standard" }),
});
if (!r.ok) throw new Error((await r.json()).error);
const { text, words_used, words_left } = await r.json();`,
  };

  return (
    <>
    <header className="border-b border-rule bg-sheet">
      <div className="mx-auto flex max-w-4xl items-center gap-6 px-6 py-3.5">
        <Link href="/" className="text-ink">
          <Wordmark ar={false} />
        </Link>
        <span className="text-sm text-muted">API</span>
        <Link href="/" className="ms-auto text-sm text-muted hover:text-ink">
          Back to the editor
        </Link>
      </div>
    </header>
    <main className="mx-auto max-w-4xl px-6 py-12 text-ink">
      <h1 className="font-serif text-[44px] leading-tight tracking-[-0.01em]">Humanizer API</h1>
      <p className="mt-2 text-muted">
        Rewrite AI-generated text into natural, human-sounding writing from your own app or workflow.
        Requests use the same word balance as your account.
      </p>

      {/* ---------- Keys ---------- */}
      <section className="mt-10 rounded-lg border border-rule bg-sheet p-6">
        <h2 className="font-serif text-[26px] leading-tight">Your API keys</h2>

        {user === undefined && <p className="mt-4 text-muted">Loading…</p>}

        {user === null && (
          <div className="mt-4">
            <p className="mb-3 text-muted">Sign in to create API keys.</p>
            <button
              onClick={() => authClient.signIn.social({ provider: "google", callbackURL: "/developers" })}
              className="rounded-md bg-pencil px-4 py-2 font-semibold text-white hover:bg-pencil-dark"
            >
              Continue with Google
            </button>
          </div>
        )}

        {user && (
          <>
            <p className="mt-2 text-sm text-muted">
              Balance: <b>{account ? account.wordsLeft.toLocaleString() : "…"}</b> words · Plan:{" "}
              <b className="capitalize">{account?.plan ?? "…"}</b> ·{" "}
              <Link href="/" className="underline">
                Top up or upgrade
              </Link>
            </p>

            {newKey && (
              <div className="mt-4 rounded-lg border border-mark bg-mark/25 p-4">
                <p className="font-medium">Copy your new key now. You won&apos;t be able to see it again.</p>
                <div className="mt-2 flex gap-2">
                  <code className="flex-1 overflow-x-auto rounded bg-sheet px-3 py-2 text-sm">{newKey}</code>
                  <button
                    onClick={() => navigator.clipboard.writeText(newKey)}
                    className="rounded-md bg-pencil px-3 py-2 text-sm font-semibold text-white"
                  >
                    Copy
                  </button>
                </div>
                <button onClick={() => setNewKey(null)} className="mt-2 text-sm text-muted underline">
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
                className="min-w-0 flex-1 rounded-lg border border-rule px-3 py-2"
              />
              <button
                onClick={onCreate}
                disabled={busy}
                className="rounded-md bg-pencil px-4 py-2 font-semibold text-white hover:bg-pencil-dark disabled:opacity-50"
              >
                {busy ? "Creating…" : "Create key"}
              </button>
            </div>
            {msg && <p className="mt-2 text-sm text-alert">{msg}</p>}

            <div className="mt-6 overflow-x-auto">
              {keys && keys.length === 0 && <p className="text-sm text-muted">No keys yet.</p>}
              {keys && keys.length > 0 && (
                <table className="w-full text-left text-sm">
                  <thead className="text-muted">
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
                      <tr key={k._id} className="border-t border-rule">
                        <td className="py-2 pr-4">{k.name}</td>
                        <td className="py-2 pr-4 font-mono">{k.prefix}…</td>
                        <td className="py-2 pr-4">{fmt(k.createdAt)}</td>
                        <td className="py-2 pr-4">{fmt(k.lastUsedAt)}</td>
                        <td className="py-2 text-right">
                          <button onClick={() => onRevoke(k._id, k.name)} className="text-alert hover:underline">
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
          <h2 className="font-serif text-[26px] leading-tight">Quick start</h2>
          <p className="mt-2 text-muted">
            Send your key in the <code className="rounded bg-paper px-1">Authorization</code> header. Keep keys
            on your server: never put them in a web page or mobile app.
          </p>
          <div className="mt-4 flex gap-2">
            {(["curl", "python", "js"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-md px-3 py-1 text-sm ${tab === t ? "bg-ink text-white" : "bg-paper"}`}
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
          <h2 className="font-serif text-[26px] leading-tight">
            <span className="mr-2 rounded bg-kept/10 px-2 py-0.5 text-sm text-kept">POST</span>
            /v1/humanize
          </h2>
          <p className="mt-2 text-muted">Rewrites text. Words are charged per input word; failed requests are refunded.</p>
          <table className="mt-4 w-full text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th className="py-2 pr-4 font-medium">Field</th>
                <th className="py-2 pr-4 font-medium">Type</th>
                <th className="py-2 font-medium">Description</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-rule">
                <td className="py-2 pr-4 font-mono">text</td>
                <td className="py-2 pr-4">string, required</td>
                <td className="py-2">The text to rewrite. Up to 1,000 words per request on Free, 3,000 on paid plans.</td>
              </tr>
              <tr className="border-t border-rule">
                <td className="py-2 pr-4 font-mono">style</td>
                <td className="py-2 pr-4">string</td>
                <td className="py-2">One of the styles below. Default <code>standard</code>.</td>
              </tr>
            </tbody>
          </table>
          <p className="mt-4 text-sm font-medium">Response</p>
          <CodeBlock code={`{\n  "text": "The rewritten text…",\n  "words_used": 128,\n  "words_left": 19872\n}`} />
        </div>

        <div>
          <h2 className="font-serif text-[26px] leading-tight">
            <span className="mr-2 rounded bg-pencil/10 px-2 py-0.5 text-sm text-pencil">GET</span>
            /v1/account
          </h2>
          <p className="mt-2 text-muted">Returns your remaining words and plan.</p>
          <CodeBlock code={`{\n  "words_left": 19872,\n  "plan": "pro"\n}`} />
        </div>

        <div>
          <h2 className="font-serif text-[26px] leading-tight">Styles</h2>
          <ul className="mt-3 space-y-1 text-sm">
            {STYLES.map(([id, d]) => (
              <li key={id}>
                <code className="rounded bg-paper px-1">{id}</code> · {d}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="font-serif text-[26px] leading-tight">Errors</h2>
          <p className="mt-2 text-muted">
            Errors return JSON: <code className="rounded bg-paper px-1">{`{"error": "message"}`}</code>
          </p>
          <table className="mt-3 w-full text-left text-sm">
            <tbody>
              {ERRORS.map(([code, d]) => (
                <tr key={code} className="border-t border-rule">
                  <td className="py-2 pr-4 font-mono">{code}</td>
                  <td className="py-2">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <h2 className="font-serif text-[26px] leading-tight">Limits & privacy</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink">
            <li>60 requests per minute per key. Up to 5 active keys per account.</li>
            <li>Long texts are split into paragraphs and rewritten in parallel; typical requests take a few seconds.</li>
            <li>We don&apos;t store your text. Usage logs keep word counts only.</li>
          </ul>
        </div>
      </section>

      <footer className="mt-16 border-t border-rule pt-6 text-sm text-muted">
        <Link href="/" className="underline">
          Back to The Human Text
        </Link>
      </footer>
    </main>
    </>
  );
}
