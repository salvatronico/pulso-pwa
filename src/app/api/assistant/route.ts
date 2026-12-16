import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import {
  PULSO_INTERACTION_TOOLS,
  buildAgentSystemPrompt,
  executePulsoTool,
  resolveThinkingLevel,
} from "@/lib/agent-tools";
import { readJsonBody } from "@/lib/http";
import {
  appendMessagesToThread,
  getAgentById,
  getDailyOverview,
  readDb,
} from "@/lib/store";
import type {
  AttachmentPayload,
  GeminiEngine,
  ThinkingDepth,
} from "@/lib/types";

const DOCUMENT_MIME_TYPES = new Set([
  "application/pdf",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.ms-powerpoint",
  "application/vnd.oasis.opendocument.presentation",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.template",
  "application/vnd.oasis.opendocument.text",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "application/vnd.oasis.opendocument.spreadsheet",
]);

function buildMultimodalInput(
  userMessage: string,
  attachments: AttachmentPayload[]
) {
  if (attachments.length === 0) {
    return userMessage;
  }

  const blocks: Array<
    | { type: "text"; text: string }
    | { type: "image"; data: string; mime_type: string }
    | { type: "document"; data: string; mime_type: string }
  > = [];

  for (const att of attachments) {
    const mime = att.mimeType || "application/octet-stream";
    if (mime.startsWith("image/")) {
      blocks.push({
        type: "image",
        data: att.dataBase64,
        mime_type: mime,
      });
    } else if (DOCUMENT_MIME_TYPES.has(mime)) {
      blocks.push({
        type: "document",
        data: att.dataBase64,
        mime_type: mime,
      });
    } else {
      let decoded = "";
      try {
        decoded = Buffer.from(att.dataBase64, "base64").toString("utf8").slice(0, 24000);
      } catch {
        decoded = "";
      }
      blocks.push({
        type: "text",
        text: `Archivo adjunto (${att.name}, ${mime}):\n${decoded || "[contenido binario]"}`,
      });
    }
  }

  blocks.push({
    type: "text",
    text: userMessage || "Analizá el contenido adjunto.",
  });

  return blocks;
}

function isRateLimitError(err: unknown): boolean {
  const status = (err as { status?: number } | undefined)?.status;
  if (status === 429) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("429") || msg.toLowerCase().includes("rate limit");
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Falta configurar GEMINI_API_KEY en .env.local para conversar con el asistente.",
      },
      { status: 400 }
    );
  }

  const parsed = await readJsonBody<{
    message?: string;
    agentId?: string;
    threadId?: string;
    previousInteractionId?: string;
    model?: GeminiEngine;
    thinkingLevel?: ThinkingDepth;
    attachments?: AttachmentPayload[];
  }>(req);
  if (!parsed.ok) return parsed.response;

  const body = parsed.data;
  const attachments = Array.isArray(body.attachments) ? body.attachments : [];
  const userMessage = body.message?.trim() ?? "";
  if (!userMessage && attachments.length === 0) {
    return NextResponse.json(
      { error: "Escribí un mensaje o adjuntá un archivo." },
      { status: 400 }
    );
  }

  try {
    const [overview, agent, db] = await Promise.all([
      getDailyOverview(),
      getAgentById(body.agentId),
      readDb(),
    ]);

    const selectedModel: GeminiEngine =
      body.model ?? agent.model ?? db.model ?? "gemini-4-hydrogen";
    const requestedDepth: ThinkingDepth =
      body.thinkingLevel ?? agent.thinkingLevel ?? db.thinkingLevel ?? "high";
    const selectedThinking = resolveThinkingLevel(selectedModel, requestedDepth);

    const systemInstruction = buildAgentSystemPrompt(overview.today, agent);
    const ai = new GoogleGenAI({ apiKey });

    const initialInput = buildMultimodalInput(userMessage, attachments);

    let interaction = await ai.interactions.create({
      model: selectedModel,
      input: initialInput,
      previous_interaction_id: body.previousInteractionId,
      system_instruction: systemInstruction,
      tools: PULSO_INTERACTION_TOOLS,
      generation_config: {
        thinking_level: selectedThinking,
      },
    });

    for (let hop = 0; hop < 4; hop++) {
      const functionCalls = (interaction.steps ?? []).filter(
        (step) => step.type === "function_call"
      );
      if (functionCalls.length === 0) break;

      const toolInputs = await Promise.all(
        functionCalls.map(async (call) => {
          const args = (call.arguments ?? {}) as Record<string, unknown>;
          const result = await executePulsoTool(call.name, args, "texto", agent.id);
          return {
            type: "function_result" as const,
            name: call.name,
            call_id: call.id,
            result: JSON.stringify(result),
          };
        })
      );

      interaction = await ai.interactions.create({
        model: selectedModel,
        previous_interaction_id: interaction.id,
        system_instruction: systemInstruction,
        tools: PULSO_INTERACTION_TOOLS,
        generation_config: {
          thinking_level: selectedThinking,
        },
        input: toolInputs,
      });
    }

    const reply = interaction.output_text ?? "Listo.";
    const savedText =
      userMessage ||
      `Adjuntó ${attachments.map((a) => a.name).join(", ")}`;

    const thread = await appendMessagesToThread({
      threadId: body.threadId,
      agentId: agent.id,
      interactionId: interaction.id,
      newMessages: [
        {
          role: "user",
          text: savedText,
          source: "texto",
          attachments: attachments.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
          })),
        },
        { role: "assistant", text: reply, source: "texto" },
      ],
    });

    const [updatedOverview, updatedDb] = await Promise.all([
      getDailyOverview(),
      readDb(),
    ]);

    return NextResponse.json({
      reply,
      modelUsed: selectedModel,
      thinkingUsed: selectedThinking,
      interactionId: interaction.id,
      thread,
      chats: updatedDb.chats,
      overview: updatedOverview,
    });
  } catch (err) {
    if (isRateLimitError(err)) {
      return NextResponse.json(
        {
          error:
            "Límite de cuota alcanzado para este motor en tu plan actual de Google AI Studio. Podés usar Hydrogen o actualizar tu tier en https://aistudio.google.com/rate-limit.",
        },
        { status: 429 }
      );
    }
    const message = err instanceof Error ? err.message : "Error al consultar Gemini.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
