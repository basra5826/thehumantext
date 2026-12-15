import { NextRequest, NextResponse } from "next/server";
import { createHmac, randomBytes } from "crypto";
import { ConvexHttpClient } from "convex/browser";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";

const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

function hash(value: string): string {
  return createHmac("sha256", process.env.GUEST_HASH_SECRET!).update(value).digest("hex");
}

export async function POST(req: NextRequest) {
  let body: { text?: unknown; style?: unknown; typoLevel?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const text = typeof body.text === "string" ? body.text : "";
  const style = typeof body.style === "string" ? body.style : "normal";
  const typoLevel = typeof body.typoLevel === "number" ? body.typoLevel : 0;

  // Hidden visitor ID cookie
  let gid = req.cookies.get("thg")?.value ?? "";
  const isNew = !/^[a-f0-9]{32}$/.test(gid);
  if (isNew) gid = randomBytes(16).toString("hex");

  const ip =
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";

  let res: NextResponse;
  try {
    const out = await convex.action(api.humanize.guestHumanize, {
      secret: process.env.GUEST_SERVER_SECRET!,
      guestKey: hash(`g:${gid}`),
      ipHash: hash(`ip:${ip}`),
      text,
      style,
      typoLevel,
    });
    res = NextResponse.json(out);
  } catch (e) {
    const msg = e instanceof ConvexError ? String(e.data) : "Something went wrong";
    res = NextResponse.json({ error: msg }, { status: 400 });
  }

  if (isNew) {
    res.cookies.set("thg", gid, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });
  }
  return res;
}
