import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "pulso-test-"));
process.env.PULSO_DATA_DIR = tempDir;

const { resolveThinkingLevel } = await import("../src/lib/engines.ts");
const {
  appendMessagesToThread,
  computeStreak,
  createAgent,
  createHabit,
  createTask,
  deleteAgent,
  deleteChatThread,
  deleteHabit,
  deleteTask,
  getDailyOverview,
  getTodayKey,
  readDb,
  toggleHabit,
  updateAgent,
  updateAppSettings,
  updateTask,
} = await import("../src/lib/store.ts");

after(() => {
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe("Gemini engine thinking depth resolution", () => {
  it("preserves xhigh for Hydrogen and Neon", () => {
    assert.equal(resolveThinkingLevel("gemini-4-hydrogen", "xhigh"), "xhigh");
    assert.equal(resolveThinkingLevel("gemini-4-neon", "xhigh"), "xhigh");
  });

  it("clamps xhigh to high for Carbon", () => {
    assert.equal(resolveThinkingLevel("gemini-4-carbon", "xhigh"), "high");
    assert.equal(resolveThinkingLevel("gemini-4-carbon", "medium"), "medium");
    assert.equal(resolveThinkingLevel("gemini-4-carbon", "low"), "low");
  });
});

describe("Habit streak calculation", () => {
  it("computes empty, active, yesterday-active, and broken streaks", () => {
    assert.equal(computeStreak([], "2026-12-15"), 0);
    assert.equal(computeStreak(["2026-12-15"], "2026-12-15"), 1);
    assert.equal(
      computeStreak(["2026-12-13", "2026-12-14", "2026-12-15"], "2026-12-15"),
      3
    );
    assert.equal(
      computeStreak(["2026-12-13", "2026-12-14"], "2026-12-15"),
      2
    );
    assert.equal(computeStreak(["2026-12-10"], "2026-12-15"), 0);
  });
});

describe("Store CRUD and persistence", () => {
  it("seeds default agents, tasks, habits, and settings", async () => {
    const db = await readDb();
    assert.equal(db.theme, "dark");
    assert.equal(db.model, "gemini-4-hydrogen");
    assert.equal(db.thinkingLevel, "high");
    assert.equal(db.agents.length, 4);
    assert.ok(db.agents.every((a) => Boolean(a.icon)));
  });

  it("creates, updates, completes, and deletes a task", async () => {
    const created = await createTask({
      title: "Ordenar gastos del mes",
      priority: "alta",
      agentId: "agent-finanzas",
      dueTime: "15:00",
    });
    assert.equal(created.status, "pendiente");
    assert.equal(created.agentId, "agent-finanzas");

    const updated = await updateTask(created.id, { status: "completada" });
    assert.equal(updated?.status, "completada");
    assert.ok(updated?.completedAt);

    const removed = await deleteTask(created.id);
    assert.equal(removed, true);
  });

  it("creates, toggles streak, and deletes a habit", async () => {
    const today = getTodayKey();
    const habit = await createHabit({
      title: "Leer 15 páginas",
      category: "desarrollo",
    });

    const checked = await toggleHabit(habit.id, true, today);
    assert.equal(checked?.completedToday, true);
    assert.equal(checked?.streak, 1);

    const unchecked = await toggleHabit(habit.id, false, today);
    assert.equal(unchecked?.completedToday, false);
    assert.equal(unchecked?.streak, 0);

    assert.equal(await deleteHabit(habit.id), true);
  });

  it("creates, pins, updates icon, and deletes a custom agent", async () => {
    const agent = await createAgent({
      name: "Diseño",
      roleLabel: "Consignas creativas",
      icon: "palette",
    });
    assert.equal(agent.pinned, false);

    const pinned = await updateAgent(agent.id, {
      pinned: true,
      name: "Diseño Cebra",
      icon: "lightbulb",
    });
    assert.equal(pinned?.pinned, true);
    assert.equal(pinned?.name, "Diseño Cebra");
    assert.equal(pinned?.icon, "lightbulb");

    assert.equal(await deleteAgent(agent.id), true);
  });

  it("appends and deletes chat threads and persists settings", async () => {
    const thread = await appendMessagesToThread({
      agentId: "agent-finanzas",
      newMessages: [
        { role: "user", text: "Anotá gasto de café", source: "texto" },
        { role: "assistant", text: "Registrado.", source: "texto" },
      ],
    });
    assert.equal(thread.messages.length, 2);

    const updated = await updateAppSettings({
      theme: "light",
      model: "gemini-4-neon",
      thinkingLevel: "xhigh",
    });
    assert.equal(updated.theme, "light");
    assert.equal(updated.model, "gemini-4-neon");
    assert.equal(updated.thinkingLevel, "xhigh");

    const overview = await getDailyOverview();
    assert.equal(overview.theme, "light");

    assert.equal(await deleteChatThread(thread.id), true);
  });
});
