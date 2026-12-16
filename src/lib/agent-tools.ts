import { Behavior, Type, type FunctionDeclaration } from "@google/genai";
import {
  addCheckInLog,
  createHabit,
  createTask,
  getDailyOverview,
  toggleHabit,
  updateTask,
} from "./store";
import type {
  AgentProfile,
  HabitItem,
  TaskPriority,
  TaskStatus,
} from "./types";

import {
  GEMINI_ENGINES,
  PULSO_LIVE_MODEL,
  PULSO_LIVE_THINKING_MODEL,
  PULSO_TEXT_MODEL,
  THINKING_DEPTH_OPTIONS,
  resolveThinkingLevel,
} from "./engines";

export {
  GEMINI_ENGINES,
  PULSO_LIVE_MODEL,
  PULSO_LIVE_THINKING_MODEL,
  PULSO_TEXT_MODEL,
  THINKING_DEPTH_OPTIONS,
  resolveThinkingLevel,
};

export function buildAgentSystemPrompt(today: string, agent?: AgentProfile): string {
  const agentName = agent?.name ?? "Pulso";
  const agentFocus = agent?.systemPrompt
    ? `Tu rol específico como "${agentName}" (${agent.roleLabel}): ${agent.systemPrompt}`
    : "Sos el asistente personal de productividad, hábitos y enfoque diario del usuario.";

  return [
    `Sos ${agentName}, un asistente personal de alto nivel dentro de la aplicación del usuario.`,
    agentFocus,
    `Hoy es ${today}. Hablás en español natural, cercano y claro (voseo suave: "vos", "tenés", "arrancamos"), sin ser largo ni robótico.`,
    `Tu objetivo es ayudar al usuario a:`,
    `1. Cumplir sus tareas, horarios y responsabilidades con constancia.`,
    `2. Registrar por voz o texto lo que ya hizo, lo que le falta y nuevos pendientes con fecha y hora cuando corresponda.`,
    `3. Analizar capturas, imágenes, documentos o planillas que comparta, y conversar para destrabar problemas.`,
    `Reglas clave:`,
    `- Siempre usá las herramientas disponibles para consultar o modificar tareas, hábitos y registros reales antes de confirmar que algo se guardó.`,
    `- Si el usuario te cuenta lo que hizo en el día, marcá las tareas o hábitos correspondientes como completados y guardá un breve registro con log_checkin cuando aporte contexto.`,
    `- Cuando el usuario pida una planilla, listado o comparación (por ejemplo gastos), podés devolver tablas Markdown limpias y listas claras.`,
    `- Respondé de forma concisa y accionable, ideal para escuchar en el celular o leer rápido.`,
  ].join("\n");
}

interface ToolPropertySpec {
  type: "string" | "boolean";
  description: string;
  enum?: string[];
}

interface UnifiedToolSpec {
  name: string;
  description: string;
  properties: Record<string, ToolPropertySpec>;
  required?: string[];
}

const UNIFIED_TOOLS: UnifiedToolSpec[] = [
  {
    name: "get_daily_overview",
    description:
      "Obtiene el estado actual del día: tareas pendientes, tareas completadas, hábitos con su racha y registros recientes.",
    properties: {},
  },
  {
    name: "add_task",
    description: "Agrega una nueva tarea, actividad o compromiso al cronograma del usuario.",
    properties: {
      title: {
        type: "string",
        description: "Título claro y corto de la tarea.",
      },
      priority: {
        type: "string",
        enum: ["alta", "media", "baja"],
        description: "Prioridad de la tarea.",
      },
      dueDate: {
        type: "string",
        description: "Fecha objetivo en formato YYYY-MM-DD (opcional).",
      },
      dueTime: {
        type: "string",
        description: "Hora objetivo en formato HH:mm (opcional).",
      },
      notes: {
        type: "string",
        description: "Detalle o primer paso concreto (opcional).",
      },
    },
    required: ["title"],
  },
  {
    name: "update_task_status",
    description:
      "Actualiza el estado de una tarea existente buscando por ID o coincidencia parcial del título.",
    properties: {
      idOrTitle: {
        type: "string",
        description: "ID exacto o parte del título de la tarea.",
      },
      status: {
        type: "string",
        enum: ["pendiente", "en_progreso", "completada"],
        description: "Nuevo estado de la tarea.",
      },
    },
    required: ["idOrTitle", "status"],
  },
  {
    name: "add_habit",
    description: "Crea un nuevo hábito diario para construir disciplina.",
    properties: {
      title: {
        type: "string",
        description: "Nombre del hábito (ej. 'Leer 20 minutos').",
      },
      category: {
        type: "string",
        enum: ["salud", "foco", "desarrollo", "orden"],
        description: "Categoría del hábito.",
      },
      reminderTime: {
        type: "string",
        description: "Hora sugerida en HH:mm (opcional).",
      },
    },
    required: ["title"],
  },
  {
    name: "toggle_habit",
    description: "Marca o desmarca un hábito como cumplido hoy buscando por ID o título.",
    properties: {
      idOrTitle: {
        type: "string",
        description: "ID o parte del nombre del hábito.",
      },
      completed: {
        type: "boolean",
        description: "true para marcarlo cumplido hoy, false para desmarcarlo.",
      },
    },
    required: ["idOrTitle", "completed"],
  },
  {
    name: "log_checkin",
    description:
      "Guarda un resumen breve de avance, logro o bloqueo que comentó el usuario en su día.",
    properties: {
      summary: {
        type: "string",
        description: "Resumen conciso de lo que contó o logró el usuario.",
      },
    },
    required: ["summary"],
  },
];

export const PULSO_FUNCTION_DECLARATIONS: FunctionDeclaration[] = UNIFIED_TOOLS.map((spec) => ({
  name: spec.name,
  description: spec.description,
  behavior: Behavior.NON_BLOCKING,
  parameters: {
    type: Type.OBJECT,
    properties: Object.fromEntries(
      Object.entries(spec.properties).map(([key, prop]) => [
        key,
        {
          type: prop.type === "boolean" ? Type.BOOLEAN : Type.STRING,
          description: prop.description,
          ...(prop.enum ? { enum: prop.enum } : {}),
        },
      ])
    ),
    ...(spec.required ? { required: spec.required } : {}),
  },
}));

export const PULSO_INTERACTION_TOOLS = UNIFIED_TOOLS.map((spec) => ({
  type: "function" as const,
  name: spec.name,
  description: spec.description,
  parameters: {
    type: "object",
    properties: Object.fromEntries(
      Object.entries(spec.properties).map(([key, prop]) => [
        key,
        {
          type: prop.type,
          description: prop.description,
          ...(prop.enum ? { enum: prop.enum } : {}),
        },
      ])
    ),
    ...(spec.required ? { required: spec.required } : {}),
  },
}));

export async function executePulsoTool(
  name: string,
  args: Record<string, unknown>,
  source: "voz" | "texto" = "voz",
  agentId?: string
): Promise<Record<string, unknown>> {
  switch (name) {
    case "get_daily_overview": {
      const overview = await getDailyOverview();
      return { ok: true, overview };
    }
    case "add_task": {
      const title = String(args.title ?? "").trim();
      if (!title) return { ok: false, error: "Falta el título de la tarea." };
      const task = await createTask({
        title,
        priority: (args.priority as TaskPriority | undefined) ?? "media",
        agentId,
        dueDate: args.dueDate ? String(args.dueDate) : undefined,
        dueTime: args.dueTime ? String(args.dueTime) : undefined,
        notes: args.notes ? String(args.notes) : undefined,
      });
      return { ok: true, task };
    }
    case "update_task_status": {
      const idOrTitle = String(args.idOrTitle ?? "").trim();
      const status = (args.status as TaskStatus | undefined) ?? "completada";
      if (!idOrTitle) return { ok: false, error: "Falta identificar la tarea." };
      const task = await updateTask(idOrTitle, { status });
      if (!task) {
        return { ok: false, error: `No encontré ninguna tarea que coincida con "${idOrTitle}".` };
      }
      return { ok: true, task };
    }
    case "add_habit": {
      const title = String(args.title ?? "").trim();
      if (!title) return { ok: false, error: "Falta el nombre del hábito." };
      const habit = await createHabit({
        title,
        category: (args.category as HabitItem["category"] | undefined) ?? "orden",
        reminderTime: args.reminderTime ? String(args.reminderTime) : undefined,
      });
      return { ok: true, habit };
    }
    case "toggle_habit": {
      const idOrTitle = String(args.idOrTitle ?? "").trim();
      if (!idOrTitle) return { ok: false, error: "Falta identificar el hábito." };
      const completed = typeof args.completed === "boolean" ? args.completed : true;
      const habit = await toggleHabit(idOrTitle, completed);
      if (!habit) {
        return { ok: false, error: `No encontré ningún hábito que coincida con "${idOrTitle}".` };
      }
      return { ok: true, habit };
    }
    case "log_checkin": {
      const summary = String(args.summary ?? "").trim();
      if (!summary) return { ok: false, error: "Falta el resumen." };
      const log = await addCheckInLog({ summary, source });
      return { ok: true, log };
    }
    default:
      return { ok: false, error: `Herramienta desconocida: ${name}` };
  }
}
