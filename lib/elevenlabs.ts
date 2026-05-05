const ELEVENLABS_CONVERSATION_URL =
  "https://api.elevenlabs.io/v1/convai/conversations";

export type TranscriptRole = "user" | "agent";

export type ElevenLabsTranscriptTurn = {
  role: TranscriptRole;
  message?: string | null;
  original_message?: string | null;
  multivoice_message?: {
    parts: Array<{ text: string; voice_label?: string | null }>;
  } | null;
};

export type ElevenLabsGetConversationResponse = {
  agent_id: string;
  agent_name?: string | null;
  conversation_id: string;
  transcript: ElevenLabsTranscriptTurn[];
  status?: string;
  metadata?: Record<string, unknown>;
};

export type FetchTranscriptResult = ElevenLabsGetConversationResponse & {
  formattedTranscript: string;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function extractTurnText(turn: ElevenLabsTranscriptTurn): string | null {
  const direct =
    turn.message?.trim() ||
    turn.original_message?.trim() ||
    (turn.multivoice_message?.parts ?? [])
      .map((p) => p.text?.trim())
      .filter(Boolean)
      .join(" ");

  return direct || null;
}

function formatTranscript(
  data: ElevenLabsGetConversationResponse,
): string {
  const personaLabel = data.agent_name?.trim() || "Prospect";
  const lines: string[] = [];

  for (const turn of data.transcript ?? []) {
    const text = extractTurnText(turn);
    if (!text) continue;

    if (turn.role === "user") {
      lines.push(`SDR: ${text}`);
    } else {
      lines.push(`${personaLabel}: ${text}`);
    }
  }

  return lines.join("\n");
}

/** True if at least one transcript turn has speakable text (SDR or agent). */
export function conversationHasDialogueText(
  data: ElevenLabsGetConversationResponse,
): boolean {
  for (const turn of data.transcript ?? []) {
    if (extractTurnText(turn)) return true;
  }
  return false;
}

/**
 * Fetches conversation details from ElevenLabs ConvAI, then returns the parsed
 * payload plus a dialogue string labeled `SDR:` / `{agent name}:` per turn.
 */
export async function fetchTranscript(
  conversationId: string,
): Promise<FetchTranscriptResult> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    throw new Error("ELEVENLABS_API_KEY is not set");
  }

  await sleep(3000);

  const res = await fetch(
    `${ELEVENLABS_CONVERSATION_URL}/${encodeURIComponent(conversationId)}`,
    {
      method: "GET",
      headers: {
        "xi-api-key": apiKey,
        Accept: "application/json",
      },
      cache: "no-store",
    },
  );

  const rawBody = await res.text();

  if (!res.ok) {
    throw new Error(
      `ElevenLabs GET conversation failed (${res.status}): ${rawBody.slice(0, 500)}`,
    );
  }

  let data: unknown;
  try {
    data = JSON.parse(rawBody) as unknown;
  } catch {
    throw new Error(
      `ElevenLabs response was not JSON: ${rawBody.slice(0, 200)}`,
    );
  }

  const parsed = data as ElevenLabsGetConversationResponse;
  const formattedTranscript = formatTranscript(parsed);

  return { ...parsed, formattedTranscript };
}
