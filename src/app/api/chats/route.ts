import { NextRequest, NextResponse } from "next/server";
import { readJsonBody } from "@/lib/http";
import { appendMessagesToThread, deleteChatThread, readDb } from "@/lib/store";

export async function GET() {
  const db = await readDb();
  return NextResponse.json({ chats: db.chats });
}

export async function POST(req: NextRequest) {
  const parsed = await readJsonBody<{
    threadId?: string;
    agentId?: string;
    interactionId?: string;
    messages?: Array<{ role: "user" | "assistant"; text: string; source: "voz" | "texto" }>;
  }>(req);
  if (!parsed.ok) return parsed.response;

  const body = parsed.data;
  if (!body.agentId || !Array.isArray(body.messages) || body.messages.length === 0) {
    return NextResponse.json({ error: "Datos de chat incompletos." }, { status: 400 });
  }
  const thread = await appendMessagesToThread({
    threadId: body.threadId,
    agentId: body.agentId,
    interactionId: body.interactionId,
    newMessages: body.messages,
  });
  return NextResponse.json({ thread });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Falta el parámetro id." }, { status: 400 });
  }
  const removed = await deleteChatThread(id);
  return NextResponse.json({ removed });
}
