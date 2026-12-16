import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import type {
  AgentAccent,
  AgentIconId,
  AgentProfile,
  ChatMessageItem,
  ChatThread,
  CheckInLog,
  DailyOverview,
  GeminiEngine,
  HabitItem,
  PulsoDatabase,
  ReminderSettings,
  TaskItem,
  TaskPriority,
  TaskStatus,
  ThemeMode,
  ThinkingDepth,
} from "./types";

let fallbackDataDir: string | null = null;

function getDataDir(): string {
  const envDir = process.env.PULSO_DATA_DIR?.trim();
  if (envDir) return envDir;
  if (fallbackDataDir) return fallbackDataDir;
  return path.join(process.cwd(), "data");
}

function getDbFilePath(): string {
  return path.join(getDataDir(), "pulso-db.json");
}

function isReadOnlyFsError(err: unknown): boolean {
  const code = (err as NodeJS.ErrnoException | undefined)?.code;
  return code === "EROFS" || code === "EACCES" || code === "EPERM";
}

const DEFAULT_AGENT_ICONS: Record<string, AgentIconId> = {
  "agent-pulso": "sparkles",
  "agent-finanzas": "wallet",
  "agent-cebra": "briefcase",
  "agent-facultad": "graduation-cap",
};

const VALID_MODELS = new Set<GeminiEngine>([
  "gemini-4-hydrogen",
  "gemini-4-carbon",
  "gemini-4-neon",
]);

const VALID_DEPTHS = new Set<ThinkingDepth>(["low", "medium", "high", "xhigh"]);

export function getTodayKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return getTodayKey(dt);
}

export function computeStreak(completedDates: string[], today = getTodayKey()): number {
  const set = new Set(completedDates);
  let cursor = set.has(today) ? today : shiftDateKey(today, -1);
  if (!set.has(cursor)) return 0;

  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

export function createDefaultAgents(now = new Date().toISOString()): AgentProfile[] {
  return [
    {
      id: "agent-pulso",
      name: "Pulso",
      roleLabel: "Hábitos y Vida",
      icon: "sparkles",
      pinned: false,
      accent: "teal",
      systemPrompt:
        "Sos el asistente personal principal del usuario para construir disciplina, organizar su día, sostener hábitos y desarrollar sus capacidades.",
      createdAt: now,
    },
    {
      id: "agent-finanzas",
      name: "Finanzas",
      roleLabel: "Finanzas Personales",
      icon: "wallet",
      pinned: false,
      accent: "emerald",
      systemPrompt:
        "Sos el asistente de finanzas personales del usuario. Ayudalo a ordenar gastos, presupuestos, pagos pendientes, ahorro y planillas claras con números precisos.",
      createdAt: now,
    },
    {
      id: "agent-cebra",
      name: "Cebra Club",
      roleLabel: "Trabajo · Cebra Club",
      icon: "briefcase",
      pinned: false,
      accent: "cyan",
      systemPrompt:
        "Sos el asistente laboral del usuario para sus responsabilidades en Cebra Club. Ayudalo a priorizar entregas, consignas de diseño, reuniones y pendientes del equipo.",
      createdAt: now,
    },
    {
      id: "agent-facultad",
      name: "Facultad",
      roleLabel: "Universidad y Estudio",
      icon: "graduation-cap",
      pinned: false,
      accent: "blue",
      systemPrompt:
        "Sos el asistente académico del usuario para la facultad. Ayudalo a planificar entregas, estudiar para parciales, dividir trabajos prácticos y mantener la constancia.",
      createdAt: now,
    },
  ];
}

function createSeedDatabase(): PulsoDatabase {
  const now = new Date().toISOString();
  const today = getTodayKey();
  return {
    theme: "dark",
    model: "gemini-4-hydrogen",
    thinkingLevel: "high",
    agents: createDefaultAgents(now),
    chats: [],
    tasks: [
      {
        id: "t-seed-1",
        title: "Definir las 3 prioridades del día",
        notes: "Podés hablarle a Pulso por voz para ajustar tu agenda.",
        priority: "alta",
        status: "pendiente",
        agentId: "agent-pulso",
        dueDate: today,
        dueTime: "09:30",
        createdAt: now,
      },
      {
        id: "t-seed-2",
        title: "Revisar pendientes de Cebra Club",
        notes: "Ordenar las tareas clave de la jornada laboral.",
        priority: "media",
        status: "pendiente",
        agentId: "agent-cebra",
        dueDate: today,
        dueTime: "14:00",
        createdAt: now,
      },
    ],
    habits: [
      {
        id: "h-seed-1",
        title: "Planificar el día por la mañana",
        category: "orden",
        reminderTime: "09:00",
        completedDates: [],
        createdAt: now,
      },
      {
        id: "h-seed-2",
        title: "30 min de estudio o práctica",
        category: "desarrollo",
        reminderTime: "19:00",
        completedDates: [],
        createdAt: now,
      },
      {
        id: "h-seed-3",
        title: "Cierre del día y revisión de pendientes",
        category: "foco",
        reminderTime: "21:30",
        completedDates: [],
        createdAt: now,
      },
    ],
    logs: [],
    reminders: {
      enabled: true,
      morningTime: "09:00",
      eveningTime: "21:30",
    },
  };
}

let writeQueue = Promise.resolve();

async function ensureDbFile(): Promise<string> {
  let dir = getDataDir();
  try {
    await fs.mkdir(dir, { recursive: true });
  } catch (err) {
    if (!isReadOnlyFsError(err) || process.env.PULSO_DATA_DIR?.trim()) {
      throw err;
    }
    fallbackDataDir = path.join(os.tmpdir(), "pulso-data");
    dir = fallbackDataDir;
    await fs.mkdir(dir, { recursive: true });
  }

  const dbFile = path.join(dir, "pulso-db.json");
  try {
    await fs.access(dbFile);
  } catch {
    const seed = createSeedDatabase();
    await fs.writeFile(dbFile, JSON.stringify(seed, null, 2), "utf8");
  }
  return dbFile;
}

function normalizeAgent(raw: Partial<AgentProfile>): AgentProfile {
  const id = raw.id || `agent-${crypto.randomUUID().slice(0, 8)}`;
  return {
    id,
    name: raw.name || "Asistente",
    roleLabel: raw.roleLabel || "Asistente personal",
    systemPrompt:
      raw.systemPrompt ||
      `Sos ${raw.name || "Asistente"}, un asistente personal enfocado en ayudar al usuario.`,
    icon: raw.icon ?? DEFAULT_AGENT_ICONS[id] ?? "sparkles",
    pinned: Boolean(raw.pinned),
    model: raw.model && VALID_MODELS.has(raw.model) ? raw.model : undefined,
    thinkingLevel:
      raw.thinkingLevel && VALID_DEPTHS.has(raw.thinkingLevel)
        ? raw.thinkingLevel
        : undefined,
    accent: raw.accent ?? "teal",
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}

export async function readDb(): Promise<PulsoDatabase> {
  const dbFile = await ensureDbFile();
  const raw = await fs.readFile(dbFile, "utf8");
  const parsed = JSON.parse(raw) as Partial<PulsoDatabase>;
  const defaultAgents = createDefaultAgents();
  const rawAgents =
    Array.isArray(parsed.agents) && parsed.agents.length > 0
      ? parsed.agents.map((a) => normalizeAgent(a))
      : defaultAgents;

  return {
    theme: parsed.theme === "light" ? "light" : "dark",
    model:
      parsed.model && VALID_MODELS.has(parsed.model)
        ? parsed.model
        : "gemini-4-hydrogen",
    thinkingLevel:
      parsed.thinkingLevel && VALID_DEPTHS.has(parsed.thinkingLevel)
        ? parsed.thinkingLevel
        : "high",
    agents: rawAgents,
    chats: Array.isArray(parsed.chats) ? parsed.chats : [],
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    habits: Array.isArray(parsed.habits) ? parsed.habits : [],
    logs: Array.isArray(parsed.logs) ? parsed.logs : [],
    reminders: parsed.reminders ?? {
      enabled: true,
      morningTime: "09:00",
      eveningTime: "21:30",
    },
  };
}

async function mutateDb<T>(mutator: (db: PulsoDatabase) => T | Promise<T>): Promise<T> {
  const run = async (): Promise<T> => {
    const db = await readDb();
    const result = await mutator(db);
    const dbFile = getDbFilePath();
    await fs.mkdir(path.dirname(dbFile), { recursive: true });
    await fs.writeFile(dbFile, JSON.stringify(db, null, 2), "utf8");
    return result;
  };
  const next = writeQueue.then(run, run);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export async function getDailyOverview(): Promise<DailyOverview> {
  const db = await readDb();
  const today = getTodayKey();
  const habitsWithMeta = db.habits.map((h) => ({
    ...h,
    completedToday: h.completedDates.includes(today),
    streak: computeStreak(h.completedDates, today),
  }));

  return {
    today,
    theme: db.theme,
    model: db.model,
    thinkingLevel: db.thinkingLevel,
    tasksTotal: db.tasks.length,
    tasksCompleted: db.tasks.filter((t) => t.status === "completada").length,
    tasksPending: db.tasks.filter((t) => t.status !== "completada"),
    habitsTotal: habitsWithMeta.length,
    habitsCompletedToday: habitsWithMeta.filter((h) => h.completedToday).length,
    habits: habitsWithMeta,
    recentLogs: db.logs.slice(-10).reverse(),
    reminders: db.reminders,
  };
}

export async function getAgentById(agentId?: string): Promise<AgentProfile> {
  const db = await readDb();
  const found = agentId ? db.agents.find((a) => a.id === agentId) : undefined;
  return found ?? db.agents[0];
}

export async function createAgent(input: {
  name: string;
  roleLabel?: string;
  systemPrompt?: string;
  icon?: AgentIconId;
  pinned?: boolean;
  model?: GeminiEngine;
  thinkingLevel?: ThinkingDepth;
  accent?: AgentAccent;
}): Promise<AgentProfile> {
  return mutateDb((db) => {
    const cleanName = input.name.trim();
    const agent: AgentProfile = {
      id: `agent-${crypto.randomUUID().slice(0, 8)}`,
      name: cleanName,
      roleLabel: input.roleLabel?.trim() || "Asistente personalizado",
      systemPrompt:
        input.systemPrompt?.trim() ||
        `Sos ${cleanName}, un asistente personal enfocado en ayudar al usuario con ${input.roleLabel?.trim() || cleanName}.`,
      icon: input.icon ?? "sparkles",
      pinned: Boolean(input.pinned),
      model: input.model,
      thinkingLevel: input.thinkingLevel,
      accent: input.accent ?? "teal",
      createdAt: new Date().toISOString(),
    };
    db.agents.push(agent);
    return agent;
  });
}

export async function updateAgent(
  id: string,
  patch: Partial<
    Pick<
      AgentProfile,
      "name" | "roleLabel" | "systemPrompt" | "icon" | "pinned" | "model" | "thinkingLevel" | "accent"
    >
  >
): Promise<AgentProfile | null> {
  return mutateDb((db) => {
    const agent = db.agents.find((a) => a.id === id);
    if (!agent) return null;
    if (patch.name !== undefined && patch.name.trim()) {
      agent.name = patch.name.trim();
    }
    if (patch.roleLabel !== undefined) {
      agent.roleLabel = patch.roleLabel.trim() || agent.roleLabel;
    }
    if (patch.systemPrompt !== undefined && patch.systemPrompt.trim()) {
      agent.systemPrompt = patch.systemPrompt.trim();
    }
    if (patch.icon !== undefined) {
      agent.icon = patch.icon;
    }
    if (patch.pinned !== undefined) {
      agent.pinned = Boolean(patch.pinned);
    }
    if (patch.model !== undefined) {
      agent.model = patch.model;
    }
    if (patch.thinkingLevel !== undefined) {
      agent.thinkingLevel = patch.thinkingLevel;
    }
    if (patch.accent !== undefined) {
      agent.accent = patch.accent;
    }
    return agent;
  });
}

export async function deleteAgent(id: string): Promise<boolean> {
  return mutateDb((db) => {
    if (db.agents.length <= 1) return false;
    const before = db.agents.length;
    db.agents = db.agents.filter((a) => a.id !== id);
    return db.agents.length < before;
  });
}

export async function appendMessagesToThread(input: {
  threadId?: string;
  agentId: string;
  interactionId?: string;
  newMessages: Array<Pick<ChatMessageItem, "role" | "text" | "source" | "attachments">>;
}): Promise<ChatThread> {
  return mutateDb((db) => {
    const now = new Date().toISOString();
    let thread = input.threadId
      ? db.chats.find((c) => c.id === input.threadId)
      : undefined;

    if (!thread) {
      const firstUserMsg = input.newMessages.find((m) => m.role === "user")?.text;
      const titleSource = firstUserMsg || input.newMessages[0]?.text || "Nueva charla";
      const title =
        titleSource.length > 46 ? `${titleSource.slice(0, 46).trim()}…` : titleSource;
      thread = {
        id: input.threadId || `chat-${crypto.randomUUID().slice(0, 8)}`,
        agentId: input.agentId,
        title,
        interactionId: input.interactionId,
        updatedAt: now,
        messages: [],
      };
      db.chats.unshift(thread);
    } else {
      thread.updatedAt = now;
      if (input.interactionId) {
        thread.interactionId = input.interactionId;
      }
      db.chats = [thread, ...db.chats.filter((c) => c.id !== thread!.id)];
    }

    for (const msg of input.newMessages) {
      if (!msg.text.trim() && (!msg.attachments || msg.attachments.length === 0)) continue;
      thread.messages.push({
        id: `m-${crypto.randomUUID().slice(0, 8)}`,
        role: msg.role,
        text: msg.text.trim(),
        source: msg.source,
        ...(msg.attachments?.length ? { attachments: msg.attachments } : {}),
        createdAt: now,
      });
    }

    if (db.chats.length > 80) {
      db.chats = db.chats.slice(0, 80);
    }

    return thread;
  });
}

export async function deleteChatThread(id: string): Promise<boolean> {
  return mutateDb((db) => {
    const before = db.chats.length;
    db.chats = db.chats.filter((c) => c.id !== id);
    return db.chats.length < before;
  });
}

export async function createTask(input: {
  title: string;
  notes?: string;
  priority?: TaskPriority;
  agentId?: string;
  dueDate?: string;
  dueTime?: string;
}): Promise<TaskItem> {
  return mutateDb((db) => {
    const item: TaskItem = {
      id: `t-${crypto.randomUUID().slice(0, 8)}`,
      title: input.title.trim(),
      notes: input.notes?.trim() || undefined,
      priority: input.priority ?? "media",
      status: "pendiente",
      agentId: input.agentId || db.agents[0]?.id,
      dueDate: input.dueDate || getTodayKey(),
      dueTime: input.dueTime || undefined,
      createdAt: new Date().toISOString(),
    };
    db.tasks.unshift(item);
    return item;
  });
}

export async function updateTask(
  idOrQuery: string,
  patch: Partial<
    Pick<TaskItem, "title" | "notes" | "priority" | "status" | "agentId" | "dueDate" | "dueTime">
  >
): Promise<TaskItem | null> {
  return mutateDb((db) => {
    const needle = idOrQuery.trim().toLowerCase();
    const task =
      db.tasks.find((t) => t.id === idOrQuery) ||
      db.tasks.find((t) => t.title.toLowerCase().includes(needle));
    if (!task) return null;

    if (patch.title !== undefined) task.title = patch.title.trim();
    if (patch.notes !== undefined) task.notes = patch.notes.trim() || undefined;
    if (patch.priority !== undefined) task.priority = patch.priority;
    if (patch.agentId !== undefined) task.agentId = patch.agentId;
    if (patch.dueDate !== undefined) task.dueDate = patch.dueDate;
    if (patch.dueTime !== undefined) task.dueTime = patch.dueTime;
    if (patch.status !== undefined) {
      task.status = patch.status as TaskStatus;
      task.completedAt = patch.status === "completada" ? new Date().toISOString() : undefined;
    }
    return task;
  });
}

export async function deleteTask(id: string): Promise<boolean> {
  return mutateDb((db) => {
    const before = db.tasks.length;
    db.tasks = db.tasks.filter((t) => t.id !== id);
    return db.tasks.length < before;
  });
}

export async function createHabit(input: {
  title: string;
  category?: HabitItem["category"];
  reminderTime?: string;
}): Promise<HabitItem> {
  return mutateDb((db) => {
    const habit: HabitItem = {
      id: `h-${crypto.randomUUID().slice(0, 8)}`,
      title: input.title.trim(),
      category: input.category ?? "orden",
      reminderTime: input.reminderTime || undefined,
      completedDates: [],
      createdAt: new Date().toISOString(),
    };
    db.habits.push(habit);
    return habit;
  });
}

export async function toggleHabit(
  idOrQuery: string,
  completed?: boolean,
  date = getTodayKey()
): Promise<(HabitItem & { completedToday: boolean; streak: number }) | null> {
  return mutateDb((db) => {
    const needle = idOrQuery.trim().toLowerCase();
    const habit =
      db.habits.find((h) => h.id === idOrQuery) ||
      db.habits.find((h) => h.title.toLowerCase().includes(needle));
    if (!habit) return null;

    const already = habit.completedDates.includes(date);
    const targetState = completed ?? !already;

    if (targetState && !already) {
      habit.completedDates.push(date);
      habit.completedDates.sort();
    } else if (!targetState && already) {
      habit.completedDates = habit.completedDates.filter((d) => d !== date);
    }

    return {
      ...habit,
      completedToday: habit.completedDates.includes(date),
      streak: computeStreak(habit.completedDates, date),
    };
  });
}

export async function deleteHabit(id: string): Promise<boolean> {
  return mutateDb((db) => {
    const before = db.habits.length;
    db.habits = db.habits.filter((h) => h.id !== id);
    return db.habits.length < before;
  });
}

export async function addCheckInLog(input: {
  summary: string;
  source?: "voz" | "texto";
}): Promise<CheckInLog> {
  return mutateDb((db) => {
    const log: CheckInLog = {
      id: `l-${crypto.randomUUID().slice(0, 8)}`,
      date: getTodayKey(),
      summary: input.summary.trim(),
      source: input.source ?? "voz",
      createdAt: new Date().toISOString(),
    };
    db.logs.push(log);
    if (db.logs.length > 100) {
      db.logs = db.logs.slice(-100);
    }
    return log;
  });
}

export async function updateAppSettings(patch: {
  theme?: ThemeMode;
  model?: GeminiEngine;
  thinkingLevel?: ThinkingDepth;
  reminders?: Partial<ReminderSettings>;
}): Promise<{
  theme: ThemeMode;
  model: GeminiEngine;
  thinkingLevel: ThinkingDepth;
  reminders: ReminderSettings;
}> {
  return mutateDb((db) => {
    if (patch.theme === "light" || patch.theme === "dark") {
      db.theme = patch.theme;
    }
    if (patch.model && VALID_MODELS.has(patch.model)) {
      db.model = patch.model;
    }
    if (patch.thinkingLevel && VALID_DEPTHS.has(patch.thinkingLevel)) {
      db.thinkingLevel = patch.thinkingLevel;
    }
    if (patch.reminders) {
      db.reminders = {
        ...db.reminders,
        ...patch.reminders,
      };
    }
    return {
      theme: db.theme,
      model: db.model,
      thinkingLevel: db.thinkingLevel,
      reminders: db.reminders,
    };
  });
}
