import { NextRequest, NextResponse } from "next/server";
import { readJsonBody } from "@/lib/http";
import { updateAppSettings } from "@/lib/store";
import type {
  GeminiEngine,
  ReminderSettings,
  ThemeMode,
  ThinkingDepth,
} from "@/lib/types";

export async function PATCH(req: NextRequest) {
  const parsed = await readJsonBody<{
    theme?: ThemeMode;
    model?: GeminiEngine;
    thinkingLevel?: ThinkingDepth;
    reminders?: Partial<ReminderSettings>;
  }>(req);
  if (!parsed.ok) return parsed.response;

  const body = parsed.data;
  const updated = await updateAppSettings({
    theme: body.theme,
    model: body.model,
    thinkingLevel: body.thinkingLevel,
    reminders: body.reminders,
  });
  return NextResponse.json(updated);
}
