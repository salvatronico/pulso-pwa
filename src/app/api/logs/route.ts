import { NextRequest, NextResponse } from "next/server";
import { readJsonBody } from "@/lib/http";
import { addCheckInLog, updateAppSettings } from "@/lib/store";

export async function POST(req: NextRequest) {
  const parsed = await readJsonBody<{ summary?: string; source?: "voz" | "texto" }>(req);
  if (!parsed.ok) return parsed.response;

  const body = parsed.data;
  if (!body.summary?.trim()) {
    return NextResponse.json({ error: "El resumen es obligatorio." }, { status: 400 });
  }
  const log = await addCheckInLog({
    summary: body.summary,
    source: body.source ?? "texto",
  });
  return NextResponse.json({ log }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const parsed = await readJsonBody<{
    enabled?: boolean;
    morningTime?: string;
    eveningTime?: string;
  }>(req);
  if (!parsed.ok) return parsed.response;

  const { reminders } = await updateAppSettings({ reminders: parsed.data });
  return NextResponse.json({ reminders });
}
