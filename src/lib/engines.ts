import type { GeminiEngine, ThinkingDepth } from "./types";

export const PULSO_LIVE_MODEL = "gemini-3.8-live";
export const PULSO_LIVE_THINKING_MODEL = "gemini-3.8-live-extended-thinking";
export const PULSO_TEXT_MODEL: GeminiEngine = "gemini-4-hydrogen";

export interface EngineOption {
  id: GeminiEngine;
  name: string;
  tagline: string;
  supportsXHigh: boolean;
}

export const GEMINI_ENGINES: EngineOption[] = [
  {
    id: "gemini-4-hydrogen",
    name: "Hydrogen",
    tagline: "Rápido y equilibrado para uso diario y multitarea",
    supportsXHigh: true,
  },
  {
    id: "gemini-4-neon",
    name: "Neon",
    tagline: "Inteligencia de frontera con respuesta ágil",
    supportsXHigh: true,
  },
  {
    id: "gemini-4-carbon",
    name: "Carbon",
    tagline: "Razonamiento profundo para análisis complejos",
    supportsXHigh: false,
  },
];

export const THINKING_DEPTH_OPTIONS: Array<{
  id: ThinkingDepth;
  label: string;
  hint: string;
}> = [
  { id: "low", label: "Low", hint: "Respuestas inmediatas, menor consumo" },
  { id: "medium", label: "Intermedio", hint: "Ágil para organización y edición" },
  { id: "high", label: "High", hint: "Equilibrio recomendado" },
  { id: "xhigh", label: "Extra High", hint: "Máxima profundidad (Hydrogen / Neon)" },
];

export function resolveThinkingLevel(
  model: GeminiEngine,
  depth: ThinkingDepth
): ThinkingDepth {
  if (model === "gemini-4-carbon" && depth === "xhigh") {
    return "high";
  }
  return depth;
}
