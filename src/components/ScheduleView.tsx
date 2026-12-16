"use client";

import { useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Flame,
  Plus,
} from "lucide-react";
import type { AgentProfile, HabitItem, TaskItem, TaskPriority } from "@/lib/types";

interface ScheduleViewProps {
  today: string;
  tasks: TaskItem[];
  habits: Array<HabitItem & { completedToday: boolean; streak: number }>;
  agents: AgentProfile[];
  activeAgentId: string;
  onToggleTask: (task: TaskItem) => Promise<void>;
  onCreateScheduledTask: (input: {
    title: string;
    dueDate: string;
    dueTime: string;
    priority: TaskPriority;
    agentId: string;
  }) => Promise<void>;
  onAssignTaskTime: (taskId: string, dueDate: string, dueTime: string) => Promise<void>;
}

const WEEK_DAYS_ES = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MONTHS_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

function formatDateKey(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function addDays(key: string, delta: number): string {
  const dt = parseDateKey(key);
  dt.setDate(dt.getDate() + delta);
  return formatDateKey(dt);
}

export function ScheduleView({
  today,
  tasks,
  habits,
  agents,
  activeAgentId,
  onToggleTask,
  onCreateScheduledTask,
  onAssignTaskTime,
}: ScheduleViewProps) {
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [title, setTitle] = useState<string>("");
  const [time, setTime] = useState<string>("10:00");
  const [priority, setPriority] = useState<TaskPriority>("media");
  const [agentId, setAgentId] = useState<string>(activeAgentId);

  const weekDates = useMemo(() => {
    const base = parseDateKey(today);
    const dayOfWeek = base.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const startOfWeek = new Date(base);
    startOfWeek.setDate(base.getDate() + mondayOffset + weekOffset * 7);

    return Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(startOfWeek);
      dt.setDate(startOfWeek.getDate() + i);
      return {
        key: formatDateKey(dt),
        dayNum: dt.getDate(),
        dayLabel: WEEK_DAYS_ES[dt.getDay()],
      };
    });
  }, [today, weekOffset]);

  const selectedDateObj = parseDateKey(selectedDate);
  const headerMonth = `${MONTHS_ES[selectedDateObj.getMonth()]} ${selectedDateObj.getFullYear()}`;

  const dayTasks = useMemo(
    () => tasks.filter((t) => (t.dueDate || today) === selectedDate),
    [tasks, selectedDate, today]
  );

  const timedTasks = useMemo(
    () =>
      dayTasks
        .filter((t) => Boolean(t.dueTime))
        .sort((a, b) => (a.dueTime ?? "").localeCompare(b.dueTime ?? "")),
    [dayTasks]
  );

  const untimedTasks = useMemo(
    () => dayTasks.filter((t) => !t.dueTime),
    [dayTasks]
  );

  const timedHabits = useMemo(
    () =>
      habits
        .filter((h) => Boolean(h.reminderTime))
        .sort((a, b) => (a.reminderTime ?? "").localeCompare(b.reminderTime ?? "")),
    [habits]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreateScheduledTask({
      title: title.trim(),
      dueDate: selectedDate,
      dueTime: time,
      priority,
      agentId,
    });
    setTitle("");
    setShowAddForm(false);
  };

  return (
    <section className="flex flex-col gap-5 pb-32 animate-fade-up">
      {/* Calendar Header */}
      <div className="liquid-glass rounded-3xl p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[var(--text-secondary)]" />
            <h2 className="text-sm font-medium text-[var(--text-primary)]">
              {headerMonth}
            </h2>
          </div>
          <div className="flex items-center gap-1">
            {selectedDate !== today && (
              <button
                type="button"
                onClick={() => {
                  setWeekOffset(0);
                  setSelectedDate(today);
                }}
                className="rounded-full px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                Hoy
              </button>
            )}
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w - 1)}
              className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              aria-label="Semana anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w + 1)}
              className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              aria-label="Semana siguiente"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-7 gap-1">
          {weekDates.map((d) => {
            const isSelected = d.key === selectedDate;
            const isToday = d.key === today;
            const countForDay = tasks.filter(
              (t) => (t.dueDate || today) === d.key && t.status !== "completada"
            ).length;

            return (
              <button
                key={d.key}
                type="button"
                onClick={() => setSelectedDate(d.key)}
                className={`flex flex-col items-center rounded-2xl py-2 transition active:scale-95 ${
                  isSelected
                    ? "bg-[var(--bg-selected)] text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-selected)]/60"
                }`}
              >
                <span className="text-[10px]">{d.dayLabel}</span>
                <span
                  className={`mt-1 font-mono text-sm ${
                    isToday ? "font-semibold" : "font-normal"
                  }`}
                >
                  {d.dayNum}
                </span>
                <span
                  className="mt-1 h-1 w-1 rounded-full"
                  style={{
                    backgroundColor:
                      countForDay > 0 ? "var(--text-secondary)" : "transparent",
                  }}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Add block row */}
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-medium text-[var(--text-muted)]">
          Agenda · {selectedDate === today ? "Hoy" : selectedDate}
        </span>
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="liquid-glass-pill inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium"
        >
          <Plus className="h-3.5 w-3.5" />
          Agendar
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="liquid-glass flex flex-col gap-2.5 rounded-3xl p-4 animate-dropdown"
        >
          <input
            type="text"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Actividad o bloque..."
            className="w-full rounded-2xl bg-[var(--bg-canvas)]/60 px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="rounded-xl bg-[var(--bg-canvas)]/60 px-2.5 py-2 font-mono text-xs text-[var(--text-primary)] focus:outline-none"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="rounded-xl bg-[var(--bg-canvas)]/60 px-2.5 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
            >
              <option value="alta">Alta</option>
              <option value="media">Media</option>
              <option value="baja">Baja</option>
            </select>
            <select
              value={agentId}
              onChange={(e) => setAgentId(e.target.value)}
              className="rounded-xl bg-[var(--bg-canvas)]/60 px-2.5 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
            >
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-full px-3 py-1.5 text-xs text-[var(--text-secondary)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="liquid-glass-pill px-4 py-1.5 text-xs font-medium"
            >
              Guardar
            </button>
          </div>
        </form>
      )}

      {/* Visual Timeline */}
      <div className="flex flex-col gap-2">
        {timedTasks.length === 0 && timedHabits.length === 0 ? (
          <div className="rounded-3xl bg-[var(--bg-surface)] p-5 text-center text-xs text-[var(--text-secondary)]">
            No hay bloques con horario fijo para este día.
          </div>
        ) : (
          <div className="relative flex flex-col gap-2.5 pl-1">
            <div className="pointer-events-none absolute bottom-3 left-[3.85rem] top-3 w-px bg-[var(--border-subtle)]" />

            {[
              ...timedTasks.map((t) => ({
                kind: "task" as const,
                time: t.dueTime!,
                item: t,
              })),
              ...timedHabits.map((h) => ({
                kind: "habit" as const,
                time: h.reminderTime!,
                item: h,
              })),
            ]
              .sort((a, b) => a.time.localeCompare(b.time))
              .map((entry) => {
                if (entry.kind === "habit") {
                  const h = entry.item;
                  return (
                    <div key={`h-${h.id}`} className="flex items-center gap-3">
                      <span className="w-12 shrink-0 text-right font-mono text-xs text-[var(--text-muted)]">
                        {entry.time}
                      </span>
                      <span className="relative z-10 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--text-muted)] ring-4 ring-[var(--bg-canvas)]" />
                      <div className="flex flex-1 items-center justify-between rounded-2xl bg-[var(--bg-surface)] px-3.5 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                            {h.title}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)]">
                            Hábito · {h.streak}d racha
                          </p>
                        </div>
                        <Flame className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
                      </div>
                    </div>
                  );
                }

                const task = entry.item;
                const agent = agents.find((a) => a.id === task.agentId);
                const done = task.status === "completada";

                return (
                  <div key={`t-${task.id}`} className="flex items-center gap-3">
                    <span className="w-12 shrink-0 text-right font-mono text-xs text-[var(--text-secondary)]">
                      {entry.time}
                    </span>
                    <span
                      className="relative z-10 h-1.5 w-1.5 shrink-0 rounded-full ring-4 ring-[var(--bg-canvas)]"
                      style={{
                        backgroundColor: done
                          ? "var(--semantic-green)"
                          : "var(--text-secondary)",
                      }}
                    />
                    <div
                      className={`flex flex-1 items-start gap-2.5 rounded-2xl bg-[var(--bg-surface)] px-3.5 py-3 transition ${
                        done ? "opacity-55" : ""
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void onToggleTask(task)}
                        className="mt-0.5 text-[var(--text-secondary)]"
                        aria-label="Completar"
                      >
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 text-[var(--semantic-green)]" />
                        ) : (
                          <Circle className="h-4 w-4 text-[var(--text-muted)]" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm ${
                            done
                              ? "text-[var(--text-muted)] line-through"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {task.title}
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-[10px] text-[var(--text-muted)]">
                          <span>{agent?.name ?? "Pulso"}</span>
                          <span>·</span>
                          <span>{task.priority}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      {untimedTasks.length > 0 && (
        <div className="mt-1 flex flex-col gap-2">
          <span className="px-1 text-xs font-medium text-[var(--text-muted)]">
            Sin horario ({untimedTasks.length})
          </span>
          {untimedTasks.map((task) => {
            const agent = agents.find((a) => a.id === task.agentId);
            return (
              <div
                key={task.id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--bg-surface)] px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-[var(--text-primary)]">
                    {task.title}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {agent?.name ?? "Pulso"} · {task.priority}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onAssignTaskTime(task.id, selectedDate, "18:00")}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)]"
                >
                  <Clock className="h-3 w-3" />
                  18:00
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex justify-center pt-1">
        <button
          type="button"
          onClick={() => setSelectedDate((d) => addDays(d, 1))}
          className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          Ver día siguiente →
        </button>
      </div>
    </section>
  );
}
