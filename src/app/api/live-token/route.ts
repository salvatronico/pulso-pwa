import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Modality } from "@google/genai";
import {
  PULSO_FUNCTION_DECLARATIONS,
  PULSO_LIVE_MODEL,
  buildAgentSystemPrompt,
} from "@/lib/agent-tools";
import { getAgentById, getDailyOverview } from "@/lib/store";

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Falta configurar GEMINI_API_KEY en .env.local para habilitar el agente de voz.",
      },
      { status: 400 }
    );
  }

  let agentId: string | undefined;
  try {
    const body = (await req.json()) as { agentId?: string };
    agentId = body?.agentId;
  } catch {
    agentId = undefined;
  }

  try {
    const [overview, agent] = await Promise.all([
      getDailyOverview(),
      getAgentById(agentId),
    ]);

    const systemPrompt = `${buildAgentSystemPrompt(overview.today, agent)}

Resumen inicial de hoy:
- Tareas pendientes: ${overview.tasksPending.map((t) => `${t.title} (${t.priority}${t.dueTime ? `, ${t.dueTime}` : ""})`).join("; ") || "ninguna"}
- Hábitos de hoy: ${overview.habits.map((h) => `${h.title} [${h.completedToday ? "cumplido" : "pendiente"}, racha ${h.streak}]`).join("; ") || "ninguno"}`;

    const ai = new GoogleGenAI({
      apiKey,
      apiVersion: "v1alpha",
    });

    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        liveConnectConstraints: {
          model: PULSO_LIVE_MODEL,
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction: { parts: [{ text: systemPrompt }] },
            tools: [{ functionDeclarations: PULSO_FUNCTION_DECLARATIONS }],
          },
        },
      },
    });

    return NextResponse.json({
      token: token.name,
      model: PULSO_LIVE_MODEL,
      agent,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "No se pudo generar el token efímero.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
