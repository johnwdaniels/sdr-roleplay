import Link from "next/link";
import { notFound } from "next/navigation";
import { PERSONAS } from "@/lib/personas";
import { CallWidget } from "@/components/CallWidget";

type PageProps = {
  params: Promise<{ personaId: string }>;
};

export default async function PracticePage({ params }: PageProps) {
  const { personaId } = await params;
  const persona = PERSONAS.find((p) => p.id === personaId);

  if (!persona) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-2xl">
      <header className="mb-8 border-b border-slate-800 pb-6">
        <Link
          href="/"
          className="mb-4 inline-block text-sm font-medium text-emerald-400/90 transition hover:text-emerald-300"
        >
          ← Back
        </Link>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
          <span className="text-4xl leading-none" aria-hidden>
            {persona.emoji}
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-50">
              {persona.name}
            </h1>
            <p className="mt-1 text-sm leading-relaxed text-slate-400">
              {persona.role}
            </p>
          </div>
        </div>
      </header>

      <p className="mb-8 text-center text-base leading-relaxed text-slate-400">
        When you&apos;re ready, click Start. The mic activates immediately. End
        the call when you&apos;d naturally hang up — you&apos;ll get a coaching
        report.
      </p>

      <CallWidget
        agentId={persona.agentId}
        personaId={persona.id}
        personaName={persona.name}
      />
    </div>
  );
}
