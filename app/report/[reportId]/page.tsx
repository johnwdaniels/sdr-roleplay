import Link from "next/link";
import { notFound } from "next/navigation";
import { getReport } from "@/lib/storage";
import type { CoachingReport } from "@/lib/coaching";

type PageProps = {
  params: Promise<{ reportId: string }>;
};

export default async function ReportPage({ params }: PageProps) {
  const { reportId } = await params;
  const data = await getReport<CoachingReport>(reportId);

  if (!data) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href="/"
        className="mb-6 inline-block text-sm font-medium text-emerald-400/90 transition hover:text-emerald-300"
      >
        ← Back home
      </Link>
      <h1 className="text-2xl font-bold text-slate-50">Coaching report</h1>
      <p className="mt-2 text-sm text-slate-400">
        Saved report ID: <span className="font-mono text-slate-300">{reportId}</span>
      </p>

      <section className="mt-8 rounded-xl border border-slate-800 bg-slate-900/50 p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Scores
        </h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          {(
            [
              ["Discovery", data.scores.discovery],
              ["Personalization", data.scores.personalization],
              ["Objection handling", data.scores.objectionHandling],
              ["Value articulation", data.scores.valueArticulation],
              ["CTA", data.scores.cta],
              ["Overall", data.scores.overall],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <dt className="text-slate-500">{label}</dt>
              <dd className="text-lg font-semibold text-slate-100">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-6 rounded-xl border border-slate-800 bg-slate-900/50 p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Follow-up
        </h2>
        <p className="mt-2 text-slate-200">
          <span className="font-medium capitalize">{data.wouldBookMeeting}</span>
          <span className="text-slate-400"> — </span>
          {data.wouldBookMeetingReasoning}
        </p>
        <p className="mt-4 text-sm leading-relaxed text-slate-300">
          <span className="font-semibold text-slate-400">Try next time: </span>
          {data.tryNextTime}
        </p>
      </section>
    </div>
  );
}
