export type TaskPriority = "alta" | "media" | "baja";
export type TaskStatus = "pendiente" | "en_progreso" | "completada";
export type ThemeMode = "dark" | "light";
export type AgentAccent = "teal" | "blue" | "emerald" | "cyan";

export type GeminiEngine = "gemini-4-hydrogen" | "gemini-4-carbon" | "gemini-4-neon";
export type ThinkingDepth = "low" | "medium" | "high" | "xhigh";

export type AgentIconId =
  | "sparkles"
  | "wallet"
  | "briefcase"
  | "graduation-cap"
  | "palette"
  | "dumbbell"
  | "code"
  | "calendar"
  | "bookmark"
  | "compass"
  | "target"
  | "lightbulb";

export interface AttachmentPayload {
  name: string;
  mimeType: string;
  dataBase64: string;
  size?: number;
}

export interface AgentProfile {
  id: string;
  name: string;
  roleLabel: string;
  systemPrompt: string;
  icon: AgentIconId;
  pinned: boolean;
  model?: GeminiEngine;
  thinkingLevel?: ThinkingDepth;
  /** @deprecated Kept optional for backward compatibility with older DB records. */
  accent?: AgentAccent;
  createdAt: string;
}

export interface ChatMessageItem {
  id: string;
  role: "user" | "assistant";
  text: string;
  source: "voz" | "texto";
  attachments?: Array<{ name: string; mimeType: string }>;
  createdAt: string;
}

export interface ChatThread {
  id: string;
  agentId: string;
  title: string;
  interactionId?: string;
  updatedAt: string;
  messages: ChatMessageItem[];
}

export interface TaskItem {
  id: string;
  title: string;
  notes?: string;
  priority: TaskPriority;
  status: TaskStatus;
  agentId?: string;
  dueDate?: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  createdAt: string;
  completedAt?: string;
}

export interface HabitItem {
  id: string;
  title: string;
  category: "salud" | "foco" | "desarrollo" | "orden";
  reminderTime?: string; // HH:mm
  completedDates: string[]; // YYYY-MM-DD[]
  createdAt: string;
}

export interface CheckInLog {
  id: string;
  date: string; // YYYY-MM-DD
  summary: string;
  source: "voz" | "texto";
  createdAt: string;
}

export interface ReminderSettings {
  enabled: boolean;
  morningTime: string;
  eveningTime: string;
}

export interface PulsoDatabase {
  theme: ThemeMode;
  model: GeminiEngine;
  thinkingLevel: ThinkingDepth;
  agents: AgentProfile[];
  chats: ChatThread[];
  tasks: TaskItem[];
  habits: HabitItem[];
  logs: CheckInLog[];
  reminders: ReminderSettings;
}

export interface DailyOverview {
  today: string;
  theme: ThemeMode;
  model: GeminiEngine;
  thinkingLevel: ThinkingDepth;
  tasksTotal: number;
  tasksCompleted: number;
  tasksPending: TaskItem[];
  habitsTotal: number;
  habitsCompletedToday: number;
  habits: Array<HabitItem & { completedToday: boolean; streak: number }>;
  recentLogs: CheckInLog[];
  reminders: ReminderSettings;
}
