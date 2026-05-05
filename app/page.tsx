import Link from "next/link";
import { PERSONAS } from "@/lib/personas";

function difficultyPillClasses(difficulty: string): string {
  switch (difficulty) {
    case "Hard":
      return "border-red-500/40 bg-red-500/15 text-red-300";
    case "Technical":
      return "border-amber-500/40 bg-amber-500/15 text-amber-300";
    case "Warm":
      return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
    default:
      return "border-slate-600 bg-slate-800/80 text-slate-300";
  }
}

export default function Home() {
  return (
    <div className="flex flex-col pb-8">
      <header className="mx-auto mb-12 max-w-3xl text-center">
        <h1 className="text-4xl font-bold tracking-tight text-slate-50 sm:text-5xl">
          SDR Role-Play Coach
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-slate-400 sm:text-xl">
          Practice cold calls against five real-world prospect personas. Get
          coached afterward by Claude.
        </p>
      </header>

      <section
        className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
        aria-label="Personas"
      >
        {PERSONAS.map((persona) => (
          <Link
            key={persona.id}
            href={`/practice/${persona.id}`}
            className="group flex h-full flex-col rounded-xl border border-slate-800 bg-slate-900/40 p-6 shadow-sm transition duration-200 hover:-translate-y-[2px] hover:border-emerald-500 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
          >
            <span className="text-5xl leading-none" aria-hidden>
              {persona.emoji}
            </span>
            <h2 className="mt-4 text-xl font-semibold text-slate-100">
              {persona.name}
            </h2>
            <p className="mt-1 text-sm leading-snug text-slate-400">
              {persona.role}
            </p>
            <span
              className={`mt-3 inline-flex w-fit rounded-full border px-2.5 py-0.5 text-xs font-medium ${difficultyPillClasses(persona.difficulty)}`}
            >
              {persona.difficulty}
            </span>
            <p className="mt-4 flex-1 text-sm leading-relaxed text-slate-400">
              {persona.blurb}
            </p>
          </Link>
        ))}
      </section>

      <footer className="mt-16 text-center text-sm text-slate-500">
        Built with ElevenAgents · Coached by Claude
      </footer>
    </div>
  );
}
