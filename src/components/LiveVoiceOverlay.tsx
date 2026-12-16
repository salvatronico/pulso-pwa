"use client";

import { Keyboard, Mic, MicOff, Sparkles, X } from "lucide-react";
import { CosmicTideCanvas } from "@/components/CosmicTideCanvas";
import type { ThemeMode } from "@/lib/types";

interface LiveVoiceOverlayProps {
  open: boolean;
  theme: ThemeMode;
  agentName: string;
  voiceState: "idle" | "connecting" | "live";
  muted: boolean;
  liveUserDraft: string;
  liveAgentDraft: string;
  voiceError: string | null;
  onToggleMute: () => void;
  onClose: () => void;
}

export function LiveVoiceOverlay({
  open,
  theme,
  agentName,
  voiceState,
  muted,
  liveUserDraft,
  liveAgentDraft,
  voiceError,
  onToggleMute,
  onClose,
}: LiveVoiceOverlayProps) {
  if (!open) return null;

  const isLive = voiceState === "live";
  const isConnecting = voiceState === "connecting";

  return (
    <div className="fixed inset-0 z-50 mx-auto flex max-w-md flex-col justify-between overflow-hidden bg-[var(--bg-canvas)] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] text-[var(--text-primary)] animate-fade-up">
      {/* Tranquil Monochrome Cosmic Tide */}
      <CosmicTideCanvas active={isLive} muted={muted} theme={theme} />

      {/* Top Bar */}
      <header className="relative z-10 flex items-center justify-between py-2">
        <div className="liquid-glass-pill flex items-center gap-2 rounded-full px-3.5 py-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
          <span className="text-xs font-medium">{agentName} · Live</span>
          <span
            className={`h-1.5 w-1.5 rounded-full ${isLive && !muted ? "animate-pulse" : ""}`}
            style={{
              backgroundColor: isLive
                ? "var(--semantic-blue)"
                : "var(--text-muted)",
            }}
          />
        </div>

        <button
          type="button"
          onClick={onClose}
          className="liquid-glass-pill flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-secondary)]"
          aria-label="Volver al chat"
        >
          <Keyboard className="h-4 w-4" />
        </button>
      </header>

      {/* Center Liquid Glass Orb */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 text-center">
        <div
          className={`liquid-glass flex h-36 w-36 flex-col items-center justify-center rounded-full ${
            isLive && !muted ? "animate-orb" : ""
          }`}
        >
          {isLive && !muted ? (
            <div className="flex h-8 items-center gap-1.5">
              <span className="animate-wave-1 h-5 w-1 rounded-full bg-[var(--text-primary)] opacity-80" />
              <span className="animate-wave-2 h-8 w-1 rounded-full bg-[var(--text-primary)] opacity-90" />
              <span className="animate-wave-3 h-6 w-1 rounded-full bg-[var(--text-primary)] opacity-80" />
              <span className="animate-wave-4 h-4 w-1 rounded-full bg-[var(--text-primary)] opacity-70" />
            </div>
          ) : muted ? (
            <MicOff className="h-7 w-7 text-[var(--text-muted)]" />
          ) : (
            <Sparkles className="h-7 w-7 animate-pulse text-[var(--text-secondary)]" />
          )}
        </div>

        <p className="mt-6 text-sm font-medium">
          {isConnecting
            ? `Conectando con ${agentName}...`
            : muted
              ? "Micrófono silenciado"
              : isLive
                ? "Te escucho"
                : "Listo para hablar"}
        </p>

        <div className="mt-3 flex min-h-[68px] w-full max-w-xs flex-col items-center justify-center gap-2">
          {liveUserDraft && (
            <p className="liquid-glass-pill rounded-2xl px-3.5 py-2 text-xs leading-relaxed">
              {liveUserDraft}
            </p>
          )}
          {liveAgentDraft && (
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {liveAgentDraft}
            </p>
          )}
          {!liveUserDraft && !liveAgentDraft && !voiceError && (
            <p className="text-xs text-[var(--text-muted)]">
              Conversá con calma sobre tu día, tareas o ideas.
            </p>
          )}
          {voiceError && (
            <p className="rounded-xl px-3 py-2 text-xs text-[var(--semantic-red)]">
              {voiceError}
            </p>
          )}
        </div>
      </div>

      {/* Bottom Controls */}
      <footer className="relative z-10 flex items-center justify-center gap-4 pb-2">
        <button
          type="button"
          onClick={onToggleMute}
          disabled={!isLive}
          className="liquid-glass-pill flex h-13 w-13 items-center justify-center rounded-full text-[var(--text-primary)] disabled:opacity-40"
          aria-label={muted ? "Activar micrófono" : "Silenciar micrófono"}
        >
          {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>

        <button
          type="button"
          onClick={onClose}
          className="liquid-glass-pill flex h-13 items-center gap-2 rounded-full px-6 text-sm font-medium text-[var(--text-primary)]"
        >
          <X className="h-4 w-4 text-[var(--semantic-red)]" />
          <span>Finalizar</span>
        </button>
      </footer>
    </div>
  );
}
