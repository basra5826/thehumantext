"use client";

import { useEffect, useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import Link from "next/link";
import { Wordmark } from "../Wordmark";

const err = (e: unknown) => (e instanceof ConvexError ? String(e.data) : "Something went wrong");
const fmt = (n: number) => n.toLocaleString();

function ago(ms: number | null) {
  if (!ms) return "never";
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

const TABS = ["overview", "users", "codes", "settings", "activity"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = {
  overview: "Overview",
  users: "Users",
  codes: "Promo codes",
  settings: "Settings",
  activity: "Activity log",
};

const input =
  "rounded-md border border-rule bg-sheet px-3 py-2 text-ink outline-none focus:border-pencil focus-visible:ring-2 focus-visible:ring-pencil/30";
const primary =
  "rounded-md bg-pencil px-4 py-2 font-semibold text-white hover:bg-pencil-dark disabled:cursor-not-allowed disabled:bg-rule disabled:text-muted";
const quiet = "rounded-md border border-rule px-3 py-1.5 text-sm text-ink hover:border-ink";
const danger = "rounded-md border border-rule px-3 py-1.5 text-sm text-alert hover:border-alert";

export default function Admin() {
  const isAdmin = useQuery(api.admin.amIAdmin);
  const email = useQuery(api.admin.adminEmail);
  const [tab, setTab] = useState<Tab>("overview");

  // Remember the open tab in the address (#users), so refresh and Back keep it.
  useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1) as Tab;
      setTab(TABS.includes(h) ? h : "overview");
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  if (isAdmin === undefined) return <Shell email={null}><p className="text-muted">Loading…</p></Shell>;
  if (!isAdmin)
    return (
      <Shell email={null}>
        <h1 className="font-serif text-3xl text-ink">Not allowed</h1>
        <p className="mt-2 text-muted">This page is only for the site&apos;s admin account.</p>
      </Shell>
    );

  return (
    <Shell email={email ?? null}>
      <nav className="mb-8 flex gap-1 overflow-x-auto border-b border-rule" aria-label="Admin sections">
        {TABS.map((t) => (
          <a
            key={t}
            href={`#${t}`}
            aria-current={tab === t ? "page" : undefined}
            className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-[15px] ${
              tab === t ? "border-pencil font-semibold text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {TAB_LABEL[t]}
          </a>
        ))}
      </nav>
      {tab === "overview" && <Overview />}
      {tab === "users" && <Users />}
      {tab === "codes" && <Codes />}
      {tab === "settings" && <Settings />}
      {tab === "activity" && <Activity />}
    </Shell>
  );
}

function Shell({ email, children }: { email: string | null; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-paper font-sans text-ink">
      <header className="sticky top-0 z-20 border-b border-rule bg-sheet/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-5 py-3">
          <Link href="/" className="flex items-center gap-1.5 text-sm text-muted hover:text-ink">
            <span aria-hidden>←</span> Back to the site
          </Link>
          <span className="h-5 w-px bg-rule" aria-hidden />
          <Wordmark ar={false} />
          <span className="rounded bg-ink px-1.5 py-0.5 text-[11px] font-semibold text-white">Admin</span>
          {email && <span className="ms-auto hidden text-sm text-muted sm:block">{email}</span>}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8">{children}</main>
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="font-serif text-2xl text-ink">{title}</h2>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

// ---------------- Overview ----------------
function Overview() {
  const s = useQuery(api.admin.stats);
  if (!s) return <p className="text-muted">Loading numbers…</p>;

  const max = Math.max(1, ...s.daily.map((d) => d.words));
  const splitTotal = Math.max(1, s.split.reduce((n, x) => n + x.words, 0));
  const splitColor = { web: "bg-ink", guest: "bg-muted/50", api: "bg-pencil" } as const;
  const splitName = { web: "Signed-in users", guest: "Guests", api: "API customers" } as const;

  return (
    <>
      <p className="font-serif text-[28px] leading-snug text-ink">
        Today: {fmt(s.today.requests)} {s.today.requests === 1 ? "rewrite" : "rewrites"}, {fmt(s.today.words)} words
        {s.users.newToday > 0 && `, ${s.users.newToday} new ${s.users.newToday === 1 ? "user" : "users"}`}.
      </p>
      <p className="mt-1 text-sm text-muted">Days are counted in UTC. Everything on this page comes from your live database.</p>

      <dl className="mt-8 grid grid-cols-2 border-y border-rule md:grid-cols-4">
        {[
          ["Users", fmt(s.users.total), `+${s.users.new7} this week${s.users.banned ? ` · ${s.users.banned} banned` : ""}`],
          ["Paying", fmt(s.users.pro), `${s.users.trial} on trial · $${(s.mrrCents / 100).toFixed(2)}/month`],
          ["Words, 30 days", fmt(s.month.words), `${fmt(s.month.requests)} rewrites · ${fmt(s.week.words)} this week`],
          ["API", fmt(s.apiKeys), `active keys · ${s.codeRedemptions30} codes used (30 days)`],
        ].map(([label, value, sub], i) => (
          <div key={label} className={`px-4 py-5 ${i % 2 ? "border-s border-rule" : ""} ${i >= 2 ? "border-t border-rule md:border-t-0" : ""} ${i === 2 ? "md:border-s" : ""}`}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 font-serif text-4xl tabular-nums text-ink">{value}</dd>
            <dd className="mt-1 text-sm text-muted">{sub}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
        <Section title="Words per day" note="Last 14 days. Hover a bar for the exact numbers.">
          <div className="flex h-44 items-end gap-1.5 border-b border-rule">
            {s.daily.map((d) => {
              const label = new Date(d.day).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
              return (
                <div key={d.day} className="group relative flex h-full flex-1 items-end">
                  <div
                    className="w-full rounded-t-sm bg-ink/80 transition-colors group-hover:bg-pencil"
                    style={{ height: `${d.words ? Math.max(3, (100 * d.words) / max) : 0}%` }}
                  />
                  <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded bg-ink px-2 py-1 text-xs text-white group-hover:block">
                    {label}: {fmt(d.words)} words · {d.requests} rewrites
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-muted">
            <span>{new Date(s.daily[0].day).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" })}</span>
            <span>Today</span>
          </div>

          <h3 className="mt-8 font-semibold">Who used it (30 days)</h3>
          <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-rule">
            {s.split.map((x) => (
              <div key={x.kind} className={splitColor[x.kind]} style={{ width: `${(100 * x.words) / splitTotal}%` }} />
            ))}
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            {s.split.map((x) => (
              <li key={x.kind} className="flex items-center gap-2">
                <span className={`size-2.5 rounded-full ${splitColor[x.kind]}`} aria-hidden />
                {splitName[x.kind]}: <b className="tabular-nums">{fmt(x.words)}</b> words
              </li>
            ))}
          </ul>
        </Section>

        <div>
          <ModelCheck configured={s.modelConfigured} />
          <Section title="Top users" note="Most words in the last 30 days.">
            {s.topUsers.length === 0 ? (
              <p className="text-muted">No signed-in usage yet.</p>
            ) : (
              <ol className="divide-y divide-rule border-y border-rule">
                {s.topUsers.map((u, i) => (
                  <li key={u.email} className="flex items-center gap-3 py-2.5">
                    <span className="w-5 text-sm text-muted tabular-nums">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate">{u.email}</span>
                    <span className="tabular-nums text-muted">{fmt(u.words)}</span>
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </div>
      </div>
    </>
  );
}

function ModelCheck({ configured }: { configured: boolean }) {
  const test = useAction(api.adminModel.testModel);
  const [state, setState] = useState<
    { kind: "idle" } | { kind: "busy" } | { kind: "done"; ok: boolean; ms: number; input: string; output: string; error?: string }
  >({ kind: "idle" });
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (state.kind !== "busy") return;
    const id = setInterval(() => setElapsed((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [state.kind]);

  async function run() {
    setElapsed(0);
    setState({ kind: "busy" });
    try {
      const r = await test({});
      setState({ kind: "done", ...r });
    } catch (e) {
      setState({ kind: "done", ok: false, ms: 0, input: "", output: "", error: err(e) });
    }
  }

  return (
    <Section title="Your model" note="Every rewrite on the site and the API runs on your own model on Modal.">
      <div className="rounded-lg border border-rule bg-sheet p-4">
        <p className="flex items-center gap-2">
          <span className={`size-2.5 rounded-full ${configured ? "bg-kept" : "bg-alert"}`} aria-hidden />
          {configured ? "Connected to Modal" : "Not connected: MODAL_HUMANIZER_URL or MODAL_HUMANIZER_KEY is missing"}
        </p>
        <button onClick={run} disabled={!configured || state.kind === "busy"} className={`${primary} mt-4`}>
          {state.kind === "busy" ? `Testing… ${elapsed} s` : "Test the model now"}
        </button>
        {state.kind === "busy" && (
          <p className="mt-2 text-sm text-muted">If the model was asleep, waking it can take 2–3 minutes.</p>
        )}
        {state.kind === "done" &&
          (state.ok ? (
            <div className="mt-4 text-sm">
              <p className="font-semibold text-kept">Working · answered in {(state.ms / 1000).toFixed(1)} s</p>
              <p className="mt-2 text-muted">{state.input}</p>
              <p className="mt-1 font-serif text-base text-ink">→ {state.output}</p>
            </div>
          ) : (
            <p className="mt-4 text-sm font-semibold text-alert">Not working: {state.error}</p>
          ))}
        <a
          href="https://modal.com/apps"
          target="_blank"
          rel="noreferrer"
          className="mt-4 block text-sm text-pencil hover:underline"
        >
          Open Modal (GPU costs and logs) ↗
        </a>
      </div>
    </Section>
  );
}

// ---------------- Users ----------------
const PLAN_CHIP: Record<string, string> = {
  free: "bg-paper text-muted",
  trial: "bg-mark/60 text-ink",
  pro: "bg-pencil text-white",
};

function Users() {
  const [search, setSearch] = useState("");
  const [plan, setPlan] = useState("all");
  const users = useQuery(api.admin.listUsers, { search, plan });
  const [msg, setMsg] = useState("");

  return (
    <Section title="Users" note="Up to 50 shown. Search by email to find anyone.">
      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          placeholder="Search by email"
          aria-label="Search by email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${input} w-72`}
        />
        <select aria-label="Filter by plan" value={plan} onChange={(e) => setPlan(e.target.value)} className={input}>
          <option value="all">All plans</option>
          <option value="free">Free</option>
          <option value="trial">Trial</option>
          <option value="pro">Pro</option>
          <option value="banned">Banned</option>
        </select>
      </div>
      {msg && <p role="status" className="mt-3 text-sm">{msg}</p>}
      <div className="mt-4 overflow-x-auto rounded-lg border border-rule bg-sheet">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-rule text-muted">
            <tr>
              <th className="px-4 py-2.5 font-medium">Email</th>
              <th className="px-4 py-2.5 font-medium">Plan</th>
              <th className="px-4 py-2.5 text-end font-medium">Words left</th>
              <th className="px-4 py-2.5 text-end font-medium">Used (30 days)</th>
              <th className="px-4 py-2.5 font-medium">Last active</th>
              <th className="px-4 py-2.5 font-medium">Joined</th>
              <th className="px-4 py-2.5 font-medium"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {users === undefined && (
              <tr><td colSpan={7} className="px-4 py-6 text-muted">Loading…</td></tr>
            )}
            {users?.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-6 text-muted">No users match.</td></tr>
            )}
            {users?.map((u) => <UserRow key={u._id} u={u} onMsg={setMsg} />)}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

type UserRowData = NonNullable<ReturnType<typeof useQuery<typeof api.admin.listUsers>>>[number];

function UserRow({ u, onMsg }: { u: UserRowData; onMsg: (m: string) => void }) {
  const addWords = useMutation(api.admin.addWords);
  const setBanned = useMutation(api.admin.setBanned);
  const [amount, setAmount] = useState("");

  async function onAdd() {
    const n = Number(amount);
    if (!Number.isInteger(n) || n === 0) return onMsg("Type a whole number, like 500, or -100 to remove.");
    if (!confirm(`${n > 0 ? "Add" : "Remove"} ${fmt(Math.abs(n))} words ${n > 0 ? "to" : "from"} ${u.email}?`)) return;
    try {
      await addWords({ accountId: u._id as Id<"accounts">, amount: n });
      onMsg(`${n > 0 ? "Added" : "Removed"} ${fmt(Math.abs(n))} words for ${u.email}.`);
      setAmount("");
    } catch (e) {
      onMsg(err(e));
    }
  }

  async function onBan() {
    if (!u.banned && !confirm(`Ban ${u.email}? They won't be able to use the site.`)) return;
    try {
      await setBanned({ accountId: u._id as Id<"accounts">, banned: !u.banned });
      onMsg(`${u.banned ? "Unbanned" : "Banned"} ${u.email}.`);
    } catch (e) {
      onMsg(err(e));
    }
  }

  return (
    <tr className={u.banned ? "bg-alert/5" : ""}>
      <td className="px-4 py-3">
        <span className="font-medium">{u.email}</span>
        {u.isAdmin && <span className="ms-2 rounded bg-ink px-1.5 py-0.5 text-[11px] font-semibold text-white">Admin</span>}
        {u.banned && <span className="ms-2 rounded bg-alert px-1.5 py-0.5 text-[11px] font-semibold text-white">Banned</span>}
      </td>
      <td className="px-4 py-3">
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${PLAN_CHIP[u.plan] ?? ""}`}>{u.plan}</span>
      </td>
      <td className="px-4 py-3 text-end tabular-nums">{fmt(u.wordsLeft)}</td>
      <td className="px-4 py-3 text-end tabular-nums text-muted">
        {fmt(u.words30)} <span className="text-xs">({u.requests30})</span>
      </td>
      <td className="px-4 py-3 text-muted">{ago(u.lastActive)}</td>
      <td className="px-4 py-3 text-muted">{new Date(u.createdAt).toLocaleDateString()}</td>
      <td className="px-4 py-3">
        <div className="flex items-center justify-end gap-2">
          <input
            inputMode="numeric"
            placeholder="±words"
            aria-label={`Words to add for ${u.email}`}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onAdd()}
            className={`${input} w-24 py-1.5 text-sm`}
          />
          <button onClick={onAdd} className={quiet}>Apply</button>
          {!u.isAdmin && (
            <button onClick={onBan} className={u.banned ? quiet : danger}>{u.banned ? "Unban" : "Ban"}</button>
          )}
        </div>
      </td>
    </tr>
  );
}

// ---------------- Codes ----------------
function randomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I mix-ups
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

function Codes() {
  const codes = useQuery(api.admin.listCodes);
  const create = useMutation(api.admin.createCode);
  const setActive = useMutation(api.admin.setCodeActive);
  const del = useMutation(api.admin.deleteCode);
  const [f, setF] = useState({ code: "", bonusWords: "1000", days: "30", maxUses: "100", note: "" });
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState("");

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    try {
      await create({
        code: f.code,
        bonusWords: Number(f.bonusWords),
        days: Number(f.days),
        maxUses: Number(f.maxUses),
        note: f.note || undefined,
      });
      setMsg(`Created ${f.code.trim().toUpperCase()}.`);
      setF({ ...f, code: "", note: "" });
    } catch (e) {
      setMsg(err(e));
    }
  }

  const field = (k: keyof typeof f, label: string, w: string) => (
    <label className="flex flex-col gap-1 text-sm text-muted">
      {label}
      <input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className={`${input} ${w}`} />
    </label>
  );

  return (
    <Section title="Promo codes" note="Each code gives words once per user. Users type it in the “Have a promo code?” box.">
      <form onSubmit={onCreate} className="flex flex-wrap items-end gap-3 rounded-lg border border-rule bg-sheet p-4">
        <label className="flex flex-col gap-1 text-sm text-muted">
          Code
          <span className="flex gap-2">
            <input
              value={f.code}
              onChange={(e) => setF({ ...f, code: e.target.value })}
              placeholder="WELCOME"
              className={`${input} w-40 uppercase`}
            />
            <button type="button" onClick={() => setF({ ...f, code: randomCode() })} className={quiet}>
              Generate
            </button>
          </span>
        </label>
        {field("bonusWords", "Words", "w-24")}
        {field("days", "Valid for (days)", "w-24")}
        {field("maxUses", "Max uses", "w-24")}
        {field("note", "Note (where you shared it)", "w-56")}
        <button type="submit" disabled={!f.code.trim()} className={primary}>Create code</button>
      </form>
      {msg && <p role="status" className="mt-3 text-sm">{msg}</p>}

      <div className="mt-6 overflow-x-auto rounded-lg border border-rule bg-sheet">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-rule text-muted">
            <tr>
              <th className="px-4 py-2.5 font-medium">Code</th>
              <th className="px-4 py-2.5 text-end font-medium">Words</th>
              <th className="px-4 py-2.5 font-medium">Used</th>
              <th className="px-4 py-2.5 font-medium">Expires</th>
              <th className="px-4 py-2.5 font-medium">Note</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 font-medium"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {codes?.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-6 text-muted">No codes yet. Create one above.</td></tr>
            )}
            {codes?.map((c) => {
              const full = c.uses >= c.maxUses;
              const status = c.expired ? ["Expired", "bg-paper text-muted"] : full ? ["Used up", "bg-paper text-muted"] : c.active ? ["Active", "bg-kept/10 text-kept"] : ["Off", "bg-paper text-muted"];
              return (
                <tr key={c._id}>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(c.code);
                        setCopied(c.code);
                        setTimeout(() => setCopied(""), 1500);
                      }}
                      className="font-mono font-semibold hover:text-pencil"
                      title="Copy code"
                    >
                      {c.code}
                    </button>
                    {copied === c.code && <span className="ms-2 text-xs text-kept">Copied</span>}
                  </td>
                  <td className="px-4 py-3 text-end tabular-nums">{fmt(c.bonusWords)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-rule">
                        <div className="h-full bg-ink" style={{ width: `${Math.min(100, (100 * c.uses) / Math.max(1, c.maxUses))}%` }} />
                      </div>
                      <span className="tabular-nums text-muted">{c.uses}/{c.maxUses}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted">
                    {c.expired ? new Date(c.expiresAt).toLocaleDateString() : c.daysLeft <= 1 ? "today" : `in ${c.daysLeft} days`}
                  </td>
                  <td className="px-4 py-3 text-muted">{c.note}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${status[1]}`}>{status[0]}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      {!c.expired && (
                        <button onClick={() => setActive({ codeId: c._id, active: !c.active })} className={quiet}>
                          {c.active ? "Turn off" : "Turn on"}
                        </button>
                      )}
                      <button onClick={() => confirm(`Delete ${c.code}? This can't be undone.`) && del({ codeId: c._id })} className={danger}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

// ---------------- Settings ----------------
function Settings() {
  const s = useQuery(api.admin.getSettings);
  if (!s) return <p className="text-muted">Loading…</p>;
  // Remount the form whenever the saved settings change, so it always starts from them.
  return <SettingsForm key={JSON.stringify(s)} s={s} />;
}

function SettingsForm({ s }: { s: Doc<"settings"> }) {
  const update = useMutation(api.admin.updateSettings);
  const [f, setF] = useState({
    guestWords: String(s.guestWords),
    signupBonusWords: String(s.signupBonusWords),
    maxWordsPerRequest: String(s.maxWordsPerRequest),
    humanizeEnabled: s.humanizeEnabled,
  });
  const [msg, setMsg] = useState("");

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    try {
      await update({
        guestWords: Number(f.guestWords),
        signupBonusWords: Number(f.signupBonusWords),
        maxWordsPerRequest: Number(f.maxWordsPerRequest),
        humanizeEnabled: f.humanizeEnabled,
      });
      setMsg("Saved.");
    } catch (e) {
      setMsg(err(e));
    }
  }

  const num = (k: "guestWords" | "signupBonusWords" | "maxWordsPerRequest", label: string, help: string) => (
    <label className="grid gap-1 border-b border-rule py-4 sm:grid-cols-[1fr_auto] sm:items-center">
      <span>
        <span className="font-semibold">{label}</span>
        <span className="block text-sm text-muted">{help}</span>
      </span>
      <input inputMode="numeric" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className={`${input} w-32 text-end tabular-nums`} />
    </label>
  );

  return (
    <Section title="Settings" note="Changes apply right away for everyone and are written to the activity log.">
      <form onSubmit={onSave} className="max-w-2xl rounded-lg border border-rule bg-sheet px-5">
        <label className="flex items-start justify-between gap-4 border-b border-rule py-4">
          <span>
            <span className="font-semibold">Humanizer is open</span>
            <span className="block text-sm text-muted">
              Turn off for maintenance. Visitors see a “temporarily unavailable” message and no words are used.
            </span>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={f.humanizeEnabled}
            onChange={(e) => setF({ ...f, humanizeEnabled: e.target.checked })}
            className="mt-1 size-5 accent-pencil"
          />
        </label>
        {num("guestWords", "Free words for guests", "How many words someone can try without signing in.")}
        {num("signupBonusWords", "Words given on sign-up", "Added once when a new account is created.")}
        {num("maxWordsPerRequest", "Max words per rewrite (free plan)", "Pro users can always send longer texts.")}
        <div className="flex items-center gap-4 py-4">
          <button type="submit" className={primary}>Save settings</button>
          {msg && <span role="status" className="text-sm">{msg}</span>}
        </div>
      </form>
    </Section>
  );
}

// ---------------- Activity ----------------
function Activity() {
  const rows = useQuery(api.admin.recentActions);
  return (
    <Section title="Activity log" note="Every change made in this panel, newest first. It can't be edited or deleted from here.">
      {rows === undefined ? (
        <p className="text-muted">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-muted">Nothing yet.</p>
      ) : (
        <ol className="max-w-3xl border-s-2 border-rule">
          {rows.map((r) => (
            <li key={r._id} className="relative ps-5 pb-5">
              <span className="absolute -start-[5px] top-1.5 size-2 rounded-full bg-ink" aria-hidden />
              <p className="text-sm text-muted">
                {new Date(r.createdAt).toLocaleString()} · {r.adminEmail}
              </p>
              <p>
                <b>{r.action}</b> <span className="text-muted">{r.detail}</span>
              </p>
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}
