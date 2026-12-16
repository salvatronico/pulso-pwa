"use client";

import type { LiveServerMessage, Session } from "@google/genai";
import {
  PcmAudioPlayer,
  arrayBufferToBase64,
  floatTo16kPcmBuffer,
} from "@/lib/audio-live";

export interface LiveSessionHandlers {
  onOpen: () => void;
  onUserDraft: (text: string) => void;
  onAgentDraft: (text: string) => void;
  onUserTurn: (text: string) => void;
  onAgentTurn: (text: string) => void;
  onToolCalls: (
    calls: Array<{ id?: string; name: string; args: Record<string, unknown> }>
  ) => Promise<
    Array<{ id?: string; name: string; response: Record<string, unknown> }>
  >;
  onError: (message: string) => void;
  onClose: () => void;
}

export interface LiveConnectionHandle {
  setMuted: (muted: boolean) => void;
  disconnect: () => Promise<void>;
}

export async function connectLiveSession(params: {
  agentId: string;
  handlers: LiveSessionHandlers;
}): Promise<LiveConnectionHandle> {
  const { agentId, handlers } = params;

  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getUserMedia !== "function"
  ) {
    throw new Error(
      "El micrófono requiere abrir la app desde localhost o HTTPS."
    );
  }

  const tokenRes = await fetch("/api/live-token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ agentId }),
  });
  const tokenData = (await tokenRes.json()) as {
    token?: string;
    model?: string;
    error?: string;
  };

  if (!tokenRes.ok || !tokenData.token || !tokenData.model) {
    throw new Error(tokenData.error || "No se pudo iniciar la sesión de voz.");
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const player = new PcmAudioPlayer();
  const { GoogleGenAI, Modality } = await import("@google/genai");

  const ai = new GoogleGenAI({
    apiKey: tokenData.token,
    apiVersion: "v1alpha",
    httpOptions: { apiVersion: "v1alpha" },
  });

  let userBuffer = "";
  let agentBuffer = "";
  let muted = false;
  let closed = false;
  let session: Session | null = null;
  let micCtx: AudioContext | null = null;
  let processor: ScriptProcessorNode | null = null;

  const cleanup = async () => {
    if (closed) return;
    closed = true;
    try {
      processor?.disconnect();
    } catch {
      // ignore
    }
    processor = null;
    stream.getTracks().forEach((track) => track.stop());
    if (micCtx) {
      await micCtx.close().catch(() => undefined);
      micCtx = null;
    }
    if (session) {
      try {
        session.close();
      } catch {
        // ignore
      }
      session = null;
    }
    await player.close().catch(() => undefined);
    handlers.onUserDraft("");
    handlers.onAgentDraft("");
  };

  try {
    session = await ai.live.connect({
      model: tokenData.model,
      config: {
        responseModalities: [Modality.AUDIO],
      },
      callbacks: {
        onopen: () => {
          handlers.onOpen();
        },
        onmessage: async (message: LiveServerMessage) => {
          const content = message.serverContent;

          if (content?.interrupted) {
            player.interrupt();
          }

          if (content?.modelTurn?.parts) {
            for (const part of content.modelTurn.parts) {
              if (part.inlineData?.data) {
                player.enqueue(part.inlineData.data);
              }
            }
          }

          if (content?.inputTranscription?.text) {
            userBuffer += content.inputTranscription.text;
            handlers.onUserDraft(userBuffer);
          }

          if (content?.outputTranscription?.text) {
            if (userBuffer.trim()) {
              handlers.onUserTurn(userBuffer);
              userBuffer = "";
              handlers.onUserDraft("");
            }
            agentBuffer += content.outputTranscription.text;
            handlers.onAgentDraft(agentBuffer);
          }

          if (content?.turnComplete) {
            if (userBuffer.trim()) {
              handlers.onUserTurn(userBuffer);
              userBuffer = "";
              handlers.onUserDraft("");
            }
            if (agentBuffer.trim()) {
              handlers.onAgentTurn(agentBuffer);
              agentBuffer = "";
              handlers.onAgentDraft("");
            }
          }

          if (message.toolCall?.functionCalls?.length) {
            const calls = message.toolCall.functionCalls.map((fc) => ({
              id: fc.id,
              name: fc.name ?? "",
              args: (fc.args ?? {}) as Record<string, unknown>,
            }));
            const responses = await handlers.onToolCalls(calls);
            session?.sendToolResponse({
              functionResponses: responses.map((r) => ({
                id: r.id,
                name: r.name,
                response: r.response,
              })),
            });
          }
        },
        onerror: (event) => {
          handlers.onError(event.message || "Error de conexión con Gemini Live.");
        },
        onclose: () => {
          void cleanup().finally(() => handlers.onClose());
        },
      },
    });

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    micCtx = new AudioCtx();
    const source = micCtx.createMediaStreamSource(stream);
    processor = micCtx.createScriptProcessor(4096, 1, 1);

    processor.onaudioprocess = (event) => {
      if (muted || !session || closed || !micCtx) return;
      const floatChunk = event.inputBuffer.getChannelData(0);
      const pcm16k = floatTo16kPcmBuffer(floatChunk, micCtx.sampleRate);
      const base64 = arrayBufferToBase64(pcm16k);
      session.sendRealtimeInput({
        audio: {
          data: base64,
          mimeType: "audio/pcm;rate=16000",
        },
      });
    };

    source.connect(processor);
    processor.connect(micCtx.destination);

    return {
      setMuted: (next: boolean) => {
        muted = next;
      },
      disconnect: async () => {
        await cleanup();
      },
    };
  } catch (err) {
    await cleanup();
    throw err;
  }
}
