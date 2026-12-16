import { NextRequest, NextResponse } from "next/server";
import { readJsonBody } from "@/lib/http";
import { createAgent, deleteAgent, readDb, updateAgent } from "@/lib/store";
import type {
  AgentAccent,
  AgentIconId,
  GeminiEngine,
  ThinkingDepth,
} from "@/lib/types";

export async function GET() {
  const db = await readDb();
  return NextResponse.json({ agents: db.agents });
}

export async function POST(req: NextRequest) {
  const parsed = await readJsonBody<{
    name?: string;
    roleLabel?: string;
    systemPrompt?: string;
    icon?: AgentIconId;
    pinned?: boolean;
    model?: GeminiEngine;
    thinkingLevel?: ThinkingDepth;
    accent?: AgentAccent;
  }>(req);
  if (!parsed.ok) return parsed.response;

  const body = parsed.data;
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "Falta el nombre del agente." }, { status: 400 });
  }
  const agent = await createAgent({
    name: body.name,
    roleLabel: body.roleLabel,
    systemPrompt: body.systemPrompt,
    icon: body.icon,
    pinned: body.pinned,
    model: body.model,
    thinkingLevel: body.thinkingLevel,
    accent: body.accent,
  });
  return NextResponse.json({ agent }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const parsed = await readJsonBody<{
    id?: string;
    name?: string;
    roleLabel?: string;
    systemPrompt?: string;
    icon?: AgentIconId;
    pinned?: boolean;
    model?: GeminiEngine;
    thinkingLevel?: ThinkingDepth;
    accent?: AgentAccent;
  }>(req);
  if (!parsed.ok) return parsed.response;

  const body = parsed.data;
  if (!body.id) {
    return NextResponse.json({ error: "Falta el id del agente." }, { status: 400 });
  }
  const agent = await updateAgent(body.id, {
    name: body.name,
    roleLabel: body.roleLabel,
    systemPrompt: body.systemPrompt,
    icon: body.icon,
    pinned: body.pinned,
    model: body.model,
    thinkingLevel: body.thinkingLevel,
    accent: body.accent,
  });
  if (!agent) {
    return NextResponse.json({ error: "Agente no encontrado." }, { status: 404 });
  }
  return NextResponse.json({ agent });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Falta el parámetro id." }, { status: 400 });
  }
  const removed = await deleteAgent(id);
  return NextResponse.json({ removed });
}
