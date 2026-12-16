"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  CheckSquare,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Settings,
  Smile,
  Sparkles,
  SquarePen,
  Trash2,
  X,
} from "lucide-react";
import { AGENT_ICON_LIST, AgentIcon } from "@/lib/agent-icons";
import type {
  AgentIconId,
  AgentProfile,
  ChatThread,
  DailyOverview,
} from "@/lib/types";

export type AppView = "chat" | "schedule" | "tasks" | "settings";

export interface AgentJobState {
  status: "running" | "done" | "error";
  label: string;
}

interface SideDrawerProps {
  open: boolean;
  activeView: AppView;
  activeAgentId: string;
  activeThreadId?: string;
  agents: AgentProfile[];
  chats: ChatThread[];
  overview: DailyOverview | null;
  hasApiKey: boolean;
  agentJobs: Record<string, AgentJobState>;
  unreadAgents: Record<string, boolean>;
  onClose: () => void;
  onSelectView: (view: AppView) => void;
  onSelectAgent: (agentId: string) => void;
  onNewChat: (agentId?: string) => void;
  onSelectThread: (thread: ChatThread) => void;
  onDeleteThread: (threadId: string) => void;
  onCreateAgent: (input: {
    name: string;
    roleLabel: string;
    icon: AgentIconId;
  }) => Promise<void>;
  onUpdateAgent: (
    agentId: string,
    patch: Partial<Pick<AgentProfile, "name" | "pinned" | "icon">>
  ) => Promise<void>;
}

export function SideDrawer({
  open,
  activeView,
  activeAgentId,
  activeThreadId,
  agents,
  chats,
  overview,
  hasApiKey,
  agentJobs,
  unreadAgents,
  onClose,
  onSelectView,
  onSelectAgent,
  onNewChat,
  onSelectThread,
  onDeleteThread,
  onCreateAgent,
  onUpdateAgent,
}: SideDrawerProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [creatingAgent, setCreatingAgent] = useState(false);
  const [newAgentName, setNewAgentName] = useState("");
  const [newAgentIcon, setNewAgentIcon] = useState<AgentIconId>("sparkles");

  const [menuAgentId, setMenuAgentId] = useState<string | null>(null);
  const [editingAgentId, setEditingAgentId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [iconPickerAgentId, setIconPickerAgentId] = useState<string | null>(null);

  const q = searchQuery.trim().toLowerCase();

  const sortedAndFilteredAgents = useMemo(() => {
    const base = q
      ? agents.filter(
          (a) =>
            a.name.toLowerCase().includes(q) ||
            a.roleLabel.toLowerCase().includes(q)
        )
      : agents;
    return [...base].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [agents, q]);

  const filteredChats = useMemo(() => {
    if (!q) return chats;
    return chats.filter((c) => {
      const agent = agents.find((a) => a.id === c.agentId);
      return (
        c.title.toLowerCase().includes(q) ||
        (agent?.name.toLowerCase().includes(q) ?? false) ||
        c.messages.some((m) => m.text.toLowerCase().includes(q))
      );
    });
  }, [chats, agents, q]);

  const handleSaveCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAgentName.trim()) return;
    await onCreateAgent({
      name: newAgentName.trim(),
      roleLabel: "Asistente personalizado",
      icon: newAgentIcon,
    });
    setNewAgentName("");
    setNewAgentIcon("sparkles");
    setCreatingAgent(false);
  };

  const handleSaveRename = async (agentId: string) => {
    if (editingName.trim()) {
      await onUpdateAgent(agentId, { name: editingName.trim() });
    }
    setEditingAgentId(null);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 mx-auto max-w-md"
      role="dialog"
      aria-modal="true"
      aria-label="Menú lateral"
    >
      {/* Frosted Backdrop */}
      <div
        onClick={() => {
          setMenuAgentId(null);
          setIconPickerAgentId(null);
          onClose();
        }}
        className="absolute inset-0 bg-black/25 backdrop-blur-md transition-opacity"
      />

      {/* Floating Left Liquid Glass Bubble */}
      <aside className="liquid-glass animate-bubble-left absolute bottom-3 left-3 top-3 flex w-[304px] max-w-[85vw] flex-col overflow-hidden rounded-[30px] text-[var(--text-primary)]">
        {/* Top Brand + Search Toggle */}
        <div className="flex items-center justify-between px-4 pb-2 pt-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-2xl bg-[var(--bg-elevated)]">
              <Sparkles className="h-4 w-4 text-[var(--text-primary)]" />
            </div>
            <span className="text-sm font-medium tracking-tight">Pulso</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setSearchOpen((v) => !v);
                if (searchOpen) setSearchQuery("");
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              aria-label="Buscar"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              aria-label="Cerrar menú"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Optional Expandable Search Pill */}
        {searchOpen && (
          <div className="px-3 pb-2 animate-dropdown">
            <div className="flex items-center gap-2 rounded-full bg-[var(--bg-elevated)]/80 px-3 py-1.5">
              <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar agentes o chats..."
                className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-[var(--text-muted)]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Scrollable Body with Generous Oxygen */}
        <div className="no-scrollbar flex-1 overflow-y-auto px-3 pb-4 pt-1">
          {/* Direct New Chat Action */}
          <button
            type="button"
            onClick={() => {
              onNewChat(activeAgentId);
              onClose();
            }}
            className="mb-5 flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-sm font-normal text-[var(--text-primary)] transition hover:bg-[var(--bg-selected)]"
          >
            <SquarePen className="h-4 w-4 text-[var(--text-secondary)]" />
            <span>Nuevo chat</span>
          </button>

          {/* Agents Section (Clean Single-Column List) */}
          <section className="mb-6">
            <div className="mb-1.5 flex items-center justify-between px-3">
              <span className="text-[11px] font-medium text-[var(--text-muted)]">
                Agentes
              </span>
              <button
                type="button"
                onClick={() => setCreatingAgent((v) => !v)}
                className="rounded-full p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                aria-label="Nuevo agente"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            {creatingAgent && (
              <form
                onSubmit={(e) => void handleSaveCreate(e)}
                className="mb-2 flex flex-col gap-2 rounded-2xl bg-[var(--bg-elevated)]/80 p-2.5 animate-dropdown"
              >
                <input
                  type="text"
                  autoFocus
                  value={newAgentName}
                  onChange={(e) => setNewAgentName(e.target.value)}
                  placeholder="Nombre del agente..."
                  className="w-full rounded-xl bg-[var(--bg-canvas)]/70 px-2.5 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
                <div className="flex flex-wrap gap-1">
                  {AGENT_ICON_LIST.slice(0, 8).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setNewAgentIcon(item.id)}
                      className={`flex h-7 w-7 items-center justify-center rounded-xl transition ${
                        newAgentIcon === item.id
                          ? "bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                      title={item.label}
                    >
                      <AgentIcon name={item.id} className="h-3.5 w-3.5" />
                    </button>
                  ))}
                </div>
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCreatingAgent(false)}
                    className="px-2 py-1 text-[11px] text-[var(--text-muted)]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="rounded-full bg-[var(--bg-canvas)] px-3 py-1 text-[11px] font-medium text-[var(--text-primary)]"
                  >
                    Crear
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-col gap-0.5">
              {sortedAndFilteredAgents.map((agent) => {
                const isSelected = agent.id === activeAgentId && activeView === "chat";
                const isEditing = editingAgentId === agent.id;
                const isMenuOpen = menuAgentId === agent.id;
                const isIconOpen = iconPickerAgentId === agent.id;
                const job = agentJobs[agent.id];
                const isRunning = job?.status === "running";
                const hasUnread = unreadAgents[agent.id];

                return (
                  <div key={agent.id} className="relative">
                    {isEditing ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleSaveRename(agent.id);
                        }}
                        className="flex items-center gap-1.5 rounded-2xl bg-[var(--bg-selected)] px-3 py-2"
                      >
                        <AgentIcon
                          name={agent.icon}
                          className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
                        />
                        <input
                          type="text"
                          autoFocus
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text-primary)] focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="rounded-full p-1 text-[var(--semantic-green)]"
                          aria-label="Guardar"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    ) : (
                      <div
                        className={`group flex items-center justify-between rounded-2xl px-3 py-2.5 transition ${
                          isSelected
                            ? "bg-[var(--bg-selected)]"
                            : "hover:bg-[var(--bg-selected)]/60"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setMenuAgentId(null);
                            setIconPickerAgentId(null);
                            onSelectAgent(agent.id);
                            onSelectView("chat");
                            onClose();
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <AgentIcon
                            name={agent.icon}
                            className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
                          />
                          <span className="truncate text-sm font-normal text-[var(--text-primary)]">
                            {agent.name}
                          </span>

                          {isRunning && (
                            <span
                              className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-[var(--semantic-blue)]"
                              title="Trabajando en segundo plano"
                            />
                          )}
                          {!isRunning && hasUnread && (
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--semantic-green)]"
                              title="Respuesta lista"
                            />
                          )}
                          {!isRunning && !hasUnread && isSelected && (
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--text-secondary)] opacity-60" />
                          )}
                          {agent.pinned && (
                            <Pin className="h-3 w-3 shrink-0 text-[var(--text-muted)]" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIconPickerAgentId(null);
                            setMenuAgentId((prev) =>
                              prev === agent.id ? null : agent.id
                            );
                          }}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                          aria-label={`Opciones de ${agent.name}`}
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      </div>
                    )}

                    {/* 3-Dot Liquid Glass Menu: Fijar, Cambiar nombre, Cambiar ícono */}
                    {isMenuOpen && (
                      <div className="liquid-glass-popover absolute right-2 top-10 z-30 w-44 rounded-2xl p-1.5 animate-dropdown">
                        <button
                          type="button"
                          onClick={() => {
                            setMenuAgentId(null);
                            void onUpdateAgent(agent.id, { pinned: !agent.pinned });
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                        >
                          {agent.pinned ? (
                            <PinOff className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                          ) : (
                            <Pin className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                          )}
                          <span>{agent.pinned ? "Desfijar" : "Fijar"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMenuAgentId(null);
                            setEditingAgentId(agent.id);
                            setEditingName(agent.name);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                        >
                          <Pencil className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                          <span>Cambiar nombre</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMenuAgentId(null);
                            setIconPickerAgentId(agent.id);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                        >
                          <Smile className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                          <span>Cambiar ícono</span>
                        </button>
                      </div>
                    )}

                    {/* Monochrome Icon Picker */}
                    {isIconOpen && (
                      <div className="liquid-glass-popover absolute right-2 top-10 z-30 grid w-48 grid-cols-4 gap-1 rounded-2xl p-2 animate-dropdown">
                        {AGENT_ICON_LIST.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setIconPickerAgentId(null);
                              void onUpdateAgent(agent.id, { icon: item.id });
                            }}
                            className={`flex h-9 items-center justify-center rounded-xl transition ${
                              agent.icon === item.id
                                ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                                : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/60"
                            }`}
                            title={item.label}
                          >
                            <AgentIcon name={item.id} className="h-4 w-4" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Navigation Space */}
          <section className="mb-6 flex flex-col gap-0.5">
            {[
              {
                id: "schedule" as const,
                label: "Cronograma",
                icon: CalendarDays,
              },
              {
                id: "tasks" as const,
                label: "Tareas y Hábitos",
                badge: overview
                  ? `${overview.tasksPending.length}`
                  : undefined,
                icon: CheckSquare,
              },
              {
                id: "settings" as const,
                label: "Configuración",
                icon: Settings,
              },
            ].map(({ id, label, badge, icon: Icon }) => {
              const active = activeView === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onSelectView(id);
                    onClose();
                  }}
                  className={`flex items-center justify-between rounded-2xl px-3 py-2.5 text-left text-sm transition ${
                    active
                      ? "bg-[var(--bg-selected)] text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-selected)]/60 hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                  </span>
                  {badge && (
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </section>

          {/* Recent Chats */}
          <section>
            <span className="mb-1.5 block px-3 text-[11px] font-medium text-[var(--text-muted)]">
              Recientes
            </span>
            {filteredChats.length === 0 ? (
              <p className="px-3 py-2 text-xs text-[var(--text-muted)]">
                {q ? "Sin resultados." : "Sin chats guardados."}
              </p>
            ) : (
              <div className="flex flex-col gap-0.5">
                {filteredChats.slice(0, 15).map((thread) => {
                  const agent = agents.find((a) => a.id === thread.agentId);
                  const isActive =
                    thread.id === activeThreadId && activeView === "chat";

                  return (
                    <div
                      key={thread.id}
                      className={`flex items-center gap-2 rounded-2xl px-3 py-2 transition ${
                        isActive
                          ? "bg-[var(--bg-selected)]"
                          : "hover:bg-[var(--bg-selected)]/60"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectThread(thread);
                          onClose();
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs text-[var(--text-primary)]">
                            {thread.title}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)]">
                            {agent?.name ?? "Pulso"}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteThread(thread.id)}
                        className="rounded-full p-1 text-[var(--text-muted)] transition hover:text-[var(--semantic-red)]"
                        aria-label="Eliminar chat"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Sober Status Footer */}
        <div className="border-t border-[var(--border-subtle)] px-4 py-3">
          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span>Motores Gemini 4</span>
            <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor: hasApiKey
                    ? "var(--semantic-green)"
                    : "var(--semantic-red)",
                }}
              />
              {hasApiKey ? "Conectado" : "Falta API key"}
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
}
