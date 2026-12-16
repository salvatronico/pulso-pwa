import { NextRequest, NextResponse } from "next/server";
import { readJsonBody } from "@/lib/http";
import { createTask, deleteTask, readDb, updateTask } from "@/lib/store";
import type { TaskPriority, TaskStatus } from "@/lib/types";

export async function GET() {
  const db = await readDb();
  return NextResponse.json({ tasks: db.tasks });
}

export async function POST(req: NextRequest) {
  const parsed = await readJsonBody<{
    title?: string;
    notes?: string;
    priority?: TaskPriority;
    agentId?: string;
    dueDate?: string;
    dueTime?: string;
  }>(req);
  if (!parsed.ok) return parsed.response;

  const body = parsed.data;
  if (!body.title?.trim()) {
    return NextResponse.json({ error: "El título es obligatorio." }, { status: 400 });
  }
  const task = await createTask({
    title: body.title,
    notes: body.notes,
    priority: body.priority,
    agentId: body.agentId,
    dueDate: body.dueDate,
    dueTime: body.dueTime,
  });
  return NextResponse.json({ task }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const parsed = await readJsonBody<{
    id?: string;
    title?: string;
    notes?: string;
    priority?: TaskPriority;
    status?: TaskStatus;
    agentId?: string;
    dueDate?: string;
    dueTime?: string;
  }>(req);
  if (!parsed.ok) return parsed.response;

  const body = parsed.data;
  if (!body.id) {
    return NextResponse.json({ error: "Falta el id de la tarea." }, { status: 400 });
  }
  const updated = await updateTask(body.id, {
    title: body.title,
    notes: body.notes,
    priority: body.priority,
    status: body.status,
    agentId: body.agentId,
    dueDate: body.dueDate,
    dueTime: body.dueTime,
  });
  if (!updated) {
    return NextResponse.json({ error: "Tarea no encontrada." }, { status: 404 });
  }
  return NextResponse.json({ task: updated });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Falta el parámetro id." }, { status: 400 });
  }
  const removed = await deleteTask(id);
  return NextResponse.json({ removed });
}
