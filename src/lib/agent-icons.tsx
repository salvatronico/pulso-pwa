"use client";

import {
  Bookmark,
  Briefcase,
  Calendar,
  Code2,
  Compass,
  Dumbbell,
  GraduationCap,
  Lightbulb,
  Palette,
  Sparkles,
  Target,
  Wallet,
} from "lucide-react";
import type { AgentIconId } from "@/lib/types";

export const AGENT_ICON_LIST: Array<{ id: AgentIconId; label: string }> = [
  { id: "sparkles", label: "Asistente" },
  { id: "wallet", label: "Finanzas" },
  { id: "briefcase", label: "Trabajo" },
  { id: "graduation-cap", label: "Estudio" },
  { id: "palette", label: "Diseño" },
  { id: "dumbbell", label: "Entreno" },
  { id: "code", label: "Código" },
  { id: "calendar", label: "Agenda" },
  { id: "bookmark", label: "Notas" },
  { id: "compass", label: "Metas" },
  { id: "target", label: "Foco" },
  { id: "lightbulb", label: "Ideas" },
];

export function AgentIcon({
  name,
  className = "h-4 w-4",
}: {
  name?: AgentIconId;
  className?: string;
}) {
  switch (name) {
    case "wallet":
      return <Wallet className={className} />;
    case "briefcase":
      return <Briefcase className={className} />;
    case "graduation-cap":
      return <GraduationCap className={className} />;
    case "palette":
      return <Palette className={className} />;
    case "dumbbell":
      return <Dumbbell className={className} />;
    case "code":
      return <Code2 className={className} />;
    case "calendar":
      return <Calendar className={className} />;
    case "bookmark":
      return <Bookmark className={className} />;
    case "compass":
      return <Compass className={className} />;
    case "target":
      return <Target className={className} />;
    case "lightbulb":
      return <Lightbulb className={className} />;
    case "sparkles":
    default:
      return <Sparkles className={className} />;
  }
}
