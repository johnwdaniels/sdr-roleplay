"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ConversationProvider,
  useConversation,
} from "@elevenlabs/react";
import type { PersonaId } from "@/lib/personas";

type CallSessionProps = {
  agentId: string;
  personaId: PersonaId;
  personaName: string;
};

function isMicPermissionError(message: string, context?: unknown): boolean {
  const lower = message.toLowerCase();
  if (
    lower.includes("notallowed") ||
    lower.includes("permission denied") ||
    lower.includes("microphone")
  ) {
    return true;
  }
  if (
    typeof context === "object" &&
    context !== null &&
    "name" in context &&
    (context as { name?: string }).name === "NotAllowedError"
  ) {
    return true;
  }
  return false;
}

function formatMmSs(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function CallSession({ agentId, personaId, personaName }: CallSessionProps) {
  const router = useRouter();
  const conversationIdRef = useRef<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [micDenied, setMicDenied] = useState(false);

  const {
    startSession,
    endSession,
    status,
    message,
    isSpeaking,
    isListening,
    getId,
  } = useConversation({});

  useEffect(() => {
    if (status !== "connected") {
      setElapsedSec(0);
      return;
    }
    const started = Date.now();
    const tick = () => {
      setElapsedSec(Math.floor((Date.now() - started) / 1000));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [status]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 7000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const handleEndSessionFlow = useCallback(async () => {
    const conversationId = conversationIdRef.current;
    conversationIdRef.current = null;

    if (!conversationId) {
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch("/api/end-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, personaId }),
      });
      const payload: unknown = await res.json().catch(() => ({}));

      if (!res.ok) {
        const errMsg =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof (payload as { error: unknown }).error === "string"
            ? (payload as { error: string }).error
            : `Request failed (${res.status})`;
        setToast(errMsg);
        return;
      }

      if (
        typeof payload !== "object" ||
        payload === null ||
        typeof (payload as { reportId?: unknown }).reportId !== "string"
      ) {
        setToast("Invalid response from server.");
        return;
      }

      const { reportId } = payload as { reportId: string };
      router.push(`/report/${reportId}`);
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Failed to generate report.");
    } finally {
      setGenerating(false);
    }
  }, [personaId, router]);

  const handleStart = () => {
    if (!agentId.trim()) return;
    setMicDenied(false);
    setToast(null);

    startSession({
      agentId,
      // WebRTC/LiveKit often hits "negotiation timed out" on some networks; WebSocket
      // is more reliable for voice sessions with public agent IDs.
      connectionType: "websocket",
      onConnect: () => {
        setMicDenied(false);
        console.log("[CallWidget] connected", {
          personaId,
          personaName,
          agentId,
        });
        try {
          conversationIdRef.current = getId();
        } catch {
          conversationIdRef.current = null;
        }
      },
      onDisconnect: () => {
        void handleEndSessionFlow();
      },
      onError: (errMessage, context) => {
        if (isMicPermissionError(errMessage, context)) {
          setMicDenied(true);
          return;
        }
        const ctx =
          context === undefined
            ? ""
            : typeof context === "object"
              ? JSON.stringify(context)
              : String(context);
        setToast([errMessage, ctx].filter(Boolean).join(" "));
      },
    });
  };

  const handleEndClick = () => {
    endSession();
  };

  const liveLabel = (() => {
    if (status !== "connected") return "";
    if (isSpeaking) return "Speaking...";
    if (isListening) return "Listening...";
    return "Thinking...";
  })();

  const avatarState: "idle" | "speaking" | "listening" | "thinking" =
    status !== "connected"
      ? "idle"
      : isSpeaking
        ? "speaking"
        : isListening
          ? "listening"
          : "thinking";

  const avatarClass =
    avatarState === "idle"
      ? "bg-slate-800 ring-1 ring-slate-700"
      : avatarState === "speaking"
        ? "bg-emerald-950/80 ring-2 ring-emerald-500/70 shadow-[0_0_40px_-8px_rgba(16,185,129,0.45)] animate-pulse"
        : avatarState === "listening"
          ? "bg-slate-700 ring-2 ring-slate-400/60 shadow-[0_0_32px_-10px_rgba(148,163,184,0.35)] animate-pulse"
          : "bg-slate-800/90 ring-1 ring-slate-500/40 animate-pulse";

  const missingAgent = !agentId.trim();

  return (
    <div className="relative flex flex-col items-center gap-8">
      {generating && (
        <div
          className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-2xl bg-slate-950/85 backdrop-blur-sm"
          aria-live="polite"
        >
          <div
            className="h-10 w-10 animate-spin rounded-full border-2 border-slate-600 border-t-emerald-400"
            aria-hidden
          />
          <p className="text-sm font-medium text-slate-200">
            Generating coaching report...
          </p>
        </div>
      )}

      <div
        className={`flex h-40 w-40 items-center justify-center rounded-full transition-all duration-500 ${avatarClass}`}
        aria-label={`Call status: ${avatarState}`}
      >
        <span className="text-5xl select-none" aria-hidden>
          {status === "connected" ? "🎙️" : "●"}
        </span>
      </div>

      <p className="font-mono text-2xl tabular-nums tracking-wide text-slate-200">
        {status === "connected" ? formatMmSs(elapsedSec) : "00:00"}
      </p>

      {micDenied && (
        <p className="max-w-md text-center text-sm leading-relaxed text-amber-200/90">
          Mic access required to start a call. Refresh and allow when prompted.
        </p>
      )}

      {missingAgent && (
        <p className="max-w-md text-center text-sm text-red-300/90">
          Missing agent ID for this persona. Set{" "}
          <code className="rounded bg-slate-800 px-1 py-0.5 font-mono text-xs">
            NEXT_PUBLIC_AGENT_ID_*
          </code>{" "}
          in <code className="font-mono text-xs">.env.local</code>.
        </p>
      )}

      {status === "connected" ? (
        <button
          type="button"
          onClick={handleEndClick}
          disabled={generating}
          className="min-h-14 w-full max-w-sm rounded-xl bg-red-600 px-8 py-4 text-lg font-semibold text-white shadow-lg transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          End call
        </button>
      ) : (
        <button
          type="button"
          onClick={handleStart}
          disabled={missingAgent || status === "connecting" || generating}
          className="min-h-14 w-full max-w-sm rounded-xl bg-emerald-600 px-8 py-4 text-lg font-semibold text-white shadow-lg transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {status === "connecting" ? "Connecting..." : "Start practice call"}
        </button>
      )}

      <p className="min-h-[1.25rem] text-center text-sm text-slate-400">
        {liveLabel}
      </p>

      {status === "error" && message && (
        <p className="text-center text-sm text-red-300/90">{message}</p>
      )}

      {toast && (
        <div
          role="alert"
          className="fixed bottom-6 left-1/2 z-50 max-w-md -translate-x-1/2 rounded-lg border border-red-800/80 bg-red-950/95 px-4 py-3 text-sm text-red-100 shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export function CallWidget({
  agentId,
  personaId,
  personaName,
}: CallSessionProps) {
  return (
    <ConversationProvider>
      <CallSession
        agentId={agentId}
        personaId={personaId}
        personaName={personaName}
      />
    </ConversationProvider>
  );
}
