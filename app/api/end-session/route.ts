import { NextResponse } from "next/server";
import { fetchTranscript } from "@/lib/elevenlabs";
import { generateCoachingReport } from "@/lib/coaching";
import { saveReport } from "@/lib/storage";
import { PERSONAS, type PersonaId } from "@/lib/personas";

type EndSessionBody = {
  conversationId?: string;
  personaId?: string;
};

function isPersonaId(id: string): id is PersonaId {
  return PERSONAS.some((p) => p.id === id);
}

export async function POST(request: Request) {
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
  if (!personaId || !isPersonaId(personaId)) {
    return NextResponse.json({ error: "Invalid personaId" }, { status: 400 });
  }

  const persona = PERSONAS.find((p) => p.id === personaId);
  if (!persona) {
    return NextResponse.json({ error: "Persona not found" }, { status: 400 });
  }

  try {
    const { formattedTranscript } = await fetchTranscript(conversationId);
    const report = await generateCoachingReport(formattedTranscript, persona);
    const reportId = crypto.randomUUID();
    await saveReport(reportId, report);
    return NextResponse.json({ reportId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
