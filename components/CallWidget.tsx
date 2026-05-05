"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ConversationProvider,
  useConversation,
} from "@elevenlabs/react";
import type { PersonaId } from "@/lib/personas";
import { cn } from "@/lib/cn";

const GENERATING_MESSAGES = [
  "Reviewing the transcript...",
  "Scoring discovery and objection handling...",
  "Drafting your coaching notes...",
] as const;

export type CallWidgetOverrides = {
  systemPrompt: string;
  firstMessage: string;
};

type CallWidgetStaticProps = {
  agentId: string;
  displayName: string;
  personaId: PersonaId;
  customPersonaId?: undefined;
  overrides?: undefined;
};

type CallWidgetCustomProps = {
  agentId: string;
  displayName: string;
  personaId?: undefined;
  customPersonaId: string;
  overrides: CallWidgetOverrides;
};

export type CallWidgetProps = CallWidgetStaticProps | CallWidgetCustomProps;

function isCustomCall(
  props: CallWidgetProps,
): props is CallWidgetCustomProps {
  return props.customPersonaId !== undefined;
}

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

type CallSessionProps = CallWidgetProps;

function CallSession(props: CallSessionProps) {
  const { agentId, displayName } = props;
  const router = useRouter();
  const conversationIdRef = useRef<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [generatingStep, setGeneratingStep] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [micDenied, setMicDenied] = useState(false);
  const [micUnsupported, setMicUnsupported] = useState(false);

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
    if (typeof navigator === "undefined") return;
    const md = navigator.mediaDevices;
    if (!md || typeof md.getUserMedia !== "function") {
      setMicUnsupported(true);
    }
  }, []);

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

  useEffect(() => {
    if (!generating) {
      setGeneratingStep(0);
      return;
    }
    const id = window.setInterval(() => {
      setGeneratingStep((s) => (s + 1) % GENERATING_MESSAGES.length);
    }, 2500);
    return () => window.clearInterval(id);
  }, [generating]);

  const handleEndSessionFlow = useCallback(async () => {
    const conversationId = conversationIdRef.current;
    conversationIdRef.current = null;

    if (!conversationId) {
      return;
    }

    setGenerating(true);
    setGeneratingStep(0);
    try {
      const body = isCustomCall(props)
        ? { conversationId, customPersonaId: props.customPersonaId }
        : { conversationId, personaId: props.personaId };

      const res = await fetch("/api/end-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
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
      router.push(`/report/${encodeURIComponent(reportId)}`);
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Failed to generate report.");
    } finally {
      setGenerating(false);
    }
  }, [props, router]);

  const micBlocked = micUnsupported || micDenied;

  const handleStart = () => {
    if (!agentId.trim() || micBlocked) return;
    setToast(null);

    const callbacks = {
      connectionType: "websocket" as const,
      onConnect: () => {
        setMicDenied(false);
        console.log("[CallWidget] connected", {
          displayName,
          agentId,
          mode: isCustomCall(props) ? "custom" : "static",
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
      onError: (errMessage: string, context?: unknown) => {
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
    };

    if (isCustomCall(props)) {
      startSession({
        agentId,
        overrides: {
          agent: {
            prompt: { prompt: props.overrides.systemPrompt },
            firstMessage: props.overrides.firstMessage,
          },
        },
        ...callbacks,
      });
    } else {
      startSession({
        agentId,
        ...callbacks,
      });
    }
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
      ? "bg-surface ring-1 ring-line2"
      : avatarState === "speaking"
        ? "bg-accent/10 ring-2 ring-accent/50 shadow-[0_0_48px_-10px_rgba(94,234,212,0.45)] animate-pulse"
        : avatarState === "listening"
          ? "bg-lavender/10 ring-2 ring-lavender/40 shadow-[0_0_40px_-12px_rgba(167,139,250,0.35)] animate-pulse"
          : "bg-surface ring-1 ring-line3 animate-pulse";

  const missingAgent = !agentId.trim();

  return (
    <div className="relative flex flex-col items-center gap-8">
      {generating && (
        <div
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-canvas/95 px-6 backdrop-blur-md"
          aria-live="assertive"
          aria-busy="true"
        >
          <div
            className="h-12 w-12 animate-spin rounded-full border-2 border-line2 border-t-accent"
            aria-hidden
          />
          <p className="text-center text-lg font-semibold tracking-tight text-fg">
            Generating coaching report...
          </p>
          <p
            key={generatingStep}
            className="max-w-md text-center text-base text-fg2 transition-opacity duration-300"
          >
            {GENERATING_MESSAGES[generatingStep]}
          </p>
        </div>
      )}

      <div
        className={cn(
          "flex h-40 w-40 items-center justify-center rounded-full transition-all duration-500",
          avatarClass,
        )}
        aria-label={`Call status: ${avatarState}`}
      >
        <span className="text-5xl select-none" aria-hidden>
          {status === "connected" ? "🎙️" : "●"}
        </span>
      </div>

      <p className="font-mono text-2xl tabular-nums tracking-wide text-fg">
        {status === "connected" ? formatMmSs(elapsedSec) : "00:00"}
      </p>

      {micBlocked && (
        <div className="max-w-lg rounded-xl border border-warn/25 bg-warn/5 px-5 py-4 text-center text-sm leading-relaxed text-fg">
          {micUnsupported ? (
            <p className="text-fg2">
              This browser doesn&apos;t support microphone access the way this
              app needs it. Try the latest{" "}
              <span className="font-semibold text-fg">Chrome</span> or{" "}
              <span className="font-semibold text-fg">Edge</span> on desktop.
            </p>
          ) : (
            <>
              <p className="text-fg2">
                Microphone access is required. Click the{" "}
                <span className="font-semibold text-fg">lock icon</span> in your
                address bar →{" "}
                <span className="font-semibold text-fg">Site settings</span> →{" "}
                <span className="font-semibold text-fg">Microphone</span> →{" "}
                <span className="font-semibold text-fg">Allow</span>.
              </p>
              <button
                type="button"
                onClick={() => setMicDenied(false)}
                className="mt-4 font-mono text-xs font-semibold uppercase tracking-widest text-accent underline-offset-2 hover:text-lavender hover:underline"
              >
                I&apos;ve allowed the microphone — enable Start
              </button>
            </>
          )}
        </div>
      )}

      {missingAgent && (
        <p className="max-w-md text-center text-sm text-danger">
          Missing agent ID for this persona. Set{" "}
          <code className="rounded-md border border-line bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-fg2">
            NEXT_PUBLIC_AGENT_ID_*
          </code>{" "}
          in <code className="font-mono text-[11px] text-fg2">.env.local</code>.
        </p>
      )}

      {status === "connected" ? (
        <button
          type="button"
          onClick={handleEndClick}
          disabled={generating}
          className={cn(
            "min-h-14 w-full max-w-sm rounded-xl px-8 py-4 font-mono text-sm font-semibold uppercase tracking-widest",
            "bg-danger text-canvas shadow-lg transition hover:brightness-110",
            "disabled:cursor-not-allowed disabled:opacity-50",
          )}
        >
          End call
        </button>
      ) : (
        <button
          type="button"
          onClick={handleStart}
          disabled={
            missingAgent ||
            status === "connecting" ||
            generating ||
            micBlocked
          }
          className={cn(
            "min-h-14 w-full max-w-sm rounded-xl px-8 py-4 font-mono text-sm font-semibold uppercase tracking-widest",
            "bg-accent text-canvas shadow-[0_0_40px_-12px_rgba(94,234,212,0.45)] transition hover:brightness-110",
            "disabled:cursor-not-allowed disabled:opacity-40",
          )}
        >
          {status === "connecting" ? "Connecting..." : "Start practice call"}
        </button>
      )}

      <p className="min-h-[1.25rem] text-center font-mono text-xs uppercase tracking-widest text-fg3">
        {liveLabel}
      </p>

      {status === "error" && message && (
        <p className="text-center text-sm text-danger">{message}</p>
      )}

      {toast && (
        <div
          role="alert"
          className="fixed bottom-6 left-1/2 z-[90] max-w-md -translate-x-1/2 rounded-xl border border-danger/30 bg-canvas/95 px-4 py-3 font-mono text-xs text-danger shadow-xl backdrop-blur-md"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

/**
 * Voice practice widget. When `overrides` is used (custom persona path), the
 * ElevenLabs agent in the dashboard must have **Allow Overrides** enabled for
 * system prompt and first message; otherwise the SDK silently uses the
 * dashboard prompt and the generated persona will not apply.
 */
export function CallWidget(props: CallWidgetProps) {
  return (
    <ConversationProvider>
      <CallSession {...props} />
    </ConversationProvider>
  );
}

