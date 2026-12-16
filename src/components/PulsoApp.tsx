"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AudioLines,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  ClipboardPaste,
  FileText,
  Flame,
  Image as ImageIcon,
  ListPlus,
  Menu,
  Mic,
  Paperclip,
  Plus,
  Send,
  Sparkles,
  SquarePen,
  Trash2,
  X,
} from "lucide-react";
import { LiveVoiceOverlay } from "@/components/LiveVoiceOverlay";
import { MessageText } from "@/components/MessageText";
import { ScheduleView } from "@/components/ScheduleView";
import { SettingsView } from "@/components/SettingsView";
import {
  SideDrawer,
  type AgentJobState,
  type AppView,
} from "@/components/SideDrawer";
import { AgentIcon } from "@/lib/agent-icons";
import {
  GEMINI_ENGINES,
  THINKING_DEPTH_OPTIONS,
  resolveThinkingLevel,
} from "@/lib/engines";
import {
  connectLiveSession,
  type LiveConnectionHandle,
} from "@/lib/live-client";
import type {
  AgentIconId,
  AgentProfile,
  AttachmentPayload,
  ChatThread,
  DailyOverview,
  GeminiEngine,
  HabitItem,
  TaskItem,
  TaskPriority,
  ThemeMode,
  ThinkingDepth,
} from "@/lib/types";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  source: "voz" | "texto";
  attachments?: Array<{ name: string; mimeType: string }>;
}

interface AgentSessionBucket {
  threadId?: string;
  interactionId?: string;
  messages: ChatMessage[];
}

interface StatePayload {
  overview: DailyOverview;
  tasks: TaskItem[];
  agents: AgentProfile[];
  chats: ChatThread[];
  theme: ThemeMode;
  model: GeminiEngine;
  thinkingLevel: ThinkingDepth;
  hasApiKey: boolean;
}

const CATEGORY_LABEL: Record<HabitItem["category"], string> = {
  salud: "Salud",
  foco: "Foco",
  desarrollo: "Desarrollo",
  orden: "Orden",
};

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
    reader.readAsDataURL(blob);
  });
}

export function PulsoApp() {
  const [view, setView] = useState<AppView>("chat");
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [model, setModel] = useState<GeminiEngine>("gemini-4-hydrogen");
  const [thinkingLevel, setThinkingLevel] = useState<ThinkingDepth>("high");

  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [headerMenuOpen, setHeaderMenuOpen] = useState<boolean>(false);
  const [plusMenuOpen, setPlusMenuOpen] = useState<boolean>(false);
  const [quickAddOpen, setQuickAddOpen] = useState<boolean>(false);
  const [liveOverlayOpen, setLiveOverlayOpen] = useState<boolean>(false);

  const [overview, setOverview] = useState<DailyOverview | null>(null);
  const [allTasks, setAllTasks] = useState<TaskItem[]>([]);
  const [agents, setAgents] = useState<AgentProfile[]>([]);
  const [chats, setChats] = useState<ChatThread[]>([]);
  const [activeAgentId, setActiveAgentId] = useState<string>("agent-pulso");
  const [hasApiKey, setHasApiKey] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);

  // Per-agent multitasking state
  const [sessionsByAgent, setSessionsByAgent] = useState<
    Record<string, AgentSessionBucket>
  >({});
  const sessionsRef = useRef<Record<string, AgentSessionBucket>>({});
  useEffect(() => {
    sessionsRef.current = sessionsByAgent;
  }, [sessionsByAgent]);

  const [agentJobs, setAgentJobs] = useState<Record<string, AgentJobState>>({});
  const [unreadAgents, setUnreadAgents] = useState<Record<string, boolean>>({});
  const [bgBanner, setBgBanner] = useState<{
    agentId: string;
    agentName: string;
  } | null>(null);

  const activeAgentRef = useRef<string>(activeAgentId);
  useEffect(() => {
    activeAgentRef.current = activeAgentId;
  }, [activeAgentId]);

  // Voice live state
  const [voiceState, setVoiceState] = useState<"idle" | "connecting" | "live">("idle");
  const [muted, setMuted] = useState<boolean>(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [liveUserDraft, setLiveUserDraft] = useState<string>("");
  const [liveAgentDraft, setLiveAgentDraft] = useState<string>("");
  const liveHandleRef = useRef<LiveConnectionHandle | null>(null);

  // Chat input & attachments
  const [chatInput, setChatInput] = useState<string>("");
  const [attachments, setAttachments] = useState<AttachmentPayload[]>([]);
  const [clipboardSuggestion, setClipboardSuggestion] =
    useState<AttachmentPayload | null>(null);
  const lastClipboardSigRef = useRef<string>("");
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  // Quick Task & Habit forms
  const [newTaskTitle, setNewTaskTitle] = useState<string>("");
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>("media");
  const [newTaskTime, setNewTaskTime] = useState<string>("");
  const [newHabitTitle, setNewHabitTitle] = useState<string>("");
  const [newHabitCategory, setNewHabitCategory] =
    useState<HabitItem["category"]>("desarrollo");

  // Notification permission
  const [notifPermission, setNotifPermission] = useState<string>("default");

  const applyThemeDom = useCallback((mode: ThemeMode) => {
    setTheme(mode);
    document.documentElement.setAttribute("data-theme", mode);
    try {
      localStorage.setItem("pulso-theme", mode);
    } catch {
      // ignore
    }
  }, []);

  const refreshState = useCallback(async () => {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as Partial<StatePayload>;
      if (data.overview) setOverview(data.overview);
      if (Array.isArray(data.tasks)) setAllTasks(data.tasks);
      if (Array.isArray(data.agents)) {
        setAgents(data.agents);
        setActiveAgentId((prev) =>
          data.agents!.some((a) => a.id === prev)
            ? prev
            : data.agents![0]?.id ?? "agent-pulso"
        );
      }
      if (Array.isArray(data.chats)) setChats(data.chats);
      if (typeof data.hasApiKey === "boolean") setHasApiKey(data.hasApiKey);
      if (data.theme === "light" || data.theme === "dark") applyThemeDom(data.theme);
      if (data.model) setModel(data.model);
      if (data.thinkingLevel) setThinkingLevel(data.thinkingLevel);
    } finally {
      setLoading(false);
    }
  }, [applyThemeDom]);

  useEffect(() => {
    try {
      const cachedTheme = localStorage.getItem("pulso-theme");
      if (cachedTheme === "light" || cachedTheme === "dark") {
        applyThemeDom(cachedTheme);
      }
    } catch {
      // ignore
    }
    void refreshState();
    if (typeof Notification !== "undefined") {
      setNotifPermission(Notification.permission);
    }
  }, [applyThemeDom, refreshState]);

  const activeBucket = sessionsByAgent[activeAgentId] ?? { messages: [] };
  const activeMessages = activeBucket.messages;
  const activeAgentBusy = agentJobs[activeAgentId]?.status === "running";

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeMessages.length, activeAgentBusy, activeAgentId]);

  const activeAgent = useMemo(
    () => agents.find((a) => a.id === activeAgentId) ?? agents[0],
    [agents, activeAgentId]
  );

  // Detect screenshots / images in clipboard on focus or paste
  const checkClipboardForImage = useCallback(async (showErrorIfEmpty = false) => {
    if (
      typeof navigator === "undefined" ||
      !navigator.clipboard ||
      typeof navigator.clipboard.read !== "function"
    ) {
      return;
    }
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imageType = item.types.find((t) => t.startsWith("image/"));
        if (imageType) {
          const blob = await item.getType(imageType);
          const base64 = await blobToBase64(blob);
          const sig = `${imageType}:${blob.size}:${base64.slice(0, 32)}`;
          if (!showErrorIfEmpty && sig === lastClipboardSigRef.current) return;
          lastClipboardSigRef.current = sig;
          const payload: AttachmentPayload = {
            name: `captura-${new Date().toLocaleTimeString("es-AR", {
              hour: "2-digit",
              minute: "2-digit",
            }).replace(":", "-")}.png`,
            mimeType: imageType,
            dataBase64: base64,
            size: blob.size,
          };
          if (showErrorIfEmpty) {
            setAttachments((prev) => [...prev, payload]);
          } else {
            setClipboardSuggestion(payload);
          }
          return;
        }
      }
    } catch {
      // Clipboard read requires user gesture or permission — silently ignore on focus
    }
  }, []);

  useEffect(() => {
    const onFocus = () => {
      void checkClipboardForImage(false);
    };
    const onPaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (!file) continue;
          const base64 = await blobToBase64(file);
          setAttachments((prev) => [
            ...prev,
            {
              name: file.name || "captura.png",
              mimeType: file.type || "image/png",
              dataBase64: base64,
              size: file.size,
            },
          ]);
        }
      }
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("paste", onPaste);
    };
  }, [checkClipboardForImage]);

  const handleFileSelection = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const next: AttachmentPayload[] = [];
    for (const file of Array.from(fileList).slice(0, 4)) {
      const base64 = await blobToBase64(file);
      next.push({
        name: file.name,
        mimeType: file.type || "application/octet-stream",
        dataBase64: base64,
        size: file.size,
      });
    }
    setAttachments((prev) => [...prev, ...next]);
    setPlusMenuOpen(false);
  };

  const appendAgentMessage = useCallback(
    (agentId: string, msg: ChatMessage) => {
      setSessionsByAgent((prev) => {
        const current = prev[agentId] ?? { messages: [] };
        return {
          ...prev,
          [agentId]: {
            ...current,
            messages: [...current.messages.slice(-40), msg],
          },
        };
      });
    },
    []
  );

  const persistVoiceTurn = useCallback(
    async (agentId: string, role: "user" | "assistant", text: string) => {
      const clean = text.trim();
      if (!clean) return;
      try {
        const existingThreadId = sessionsRef.current[agentId]?.threadId;
        const res = await fetch("/api/chats", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            threadId: existingThreadId,
            agentId,
            messages: [{ role, text: clean, source: "voz" }],
          }),
        });
        if (res.ok) {
          const payload = (await res.json()) as { thread: ChatThread };
          setSessionsByAgent((prev) => ({
            ...prev,
            [agentId]: {
              ...(prev[agentId] ?? { messages: [] }),
              threadId: payload.thread.id,
            },
          }));
          void refreshState();
        }
      } catch {
        // ignore persistence errors during live call
      }
    },
    [refreshState]
  );

  const stopVoiceSession = useCallback(async () => {
    if (liveHandleRef.current) {
      await liveHandleRef.current.disconnect().catch(() => undefined);
      liveHandleRef.current = null;
    }
    setLiveUserDraft("");
    setLiveAgentDraft("");
    setMuted(false);
    setVoiceState("idle");
  }, []);

  useEffect(() => {
    return () => {
      void stopVoiceSession();
    };
  }, [stopVoiceSession]);

  const startVoiceSession = async () => {
    const targetAgentId = activeAgentId;
    setLiveOverlayOpen(true);
    if (voiceState !== "idle") return;

    setVoiceError(null);
    setVoiceState("connecting");

    try {
      const handle = await connectLiveSession({
        agentId: targetAgentId,
        handlers: {
          onOpen: () => setVoiceState("live"),
          onUserDraft: (text) => setLiveUserDraft(text),
          onAgentDraft: (text) => setLiveAgentDraft(text),
          onUserTurn: (text) => {
            appendAgentMessage(targetAgentId, {
              id: `${Date.now()}-u`,
              role: "user",
              text: text.trim(),
              source: "voz",
            });
            void persistVoiceTurn(targetAgentId, "user", text);
          },
          onAgentTurn: (text) => {
            appendAgentMessage(targetAgentId, {
              id: `${Date.now()}-a`,
              role: "assistant",
              text: text.trim(),
              source: "voz",
            });
            void persistVoiceTurn(targetAgentId, "assistant", text);
          },
          onToolCalls: async (calls) => {
            const execRes = await fetch("/api/tools/execute", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ calls, agentId: targetAgentId }),
            });
            if (!execRes.ok) return [];
            const payload = (await execRes.json()) as {
              responses: Array<{
                id?: string;
                name: string;
                response: Record<string, unknown>;
              }>;
              overview: DailyOverview;
            };
            setOverview(payload.overview);
            void refreshState();
            return payload.responses;
          },
          onError: (msg) => setVoiceError(msg),
          onClose: () => {
            liveHandleRef.current = null;
            setVoiceState("idle");
          },
        },
      });
      liveHandleRef.current = handle;
      setVoiceState("live");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "No se pudo abrir el micrófono.";
      setVoiceError(msg);
      await stopVoiceSession();
    }
  };

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      liveHandleRef.current?.setMuted(next);
      return next;
    });
  };

  const closeLiveOverlay = async () => {
    await stopVoiceSession();
    setLiveOverlayOpen(false);
  };

  // True parallel multi-agent dispatch
  const sendTextMessage = async (textToSend?: string) => {
    const targetAgentId = activeAgentId;
    const targetAgentName =
      agents.find((a) => a.id === targetAgentId)?.name ?? "Pulso";
    const clean = (textToSend ?? chatInput).trim();
    const outgoingAttachments = textToSend ? [] : attachments;

    if (!clean && outgoingAttachments.length === 0) return;

    if (!textToSend) {
      setChatInput("");
      setAttachments([]);
      setClipboardSuggestion(null);
    }

    const bucket = sessionsRef.current[targetAgentId] ?? { messages: [] };
    appendAgentMessage(targetAgentId, {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: "user",
      text:
        clean ||
        `Adjuntó ${outgoingAttachments.map((a) => a.name).join(", ")}`,
      source: "texto",
      attachments: outgoingAttachments.map((a) => ({
        name: a.name,
        mimeType: a.mimeType,
      })),
    });

    setAgentJobs((prev) => ({
      ...prev,
      [targetAgentId]: {
        status: "running",
        label: clean.slice(0, 40) || "Procesando...",
      },
    }));

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: clean,
          agentId: targetAgentId,
          threadId: bucket.threadId,
          previousInteractionId: bucket.interactionId,
          model,
          thinkingLevel: resolveThinkingLevel(model, thinkingLevel),
          attachments: outgoingAttachments,
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        interactionId?: string;
        thread?: ChatThread;
        chats?: ChatThread[];
        overview?: DailyOverview;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Error al responder.");
      }

      setSessionsByAgent((prev) => {
        const cur = prev[targetAgentId] ?? { messages: [] };
        return {
          ...prev,
          [targetAgentId]: {
            ...cur,
            threadId: data.thread?.id ?? cur.threadId,
            interactionId: data.interactionId ?? cur.interactionId,
            messages: [
              ...cur.messages.slice(-40),
              {
                id: `${Date.now()}-r`,
                role: "assistant",
                text: data.reply ?? "Listo.",
                source: "texto",
              },
            ],
          },
        };
      });

      if (Array.isArray(data.chats)) setChats(data.chats);
      if (data.overview) {
        setOverview(data.overview);
        void refreshState();
      }

      setAgentJobs((prev) => ({
        ...prev,
        [targetAgentId]: { status: "done", label: "Completado" },
      }));

      if (activeAgentRef.current !== targetAgentId) {
        setUnreadAgents((prev) => ({ ...prev, [targetAgentId]: true }));
        setBgBanner({ agentId: targetAgentId, agentName: targetAgentName });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error de red.";
      appendAgentMessage(targetAgentId, {
        id: `${Date.now()}-err`,
        role: "assistant",
        text: `No pude procesar eso: ${msg}`,
        source: "texto",
      });
      setAgentJobs((prev) => ({
        ...prev,
        [targetAgentId]: { status: "error", label: "Error" },
      }));
    }
  };

  const handleSelectAgent = (agentId: string) => {
    setActiveAgentId(agentId);
    setUnreadAgents((prev) => {
      const copy = { ...prev };
      delete copy[agentId];
      return copy;
    });
    if (bgBanner?.agentId === agentId) setBgBanner(null);
    setHeaderMenuOpen(false);
  };

  const handleNewChat = (agentId = activeAgentId) => {
    setActiveAgentId(agentId);
    setSessionsByAgent((prev) => ({
      ...prev,
      [agentId]: { messages: [] },
    }));
    setView("chat");
    setHeaderMenuOpen(false);
  };

  const handleSelectThread = (thread: ChatThread) => {
    setActiveAgentId(thread.agentId);
    setSessionsByAgent((prev) => ({
      ...prev,
      [thread.agentId]: {
        threadId: thread.id,
        interactionId: thread.interactionId,
        messages: thread.messages.map((m) => ({
          id: m.id,
          role: m.role,
          text: m.text,
          source: m.source,
          attachments: m.attachments,
        })),
      },
    }));
    setUnreadAgents((prev) => {
      const copy = { ...prev };
      delete copy[thread.agentId];
      return copy;
    });
    setView("chat");
  };

  const handleDeleteThread = async (threadId: string) => {
    await fetch(`/api/chats?id=${encodeURIComponent(threadId)}`, { method: "DELETE" });
    setSessionsByAgent((prev) => {
      const next = { ...prev };
      for (const [k, b] of Object.entries(next)) {
        if (b.threadId === threadId) {
          next[k] = { messages: [] };
        }
      }
      return next;
    });
    await refreshState();
  };

  const handleCreateAgent = async (input: {
    name: string;
    roleLabel: string;
    systemPrompt?: string;
    icon: AgentIconId;
  }) => {
    const res = await fetch("/api/agents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (res.ok) {
      const payload = (await res.json()) as { agent: AgentProfile };
      await refreshState();
      handleSelectAgent(payload.agent.id);
    }
  };

  const handleUpdateAgent = async (
    id: string,
    patch: Partial<
      Pick<AgentProfile, "name" | "roleLabel" | "systemPrompt" | "icon" | "pinned">
    >
  ) => {
    await fetch("/api/agents", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    await refreshState();
  };

  const handleDeleteAgent = async (id: string) => {
    await fetch(`/api/agents?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await refreshState();
  };

  const handleChangeTheme = async (mode: ThemeMode) => {
    applyThemeDom(mode);
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theme: mode }),
    });
  };

  const handleChangeEngine = async (
    nextModel: GeminiEngine,
    nextDepth: ThinkingDepth
  ) => {
    const resolved = resolveThinkingLevel(nextModel, nextDepth);
    setModel(nextModel);
    setThinkingLevel(resolved);
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: nextModel, thinkingLevel: resolved }),
    });
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTaskTitle,
        priority: newTaskPriority,
        agentId: activeAgentId,
        dueTime: newTaskTime || undefined,
      }),
    });
    if (res.ok) {
      setNewTaskTitle("");
      setNewTaskTime("");
      setQuickAddOpen(false);
      await refreshState();
    }
  };

  const handleCreateScheduledTask = async (input: {
    title: string;
    dueDate: string;
    dueTime: string;
    priority: TaskPriority;
    agentId: string;
  }) => {
    await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    await refreshState();
  };

  const handleAssignTaskTime = async (
    taskId: string,
    dueDate: string,
    dueTime: string
  ) => {
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: taskId, dueDate, dueTime }),
    });
    await refreshState();
  };

  const handleToggleTask = async (task: TaskItem) => {
    const nextStatus = task.status === "completada" ? "pendiente" : "completada";
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: task.id, status: nextStatus }),
    });
    await refreshState();
  };

  const handleDeleteTask = async (id: string) => {
    await fetch(`/api/tasks?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await refreshState();
  };

  const handleAddHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitTitle.trim()) return;
    const res = await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newHabitTitle,
        category: newHabitCategory,
      }),
    });
    if (res.ok) {
      setNewHabitTitle("");
      await refreshState();
    }
  };

  const handleToggleHabit = async (habitId: string, completedToday: boolean) => {
    await fetch("/api/habits", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: habitId, completed: !completedToday }),
    });
    await refreshState();
  };

  const handleDeleteHabit = async (id: string) => {
    await fetch(`/api/habits?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await refreshState();
  };

  const requestBrowserNotifications = async () => {
    if (typeof Notification === "undefined") return;
    const result = await Notification.requestPermission();
    setNotifPermission(result);
    if (result === "granted") {
      new Notification("Pulso activado", {
        body: "Te voy a recordar tus bloques y hábitos del día.",
      });
    }
  };

  const pendingTasks = useMemo(
    () => allTasks.filter((t) => t.status !== "completada"),
    [allTasks]
  );
  const completedTasks = useMemo(
    () => allTasks.filter((t) => t.status === "completada"),
    [allTasks]
  );

  const anyRunningOther = Object.entries(agentJobs).some(
    ([id, job]) => id !== activeAgentId && job.status === "running"
  );
  const anyUnreadOther = Object.entries(unreadAgents).some(
    ([id, u]) => id !== activeAgentId && u
  );

  const engineMeta =
    GEMINI_ENGINES.find((e) => e.id === model) ?? GEMINI_ENGINES[0];
  const depthMeta =
    THINKING_DEPTH_OPTIONS.find((d) => d.id === thinkingLevel) ??
    THINKING_DEPTH_OPTIONS[2];

  const viewTitle =
    view === "schedule"
      ? "Cronograma"
      : view === "tasks"
        ? "Tareas y Hábitos"
        : view === "settings"
          ? "Configuración"
          : activeAgent?.name ?? "Pulso";

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Hidden File Inputs */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleFileSelection(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={docInputRef}
        type="file"
        accept=".pdf,.csv,.txt,.md,.json,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleFileSelection(e.target.files);
          e.target.value = "";
        }}
      />

      {/* Floating Left Liquid Glass Bubble Panel */}
      <SideDrawer
        open={drawerOpen}
        activeView={view}
        activeAgentId={activeAgentId}
        activeThreadId={activeBucket.threadId}
        agents={agents}
        chats={chats}
        overview={overview}
        hasApiKey={hasApiKey}
        agentJobs={agentJobs}
        unreadAgents={unreadAgents}
        onClose={() => setDrawerOpen(false)}
        onSelectView={setView}
        onSelectAgent={handleSelectAgent}
        onNewChat={handleNewChat}
        onSelectThread={handleSelectThread}
        onDeleteThread={(id) => void handleDeleteThread(id)}
        onCreateAgent={handleCreateAgent}
        onUpdateAgent={handleUpdateAgent}
      />

      {/* Full-Screen Cosmic Tide Live Mode */}
      <LiveVoiceOverlay
        open={liveOverlayOpen}
        theme={theme}
        agentName={activeAgent?.name ?? "Pulso"}
        voiceState={voiceState}
        muted={muted}
        liveUserDraft={liveUserDraft}
        liveAgentDraft={liveAgentDraft}
        voiceError={voiceError}
        onToggleMute={toggleMute}
        onClose={() => void closeLiveOverlay()}
      />

      {/* Minimal Top Bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between bg-[var(--bg-canvas)]/85 px-3 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="liquid-glass-pill relative flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-secondary)]"
          aria-label="Abrir menú"
        >
          <Menu className="h-4.5 w-4.5" />
          {(anyRunningOther || anyUnreadOther) && (
            <span
              className={`absolute right-2 top-2 h-1.5 w-1.5 rounded-full ${
                anyRunningOther ? "animate-pulse" : ""
              }`}
              style={{
                backgroundColor: anyRunningOther
                  ? "var(--semantic-blue)"
                  : "var(--semantic-green)",
              }}
            />
          )}
        </button>

        {/* Center Agent & Engine Pill */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              if (view !== "chat") {
                setView("chat");
              } else {
                setHeaderMenuOpen((o) => !o);
              }
            }}
            className="liquid-glass-pill flex items-center gap-2 rounded-full px-3.5 py-1.5"
          >
            {view === "chat" && (
              <AgentIcon
                name={activeAgent?.icon}
                className="h-3.5 w-3.5 text-[var(--text-secondary)]"
              />
            )}
            <span className="text-sm font-medium tracking-tight">
              {viewTitle}
            </span>
            {view === "chat" && (
              <>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {engineMeta.name}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[var(--text-muted)] transition-transform duration-200 ${
                    headerMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </>
            )}
          </button>

          {headerMenuOpen && view === "chat" && (
            <>
              <div
                className="fixed inset-0 z-20"
                onClick={() => setHeaderMenuOpen(false)}
              />
              <div className="liquid-glass-popover absolute left-1/2 top-12 z-30 w-72 -translate-x-1/2 rounded-3xl p-2.5 animate-dropdown">
                <p className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Motor Gemini 4
                </p>
                <div className="mb-2 grid grid-cols-3 gap-1">
                  {GEMINI_ENGINES.map((eng) => {
                    const active = eng.id === model;
                    return (
                      <button
                        key={eng.id}
                        type="button"
                        onClick={() => void handleChangeEngine(eng.id, thinkingLevel)}
                        className={`rounded-2xl px-2 py-2 text-center text-xs transition ${
                          active
                            ? "bg-[var(--bg-selected)] font-medium text-[var(--text-primary)]"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-selected)]/60"
                        }`}
                      >
                        {eng.name}
                      </button>
                    );
                  })}
                </div>

                <p className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Pensamiento ({depthMeta.label})
                </p>
                <div className="mb-2.5 grid grid-cols-4 gap-1">
                  {THINKING_DEPTH_OPTIONS.map((opt) => {
                    const disabled =
                      opt.id === "xhigh" && !engineMeta.supportsXHigh;
                    const active = thinkingLevel === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => void handleChangeEngine(model, opt.id)}
                        className={`rounded-xl px-1.5 py-1.5 text-[11px] transition ${
                          active
                            ? "bg-[var(--bg-selected)] font-medium text-[var(--text-primary)]"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-selected)]/60"
                        } disabled:opacity-35`}
                      >
                        {opt.id === "medium"
                          ? "Med"
                          : opt.id === "xhigh"
                            ? "XHigh"
                            : opt.label}
                      </button>
                    );
                  })}
                </div>

                <div className="border-t border-[var(--border-subtle)] pt-2">
                  <p className="px-2.5 pb-1 text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    Cambiar de agente
                  </p>
                  <div className="flex flex-col gap-0.5">
                    {agents.map((agent) => {
                      const selected = agent.id === activeAgentId;
                      return (
                        <button
                          key={agent.id}
                          type="button"
                          onClick={() => handleSelectAgent(agent.id)}
                          className={`flex items-center justify-between rounded-2xl px-2.5 py-2 text-left text-xs transition ${
                            selected
                              ? "bg-[var(--bg-selected)]"
                              : "hover:bg-[var(--bg-selected)]/60"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <AgentIcon
                              name={agent.icon}
                              className="h-3.5 w-3.5 text-[var(--text-secondary)]"
                            />
                            <span>{agent.name}</span>
                          </span>
                          {selected && (
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: "var(--semantic-blue)" }}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right Top Action */}
        <div className="flex items-center">
          {view !== "schedule" ? (
            <button
              type="button"
              onClick={() => setView("schedule")}
              className="liquid-glass-pill flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-secondary)]"
              aria-label="Abrir cronograma"
            >
              <CalendarDays className="h-4.5 w-4.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNewChat(activeAgentId)}
              className="liquid-glass-pill flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-secondary)]"
              aria-label="Volver al chat"
            >
              <SquarePen className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {/* Background Multitasking Completion Pill */}
      {bgBanner && (
        <div className="sticky top-15 z-20 mx-auto px-4 pt-1 animate-dropdown">
          <button
            type="button"
            onClick={() => {
              handleSelectAgent(bgBanner.agentId);
              setView("chat");
            }}
            className="liquid-glass-pill flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs"
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: "var(--semantic-green)" }}
            />
            <span>{bgBanner.agentName} terminó · Abrir</span>
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto px-4 pt-2">
        {!hasApiKey && (
          <div className="liquid-glass mb-3 rounded-2xl p-3 text-xs text-[var(--text-secondary)] animate-fade-up">
            Falta <code>GEMINI_API_KEY</code> en <code>.env.local</code>.
          </div>
        )}

        {view === "chat" && (
          <section className="flex min-h-[calc(100dvh-10rem)] flex-col pb-40">
            {activeMessages.length === 0 ? (
              <div className="flex flex-1 flex-col justify-center gap-7 py-6 animate-fade-up">
                <div className="px-2">
                  <div className="liquid-glass-pill inline-flex h-10 w-10 items-center justify-center rounded-2xl">
                    <AgentIcon
                      name={activeAgent?.icon}
                      className="h-4.5 w-4.5 text-[var(--text-primary)]"
                    />
                  </div>
                  <h1 className="mt-4 text-[25px] font-normal leading-snug tracking-tight text-[var(--text-primary)]">
                    Hola, soy {activeAgent?.name ?? "Pulso"}
                  </h1>
                  <p className="mt-1 text-sm font-normal text-[var(--text-secondary)]">
                    {activeAgent?.roleLabel ?? "¿En qué te ayudo hoy?"}
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  {[
                    `¿Qué tengo pendiente hoy con ${activeAgent?.name ?? "Pulso"}?`,
                    "Te cuento lo que ya hice para registrarlo",
                    "Armame bloques horarios en el cronograma",
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendTextMessage(prompt)}
                      className="rounded-2xl bg-[var(--bg-surface)] px-4 py-3.5 text-left text-[13.5px] font-normal text-[var(--text-secondary)] transition active:scale-[0.99] hover:bg-[var(--bg-selected)] hover:text-[var(--text-primary)]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-5 pt-2">
                {activeMessages.map((m) =>
                  m.role === "user" ? (
                    <div
                      key={m.id}
                      className="max-w-[85%] self-end rounded-3xl rounded-br-md bg-[var(--bg-user-bubble)] px-4 py-2.5 text-[15px] font-normal leading-relaxed text-[var(--text-primary)] animate-fade-up"
                    >
                      {m.attachments && m.attachments.length > 0 && (
                        <div className="mb-1.5 flex flex-wrap gap-1.5">
                          {m.attachments.map((att, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface)]/70 px-2.5 py-0.5 text-[11px] text-[var(--text-secondary)]"
                            >
                              <Paperclip className="h-3 w-3" />
                              {att.name}
                            </span>
                          ))}
                        </div>
                      )}
                      <p>{m.text}</p>
                    </div>
                  ) : (
                    <div
                      key={m.id}
                      className="flex items-start gap-3 self-start pr-1 animate-fade-up"
                    >
                      <div className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface)]">
                        <AgentIcon
                          name={activeAgent?.icon}
                          className="h-3.5 w-3.5 text-[var(--text-secondary)]"
                        />
                      </div>
                      <MessageText text={m.text} showCopy />
                    </div>
                  )
                )}

                {activeAgentBusy && (
                  <div className="flex items-center gap-2.5 self-start animate-fade-up">
                    <span
                      className="h-2 w-2 animate-pulse rounded-full"
                      style={{ backgroundColor: "var(--semantic-blue)" }}
                    />
                    <span className="text-xs text-[var(--text-muted)]">
                      {activeAgent?.name ?? "Pulso"} está trabajando ({engineMeta.name} ·{" "}
                      {depthMeta.label})... Podés cambiar de agente mientras tanto.
                    </span>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
            )}
          </section>
        )}

        {view === "schedule" && (
          <ScheduleView
            today={overview?.today ?? new Date().toISOString().slice(0, 10)}
            tasks={allTasks}
            habits={overview?.habits ?? []}
            agents={agents}
            activeAgentId={activeAgentId}
            onToggleTask={handleToggleTask}
            onCreateScheduledTask={handleCreateScheduledTask}
            onAssignTaskTime={handleAssignTaskTime}
          />
        )}

        {view === "tasks" && (
          <section className="flex flex-col gap-5 pb-36 animate-fade-up">
            <form
              onSubmit={handleAddTask}
              className="liquid-glass flex flex-col gap-2.5 rounded-3xl p-4"
            >
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder={`Nueva tarea para ${activeAgent?.name ?? "Pulso"}...`}
                className="w-full rounded-2xl bg-[var(--bg-canvas)]/60 px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <select
                  value={newTaskPriority}
                  onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
                  className="rounded-xl bg-[var(--bg-canvas)]/60 px-3 py-2 text-xs text-[var(--text-primary)]"
                >
                  <option value="alta">Alta</option>
                  <option value="media">Media</option>
                  <option value="baja">Baja</option>
                </select>
                <input
                  type="time"
                  value={newTaskTime}
                  onChange={(e) => setNewTaskTime(e.target.value)}
                  className="rounded-xl bg-[var(--bg-canvas)]/60 px-2.5 py-2 font-mono text-xs text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  className="liquid-glass-pill ml-auto inline-flex items-center gap-1 px-4 py-2 text-xs font-medium"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Agregar
                </button>
              </div>
            </form>

            <div className="flex flex-col gap-2">
              <h2 className="px-1 text-xs font-medium text-[var(--text-muted)]">
                Pendientes ({pendingTasks.length})
              </h2>
              {loading ? (
                <p className="px-1 text-sm text-[var(--text-muted)]">Cargando...</p>
              ) : pendingTasks.length === 0 ? (
                <div className="rounded-3xl bg-[var(--bg-surface)] p-5 text-center text-sm text-[var(--text-secondary)]">
                  Tenés todo al día.
                </div>
              ) : (
                pendingTasks.map((task) => {
                  const agent = agents.find((a) => a.id === task.agentId);
                  return (
                    <div
                      key={task.id}
                      className="flex items-start gap-3 rounded-2xl bg-[var(--bg-surface)] p-3.5"
                    >
                      <button
                        type="button"
                        onClick={() => void handleToggleTask(task)}
                        className="mt-0.5 text-[var(--text-muted)] transition hover:text-[var(--semantic-green)]"
                        aria-label="Completar tarea"
                      >
                        <Circle className="h-5 w-5" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-normal text-[var(--text-primary)]">
                          {task.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                          <span>{agent?.name ?? "Pulso"}</span>
                          <span>·</span>
                          <span>{task.priority}</span>
                          {task.dueTime && (
                            <>
                              <span>·</span>
                              <span className="font-mono">{task.dueTime}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteTask(task.id)}
                        className="text-[var(--text-muted)] hover:text-[var(--semantic-red)]"
                        aria-label="Eliminar tarea"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex flex-col gap-2.5">
              <h2 className="px-1 text-xs font-medium text-[var(--text-muted)]">
                Hábitos diarios
              </h2>

              <form
                onSubmit={handleAddHabit}
                className="flex items-center gap-2 rounded-2xl bg-[var(--bg-surface)] p-2.5"
              >
                <input
                  type="text"
                  value={newHabitTitle}
                  onChange={(e) => setNewHabitTitle(e.target.value)}
                  placeholder="Nuevo hábito diario..."
                  className="min-w-0 flex-1 bg-transparent px-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
                <select
                  value={newHabitCategory}
                  onChange={(e) =>
                    setNewHabitCategory(e.target.value as HabitItem["category"])
                  }
                  className="rounded-xl bg-[var(--bg-canvas)]/60 px-2 py-1.5 text-[11px] text-[var(--text-primary)]"
                >
                  <option value="desarrollo">Desarrollo</option>
                  <option value="foco">Foco</option>
                  <option value="salud">Salud</option>
                  <option value="orden">Orden</option>
                </select>
                <button
                  type="submit"
                  className="liquid-glass-pill px-3 py-1.5 text-xs font-medium"
                >
                  Sumar
                </button>
              </form>

              {(overview?.habits ?? []).map((habit) => (
                <div
                  key={habit.id}
                  className="flex items-center gap-3 rounded-2xl bg-[var(--bg-surface)] p-3.5"
                >
                  <button
                    type="button"
                    onClick={() => void handleToggleHabit(habit.id, habit.completedToday)}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition active:scale-90 ${
                      habit.completedToday
                        ? "border-[var(--semantic-green)] bg-[var(--semantic-green)] text-white"
                        : "border-[var(--text-muted)] text-transparent"
                    }`}
                    aria-label="Marcar hábito"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-[var(--text-primary)]">{habit.title}</p>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                      <span>{CATEGORY_LABEL[habit.category]}</span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Flame className="h-3 w-3" />
                        {habit.streak}d
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteHabit(habit.id)}
                    className="text-[var(--text-muted)] hover:text-[var(--semantic-red)]"
                    aria-label="Eliminar hábito"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            {completedTasks.length > 0 && (
              <div className="flex flex-col gap-2">
                <h2 className="px-1 text-xs font-medium text-[var(--text-muted)]">
                  Completadas ({completedTasks.length})
                </h2>
                {completedTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center gap-3 rounded-2xl bg-[var(--bg-surface)] p-3 opacity-60"
                  >
                    <button
                      type="button"
                      onClick={() => void handleToggleTask(task)}
                      className="text-[var(--semantic-green)]"
                    >
                      <CheckCircle2 className="h-5 w-5" />
                    </button>
                    <span className="flex-1 text-sm text-[var(--text-secondary)] line-through">
                      {task.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteTask(task.id)}
                      className="text-[var(--text-muted)] hover:text-[var(--semantic-red)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {view === "settings" && (
          <SettingsView
            theme={theme}
            model={model}
            thinkingLevel={thinkingLevel}
            agents={agents}
            notifPermission={notifPermission}
            onChangeTheme={handleChangeTheme}
            onChangeEngine={handleChangeEngine}
            onUpdateAgent={handleUpdateAgent}
            onCreateAgent={handleCreateAgent}
            onDeleteAgent={handleDeleteAgent}
            onRequestNotifications={() => void requestBrowserNotifications()}
          />
        )}
      </main>

      {/* Quick-Add Sheet */}
      {quickAddOpen && (
        <div className="fixed inset-0 z-40 mx-auto flex max-w-md items-end bg-black/35 backdrop-blur-sm">
          <div className="liquid-glass w-full rounded-t-[30px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] animate-fade-up">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-medium">
                Sumar tarea a {activeAgent?.name ?? "Pulso"}
              </p>
              <button
                type="button"
                onClick={() => setQuickAddOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddTask} className="flex flex-col gap-3">
              <input
                type="text"
                autoFocus
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="¿Qué pendiente querés agendar?"
                className="w-full rounded-2xl bg-[var(--bg-canvas)]/65 px-3.5 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <select
                  value={newTaskPriority}
                  onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
                  className="rounded-xl bg-[var(--bg-canvas)]/65 px-3 py-2 text-xs text-[var(--text-primary)]"
                >
                  <option value="alta">Alta</option>
                  <option value="media">Media</option>
                  <option value="baja">Baja</option>
                </select>
                <input
                  type="time"
                  value={newTaskTime}
                  onChange={(e) => setNewTaskTime(e.target.value)}
                  className="rounded-xl bg-[var(--bg-canvas)]/65 px-2.5 py-2 font-mono text-xs text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  className="liquid-glass-pill ml-auto px-4 py-2 text-xs font-medium"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bottom Floating Liquid Glass Pill Composer */}
      <div className="fixed bottom-0 left-0 right-0 z-30 mx-auto max-w-md px-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-4">
        <div
          className="composer-aura pointer-events-none absolute inset-x-4 bottom-1 top-1 rounded-full"
          aria-hidden="true"
        />

        {/* Clipboard Screenshot Auto-Suggestion Chip */}
        {clipboardSuggestion && (
          <div className="relative mb-2 flex justify-center animate-dropdown">
            <div className="liquid-glass-pill flex items-center gap-2 rounded-full px-3 py-1.5 text-xs">
              <ImageIcon className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              <button
                type="button"
                onClick={() => {
                  setAttachments((prev) => [...prev, clipboardSuggestion]);
                  setClipboardSuggestion(null);
                }}
                className="font-medium text-[var(--text-primary)]"
              >
                ¿Subir captura reciente?
              </button>
              <button
                type="button"
                onClick={() => setClipboardSuggestion(null)}
                className="text-[var(--text-muted)]"
                aria-label="Descartar"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Attached Files Preview Chips */}
        {attachments.length > 0 && (
          <div className="relative mb-2 flex flex-wrap gap-1.5 px-2">
            {attachments.map((att, idx) => (
              <span
                key={`${att.name}-${idx}`}
                className="liquid-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs"
              >
                {att.mimeType.startsWith("image/") ? (
                  <ImageIcon className="h-3 w-3 text-[var(--text-secondary)]" />
                ) : (
                  <FileText className="h-3 w-3 text-[var(--text-secondary)]" />
                )}
                <span className="max-w-[140px] truncate">{att.name}</span>
                <button
                  type="button"
                  onClick={() =>
                    setAttachments((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="text-[var(--text-muted)] hover:text-[var(--semantic-red)]"
                  aria-label="Quitar adjunto"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* + Action Liquid Glass Menu */}
        {plusMenuOpen && (
          <>
            <div
              className="fixed inset-0 z-20"
              onClick={() => setPlusMenuOpen(false)}
            />
            <div className="liquid-glass-popover relative z-30 mb-2 w-64 rounded-3xl p-2 animate-dropdown">
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-selected)]"
              >
                <ImageIcon className="h-4 w-4 text-[var(--text-secondary)]" />
                <span>Subir imagen o captura</span>
              </button>
              <button
                type="button"
                onClick={() => docInputRef.current?.click()}
                className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-selected)]"
              >
                <FileText className="h-4 w-4 text-[var(--text-secondary)]" />
                <span>Subir documento (PDF, CSV, TXT)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlusMenuOpen(false);
                  void checkClipboardForImage(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-selected)]"
              >
                <ClipboardPaste className="h-4 w-4 text-[var(--text-secondary)]" />
                <span>Pegar captura del portapapeles</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlusMenuOpen(false);
                  setQuickAddOpen(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-selected)]"
              >
                <ListPlus className="h-4 w-4 text-[var(--text-secondary)]" />
                <span>Nueva tarea rápida</span>
              </button>
            </div>
          </>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (view !== "chat") setView("chat");
            void sendTextMessage();
          }}
          className="liquid-glass-pill relative flex items-center gap-1 rounded-[30px] p-1.5"
        >
          <button
            type="button"
            onClick={() => setPlusMenuOpen((v) => !v)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            aria-label="Adjuntar o agregar"
          >
            <Plus className="h-5 w-5" />
          </button>

          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder={`Preguntale a ${activeAgent?.name ?? "Pulso"}`}
            className="min-w-0 flex-1 bg-transparent px-1 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />

          {chatInput.trim() || attachments.length > 0 ? (
            <button
              type="submit"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-primary)] transition active:scale-95"
              aria-label="Enviar mensaje"
            >
              <Send className="h-4 w-4" />
            </button>
          ) : (
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => void startVoiceSession()}
                className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                aria-label="Hablar por micrófono"
              >
                <Mic className="h-4.5 w-4.5" />
                {voiceState === "live" && (
                  <span
                    className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: "var(--semantic-blue)" }}
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => void startVoiceSession()}
                className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-primary)] transition active:scale-95"
                aria-label="Modo Live"
              >
                <AudioLines className="h-4.5 w-4.5" />
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
