"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";

const box = { padding: 8, border: "1px solid #999", borderRadius: 8 } as const;
const btn = { padding: "8px 14px", background: "#111", color: "#fff", borderRadius: 8 } as const;
const card = { padding: 16, border: "1px solid #ddd", borderRadius: 12 } as const;
const err = (e: unknown) => (e instanceof ConvexError ? String(e.data) : "Something went wrong");

export default function Admin() {
  const isAdmin = useQuery(api.admin.amIAdmin);
  if (isAdmin === undefined) return <main style={{ padding: 40 }}>Loading…</main>;
  if (!isAdmin) return <main style={{ padding: 40 }}>Not allowed.</main>;
  return (
    <main style={{ padding: 40, fontFamily: "sans-serif", maxWidth: 1100 }}>
      <h1 style={{ fontSize: 28, marginBottom: 24 }}>Admin — The Human Text</h1>
      <Stats />
      <Codes />
      <Users />
      <Settings />
      <Activity />
    </main>
  );
}

function Stats() {
  const s = useQuery(api.admin.stats);
  if (!s) return null;
  const items = [
    ["Users", s.totalUsers],
    ["New today", s.newToday],
    ["Paid", s.paidUsers],
    ["Requests today", `${s.requestsToday} (${s.guestRequestsToday} guest)`],
    ["Words today", s.wordsToday],
    ["Words this month", s.wordsMonth],
    ["Old Claude cost today", `$${(s.costTodayCents / 100).toFixed(4)}`],
    ["Old Claude cost this month", `$${(s.costMonthCents / 100).toFixed(4)}`],
  ];
  return (
    <section style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 32 }}>
      {items.map(([k, v]) => (
        <div key={k as string} style={card}>
          <div style={{ color: "#666", fontSize: 13 }}>{k}</div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{v}</div>
        </div>
      ))}
    </section>
  );
}

function Codes() {
  const codes = useQuery(api.admin.listCodes);
  const create = useMutation(api.admin.createCode);
  const setActive = useMutation(api.admin.setCodeActive);
  const del = useMutation(api.admin.deleteCode);
  const [f, setF] = useState({ code: "", bonusWords: "1000", days: "30", maxUses: "500", note: "" });
  const [msg, setMsg] = useState("");

  async function onCreate() {
    setMsg("");
    try {
      await create({
        code: f.code,
        bonusWords: Number(f.bonusWords),
        days: Number(f.days),
        maxUses: Number(f.maxUses),
        note: f.note || undefined,
      });
      setMsg(`✅ Created ${f.code.toUpperCase()}`);
      setF({ ...f, code: "", note: "" });
    } catch (e) {
      setMsg(`❌ ${err(e)}`);
    }
  }

  return (
    <section style={{ marginBottom: 32 }}>
      <h2 style={{ fontSize: 20, marginBottom: 12 }}>Codes</h2>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <input placeholder="CODE" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} style={box} />
        <label>Words <input value={f.bonusWords} onChange={(e) => setF({ ...f, bonusWords: e.target.value })} style={{ ...box, width: 80 }} /></label>
        <label>Days <input value={f.days} onChange={(e) => setF({ ...f, days: e.target.value })} style={{ ...box, width: 60 }} /></label>
        <label>Max uses <input value={f.maxUses} onChange={(e) => setF({ ...f, maxUses: e.target.value })} style={{ ...box, width: 80 }} /></label>
        <input placeholder="Note (e.g. TikTok ad)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} style={box} />
        <button onClick={onCreate} style={btn}>Create</button>
      </div>
      {msg && <p>{msg}</p>}
      <table style={{ width: "100%", marginTop: 12, borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid #ddd" }}>
            <th>Code</th><th>Words</th><th>Used</th><th>Expires</th><th>Note</th><th>Status</th><th></th>
          </tr>
        </thead>
        <tbody>
          {codes?.map((c) => {
            const expired = c.expired;
            return (
              <tr key={c._id} style={{ borderBottom: "1px solid #eee" }}>
                <td><b>{c.code}</b></td>
                <td>{c.bonusWords}</td>
                <td>{c.uses} / {c.maxUses}</td>
                <td>{new Date(c.expiresAt).toLocaleDateString()}</td>
                <td>{c.note}</td>
                <td>{expired ? "⏰ Expired" : c.active ? "🟢 Active" : "⚪ Off"}</td>
                <td style={{ display: "flex", gap: 6, padding: 4 }}>
                  <button onClick={() => setActive({ codeId: c._id, active: !c.active })} style={box}>
                    {c.active ? "Turn off" : "Turn on"}
                  </button>
                  <button
                    onClick={() => confirm(`Delete ${c.code}?`) && del({ codeId: c._id })}
                    style={{ ...box, color: "crimson" }}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function Users() {
  const [search, setSearch] = useState("");
  const users = useQuery(api.admin.listUsers, { search });
  const addWords = useMutation(api.admin.addWords);
  const setBanned = useMutation(api.admin.setBanned);
  const [msg, setMsg] = useState("");

  async function onAdd(id: Id<"accounts">) {
    const v = prompt("How many words to add? (use - to remove, e.g. -100)");
    if (!v) return;
    const amount = Number(v);
    if (!Number.isInteger(amount) || amount === 0) return setMsg("❌ Type a whole number, like 500 or -100");
    if (!confirm(`${amount > 0 ? "Add" : "Remove"} ${Math.abs(amount)} words?`)) return;
    try {
      await addWords({ accountId: id, amount });
      setMsg("✅ Updated");
    } catch (e) {
      setMsg(`❌ ${err(e)}`);
    }
  }

  async function onBan(id: Id<"accounts">, banned: boolean) {
    try {
      await setBanned({ accountId: id, banned });
    } catch (e) {
      setMsg(`❌ ${err(e)}`);
    }
  }

  return (
    <section style={{ marginBottom: 32 }}>
      <h2 style={{ fontSize: 20, marginBottom: 12 }}>Users</h2>
      <input placeholder="Search by email" value={search} onChange={(e) => setSearch(e.target.value)} style={{ ...box, width: 300 }} />
      {msg && <p>{msg}</p>}
      <table style={{ width: "100%", marginTop: 12, borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid #ddd" }}>
            <th>Email</th><th>Words</th><th>Plan</th><th>Admin</th><th>Joined</th><th></th>
          </tr>
        </thead>
        <tbody>
          {users?.map((u) => (
            <tr key={u._id} style={{ borderBottom: "1px solid #eee", opacity: u.banned ? 0.5 : 1 }}>
              <td>{u.email} {u.banned && "🚫"}</td>
              <td>{u.wordsLeft}</td>
              <td>{u.plan}</td>
              <td>{u.isAdmin ? "⭐ Admin" : ""}</td>
              <td>{new Date(u.createdAt).toLocaleDateString()}</td>
              <td style={{ display: "flex", gap: 6, padding: 4 }}>
                <button onClick={() => onAdd(u._id)} style={box}>± Words</button>
                {!u.isAdmin && (
                  <button
                    onClick={() => (u.banned || confirm(`Ban ${u.email}?`)) && onBan(u._id, !u.banned)}
                    style={{ ...box, color: "crimson" }}
                  >
                    {u.banned ? "Unban" : "Ban"}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Settings() {
  const s = useQuery(api.admin.getSettings);
  if (!s) return null;
  // Remount the form whenever the saved settings change, so it always starts from them.
  return <SettingsForm key={JSON.stringify(s)} s={s} />;
}

function SettingsForm({ s }: { s: Doc<"settings"> }) {
  const update = useMutation(api.admin.updateSettings);
  const [f, setF] = useState<Record<string, string | boolean>>({
    guestWords: String(s.guestWords),
    signupBonusWords: String(s.signupBonusWords),
    maxWordsPerRequest: String(s.maxWordsPerRequest),
    dailySpendCapCents: String(s.dailySpendCapCents),
    humanizeEnabled: s.humanizeEnabled,
    detectEnabled: s.detectEnabled,
    citeEnabled: s.citeEnabled,
  });
  const [msg, setMsg] = useState("");

  async function onSave() {
    setMsg("");
    try {
      await update({
        guestWords: Number(f.guestWords),
        signupBonusWords: Number(f.signupBonusWords),
        maxWordsPerRequest: Number(f.maxWordsPerRequest),
        dailySpendCapCents: Number(f.dailySpendCapCents),
        humanizeEnabled: Boolean(f.humanizeEnabled),
        detectEnabled: Boolean(f.detectEnabled),
        citeEnabled: Boolean(f.citeEnabled),
      });
      setMsg("✅ Saved");
    } catch (e) {
      setMsg(`❌ ${err(e)}`);
    }
  }

  const num = (k: string, label: string) => (
    <label style={{ display: "block", marginBottom: 8 }}>
      {label}{" "}
      <input value={f[k] as string} onChange={(e) => setF({ ...f, [k]: e.target.value })} style={{ ...box, width: 100 }} />
    </label>
  );
  const tog = (k: string, label: string) => (
    <label style={{ display: "block", marginBottom: 8 }}>
      <input type="checkbox" checked={Boolean(f[k])} onChange={(e) => setF({ ...f, [k]: e.target.checked })} /> {label}
    </label>
  );

  return (
    <section style={{ marginBottom: 32 }}>
      <h2 style={{ fontSize: 20, marginBottom: 12 }}>Settings</h2>
      {num("guestWords", "Guest free words")}
      {num("signupBonusWords", "Extra words on signup")}
      {num("maxWordsPerRequest", "Max words per request")}
      {num("dailySpendCapCents", "Daily AI cap (not used: own model is billed by Modal)")}
      {tog("humanizeEnabled", "Humanizer on")}
      {tog("detectEnabled", "Detector on")}
      {tog("citeEnabled", "Cite & Format on")}
      <button onClick={onSave} style={btn}>Save settings</button>
      {msg && <p>{msg}</p>}
    </section>
  );
}

function Activity() {
  const rows = useQuery(api.admin.recentActions);
  if (!rows) return null;
  return (
    <section style={{ marginBottom: 32 }}>
      <h2 style={{ fontSize: 20, marginBottom: 12 }}>Recent admin actions</h2>
      {rows.length === 0 ? (
        <p style={{ color: "#666" }}>Nothing yet. Every change made here is listed, with who made it.</p>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <tbody>
            {rows.map((r) => (
              <tr key={r._id} style={{ borderBottom: "1px solid #eee" }}>
                <td style={{ padding: 4, color: "#666", whiteSpace: "nowrap" }}>{new Date(r.createdAt).toLocaleString()}</td>
                <td style={{ padding: 4 }}>{r.adminEmail}</td>
                <td style={{ padding: 4 }}><b>{r.action}</b></td>
                <td style={{ padding: 4 }}>{r.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
