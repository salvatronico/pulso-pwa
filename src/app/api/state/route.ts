import { NextResponse } from "next/server";
import { getDailyOverview, readDb } from "@/lib/store";

export async function GET() {
  const [overview, db] = await Promise.all([getDailyOverview(), readDb()]);
  const hasApiKey = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);
  return NextResponse.json({
    overview,
    tasks: db.tasks,
    agents: db.agents,
    chats: db.chats,
    theme: db.theme,
    model: db.model,
    thinkingLevel: db.thinkingLevel,
    hasApiKey,
  });
}
