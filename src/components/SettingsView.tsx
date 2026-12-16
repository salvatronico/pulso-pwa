"use client";

import { useState } from "react";
import { Bell, Check, Cpu, Moon, Plus, Smartphone, Sun, Trash2 } from "lucide-react";
import { GEMINI_ENGINES, THINKING_DEPTH_OPTIONS } from "@/lib/engines";
import { AGENT_ICON_LIST, AgentIcon } from "@/lib/agent-icons";
import type {
  AgentIconId,
  AgentProfile,
  GeminiEngine,
  ThemeMode,
  ThinkingDepth,
} from "@/lib/types";

interface SettingsViewProps {
  theme: ThemeMode;
  model: GeminiEngine;
  thinkingLevel: ThinkingDepth;
  agents: AgentProfile[];
  notifPermission: string;
  onChangeTheme: (mode: ThemeMode) => Promise<void>;
  onChangeEngine: (model: GeminiEngine, thinkingLevel: ThinkingDepth) => Promise<void>;
  onUpdateAgent: (
    id: string,
    patch: Partial<
      Pick<AgentProfile, "name" | "roleLabel" | "systemPrompt" | "icon" | "pinned">
    >
  ) => Promise<void>;
  onCreateAgent: (input: {
    name: string;
    roleLabel: string;
    systemPrompt?: string;
    icon: AgentIconId;
  }) => Promise<void>;
  onDeleteAgent: (id: string) => Promise<void>;
  onRequestNotifications: () => void;
}

export function SettingsView({
  theme,
  model,
  thinkingLevel,
  agents,
  notifPermission,
  onChangeTheme,
  onChangeEngine,
  onUpdateAgent,
  onCreateAgent,
  onDeleteAgent,
  onRequestNotifications,
}: SettingsViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftRole, setDraftRole] = useState("");
  const [draftPrompt, setDraftPrompt] = useState("");
  const [draftIcon, setDraftIcon] = useState<AgentIconId>("sparkles");
  const [newName, setNewName] = useState("");

  const activeEngineMeta = GEMINI_ENGINES.find((e) => e.id === model) ?? GEMINI_ENGINES[0];

  const startEdit = (agent: AgentProfile) => {
    setEditingId(agent.id);
    setDraftName(agent.name);
    setDraftRole(agent.roleLabel);
    setDraftPrompt(agent.systemPrompt);
    setDraftIcon(agent.icon);
  };

  const saveEdit = async (id: string) => {
    await onUpdateAgent(id, {
      name: draftName,
      roleLabel: draftRole,
      systemPrompt: draftPrompt,
      icon: draftIcon,
    });
    setEditingId(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await onCreateAgent({
      name: newName.trim(),
      roleLabel: "Asistente personal",
      icon: "sparkles",
    });
    setNewName("");
  };

  return (
    <section className="flex flex-col gap-5 pb-32 animate-fade-up">
      {/* Gemini Engine & Thinking Depth */}
      <div className="liquid-glass rounded-3xl p-4">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-[var(--text-secondary)]" />
          <h2 className="text-sm font-medium text-[var(--text-primary)]">
            Motor de Gemini y pensamiento
          </h2>
        </div>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Conectado directo a la API oficial de Google. Elegí motor y profundidad.
        </p>

        <div className="mt-3 flex flex-col gap-1.5">
          {GEMINI_ENGINES.map((eng) => {
            const active = eng.id === model;
            return (
              <button
                key={eng.id}
                type="button"
                onClick={() => {
                  const nextDepth =
                    !eng.supportsXHigh && thinkingLevel === "xhigh"
                      ? "high"
                      : thinkingLevel;
                  void onChangeEngine(eng.id, nextDepth);
                }}
                className={`flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-left transition ${
                  active
                    ? "bg-[var(--bg-selected)]"
                    : "hover:bg-[var(--bg-selected)]/60"
                }`}
              >
                <div className="min-w-0 pr-3">
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {eng.name}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">{eng.tagline}</p>
                </div>
                <span
                  className="h-2 w-2 shrink-0 rounded-full transition"
                  style={{
                    backgroundColor: active
                      ? "var(--semantic-blue)"
                      : "var(--border-subtle)",
                  }}
                />
              </button>
            );
          })}
        </div>

        <div className="mt-4">
          <p className="mb-2 text-[11px] font-medium text-[var(--text-muted)]">
            Profundidad de pensamiento
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {THINKING_DEPTH_OPTIONS.map((opt) => {
              const disabled = opt.id === "xhigh" && !activeEngineMeta.supportsXHigh;
              const active = thinkingLevel === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => void onChangeEngine(model, opt.id)}
                  className={`rounded-2xl px-2 py-2 text-center text-xs transition ${
                    active
                      ? "bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]"
                      : "bg-[var(--bg-canvas)]/50 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/60"
                  } disabled:opacity-35`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {!activeEngineMeta.supportsXHigh && (
            <p className="mt-2 text-[11px] text-[var(--text-muted)]">
              Carbon alcanza hasta High; Hydrogen y Neon admiten Extra High.
            </p>
          )}
        </div>
      </div>

      {/* Theme Selection: Sober Light & Dark */}
      <div className="liquid-glass rounded-3xl p-4">
        <h2 className="text-sm font-medium text-[var(--text-primary)]">Apariencia</h2>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Blanco, negro y grises suaves con efecto Liquid Glass.
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => void onChangeTheme("dark")}
            className={`flex items-center gap-2.5 rounded-2xl p-3 text-left transition ${
              theme === "dark"
                ? "bg-[var(--bg-selected)]"
                : "bg-[var(--bg-canvas)]/40 opacity-75 hover:opacity-100"
            }`}
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0f0f10] text-[#f2f2f4]">
              <Moon className="h-4 w-4" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-[var(--text-primary)]">Oscuro</p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {theme === "dark" ? "Activo" : "Elegir"}
              </p>
            </div>
            {theme === "dark" && (
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: "var(--semantic-green)" }}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => void onChangeTheme("light")}
            className={`flex items-center gap-2.5 rounded-2xl p-3 text-left transition ${
              theme === "light"
                ? "bg-[var(--bg-selected)]"
                : "bg-[var(--bg-canvas)]/40 opacity-75 hover:opacity-100"
            }`}
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#111113]">
              <Sun className="h-4 w-4" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-[var(--text-primary)]">Claro</p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {theme === "light" ? "Activo" : "Elegir"}
              </p>
            </div>
            {theme === "light" && (
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: "var(--semantic-green)" }}
              />
            )}
          </button>
        </div>
      </div>

      {/* Custom Agents Editor */}
      <div className="liquid-glass rounded-3xl p-4">
        <h2 className="text-sm font-medium text-[var(--text-primary)]">
          Personalizar Agentes
        </h2>

        <div className="mt-3 flex flex-col gap-2">
          {agents.map((agent) => {
            const isEditing = editingId === agent.id;

            return (
              <div
                key={agent.id}
                className="rounded-2xl bg-[var(--bg-canvas)]/45 p-3"
              >
                {isEditing ? (
                  <div className="flex flex-col gap-2">
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder="Nombre del agente"
                      className="rounded-xl bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={draftRole}
                      onChange={(e) => setDraftRole(e.target.value)}
                      placeholder="Área"
                      className="rounded-xl bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
                    />
                    <textarea
                      rows={3}
                      value={draftPrompt}
                      onChange={(e) => setDraftPrompt(e.target.value)}
                      placeholder="Instrucciones..."
                      className="rounded-xl bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-1 pt-1">
                      {AGENT_ICON_LIST.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setDraftIcon(item.id)}
                          className={`flex h-7 w-7 items-center justify-center rounded-xl ${
                            draftIcon === item.id
                              ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          <AgentIcon name={item.id} className="h-3.5 w-3.5" />
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-2.5 py-1 text-xs text-[var(--text-secondary)]"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => void saveEdit(agent.id)}
                        className="liquid-glass-pill inline-flex items-center gap-1 px-3 py-1 text-xs font-medium"
                      >
                        <Check className="h-3.5 w-3.5 text-[var(--semantic-green)]" />
                        Guardar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <AgentIcon
                        name={agent.icon}
                        className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {agent.name}
                        </p>
                        <p className="truncate text-[11px] text-[var(--text-muted)]">
                          {agent.roleLabel}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(agent)}
                        className="rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        Editar
                      </button>
                      {agents.length > 1 && (
                        <button
                          type="button"
                          onClick={() => void onDeleteAgent(agent.id)}
                          className="rounded-full p-1.5 text-[var(--text-muted)] hover:text-[var(--semantic-red)]"
                          aria-label={`Eliminar ${agent.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <form onSubmit={(e) => void handleCreate(e)} className="mt-3 flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nuevo agente..."
            className="min-w-0 flex-1 rounded-2xl bg-[var(--bg-canvas)]/60 px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="submit"
            className="liquid-glass-pill flex h-9 w-9 shrink-0 items-center justify-center"
            aria-label="Crear agente"
          >
            <Plus className="h-4 w-4" />
          </button>
        </form>
      </div>

      {/* Mobile PWA & Notifications */}
      <div className="liquid-glass rounded-3xl p-4">
        <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
          <Smartphone className="h-4 w-4 text-[var(--text-secondary)]" />
          Instalar en celular (PWA)
        </div>
        <ul className="mt-2 space-y-1.5 text-xs text-[var(--text-secondary)]">
          <li>
            <strong>Android (Chrome):</strong> menú → <em>Instalar aplicación</em>.
          </li>
          <li>
            <strong>iPhone (Safari):</strong> Compartir → <em>Agregar a inicio</em>.
          </li>
        </ul>

        <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <Bell className="h-4 w-4" />
            Notificaciones ({notifPermission})
          </div>
          <button
            type="button"
            onClick={onRequestNotifications}
            className="liquid-glass-pill px-3.5 py-1.5 text-xs font-medium"
          >
            Activar
          </button>
        </div>
      </div>
    </section>
  );
}
