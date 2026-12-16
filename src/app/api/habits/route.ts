import { NextRequest, NextResponse } from "next/server";
import { readJsonBody } from "@/lib/http";
import { createHabit, deleteHabit, getDailyOverview, toggleHabit } from "@/lib/store";
import type { HabitItem } from "@/lib/types";

export async function GET() {
  const overview = await getDailyOverview();
  return NextResponse.json({ habits: overview.habits });
}

export async function POST(req: NextRequest) {
  const parsed = await readJsonBody<{
    title?: string;
    category?: HabitItem["category"];
    reminderTime?: string;
  }>(req);
  if (!parsed.ok) return parsed.response;

  const body = parsed.data;
  if (!body.title?.trim()) {
    return NextResponse.json({ error: "El nombre del hábito es obligatorio." }, { status: 400 });
  }
  const habit = await createHabit({
    title: body.title,
    category: body.category,
    reminderTime: body.reminderTime,
  });
  return NextResponse.json({ habit }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const parsed = await readJsonBody<{
    id?: string;
    completed?: boolean;
    date?: string;
  }>(req);
  if (!parsed.ok) return parsed.response;

  const body = parsed.data;
  if (!body.id) {
    return NextResponse.json({ error: "Falta el id del hábito." }, { status: 400 });
  }
  const habit = await toggleHabit(body.id, body.completed, body.date);
  if (!habit) {
    return NextResponse.json({ error: "Hábito no encontrado." }, { status: 404 });
  }
  return NextResponse.json({ habit });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Falta el parámetro id." }, { status: 400 });
  }
  const removed = await deleteHabit(id);
  return NextResponse.json({ removed });
}
