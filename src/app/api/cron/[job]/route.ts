import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { serverEnv } from "@/server/env";
import { JOBS } from "@/server/jobs";

/** Vercel Cron / local runner. Protected by CRON_SECRET (Authorization: Bearer …). */
export async function GET(req: Request, { params }: { params: Promise<{ job: string }> }) {
  const { job } = await params;
  const expected = Buffer.from(`Bearer ${serverEnv().CRON_SECRET}`);
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  if (got.length !== expected.length || !timingSafeEqual(got, expected)) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const run = JOBS[job];
  if (!run) return NextResponse.json({ error: "unknown job" }, { status: 404 });
  const started = Date.now();
  const count = await run();
  return NextResponse.json({ job, count, ms: Date.now() - started });
}
