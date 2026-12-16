import { NextRequest, NextResponse } from "next/server";
import { executePulsoTool } from "@/lib/agent-tools";
import { readJsonBody } from "@/lib/http";
import { getDailyOverview } from "@/lib/store";

interface IncomingToolCall {
  id?: string;
  name: string;
  args?: Record<string, unknown>;
}

export async function POST(req: NextRequest) {
  const parsed = await readJsonBody<{
    calls?: IncomingToolCall[];
    agentId?: string;
  }>(req);
  if (!parsed.ok) return parsed.response;

  const body = parsed.data;
  const calls = Array.isArray(body.calls) ? body.calls : [];

  const responses = await Promise.all(
    calls.map(async (call) => {
      const result = await executePulsoTool(
        call.name,
        call.args ?? {},
        "voz",
        body.agentId
      );
      return {
        id: call.id,
        name: call.name,
        response: result,
      };
    })
  );

  const overview = await getDailyOverview();
  return NextResponse.json({ responses, overview });
}
