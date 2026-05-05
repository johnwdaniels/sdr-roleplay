import { NextRequest, NextResponse } from "next/server";
import {
  conversationHasDialogueText,
  fetchTranscript,
} from "@/lib/elevenlabs";
import { generateCoachingReport } from "@/lib/coaching";
import { saveReport } from "@/lib/storage";
import { PERSONAS } from "@/lib/personas";

type EndSessionBody = {
  conversationId?: string;
  personaId?: string;
};

export async function POST(request: NextRequest) {
  try {
    let body: EndSessionBody;
    try {
      body = (await request.json()) as EndSessionBody;
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const conversationId = body.conversationId?.trim();
    const personaId = body.personaId?.trim();

    if (!conversationId) {
      return NextResponse.json(
        { error: "conversationId is required" },
        { status: 400 },
      );
    }
    if (!personaId) {
      return NextResponse.json(
        { error: "personaId is required" },
        { status: 400 },
      );
    }

    const persona = PERSONAS.find((p) => p.id === personaId);
    if (!persona) {
      return NextResponse.json({ error: "Persona not found" }, { status: 404 });
    }

    const fetchResult = await fetchTranscript(conversationId);
    const formatted = fetchResult.formattedTranscript.trim();

    let transcriptForModel = formatted;
    if (!conversationHasDialogueText(fetchResult)) {
      transcriptForModel = [
        "[NO TRANSCRIPT CAPTURED]",
        "",
        "No spoken dialogue from the SDR or prospect was available for this session. Possible reasons: the call ended before any exchange, the transcript was not ready yet, only non-spoken events were logged, or a connection issue.",
        "",
        "Produce a full coaching report anyway: use low scores (typically 1–3) where you cannot observe behavior, state clearly that feedback is limited by missing evidence, and give concrete next steps (e.g. run a longer call with working mic, wait a few seconds after hang-up before ending, verify agent and network).",
      ].join("\n");
    }

    const report = await generateCoachingReport(transcriptForModel, persona);
    const reportId = `rpt_${conversationId}`;

    await saveReport(reportId, {
      report,
      transcript: formatted || transcriptForModel,
      persona,
      createdAt: Date.now(),
    });

    return NextResponse.json({ reportId });
  } catch (err) {
    console.error("[api/end-session]", err);
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
