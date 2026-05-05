"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Sparkles, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";

const STATUS_MESSAGES = [
  "Studying your prospect...",
  "Inferring their pain points...",
  "Drafting their objections...",
  "Setting up the call...",
] as const;

type CustomPersonaModalProps = {
  open: boolean;
  onClose: () => void;
};

export function CustomPersonaModal({ open, onClose }: CustomPersonaModalProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [company, setCompany] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [sourceSnippet, setSourceSnippet] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusIndex, setStatusIndex] = useState(0);

  const canSubmit = useMemo(() => {
    return (
      name.trim().length > 0 &&
      role.trim().length > 0 &&
      company.trim().length > 0
    );
  }, [name, role, company]);

  const resetForm = useCallback(() => {
    setName("");
    setRole("");
    setCompany("");
    setLinkedinUrl("");
    setSourceSnippet("");
    setSubmitting(false);
    setError(null);
    setStatusIndex(0);
  }, []);

  useEffect(() => {
    if (!open) {
      resetForm();
      return;
    }
    setError(null);
    setSubmitting(false);
    setStatusIndex(0);
  }, [open, resetForm]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !submitting) return;
    const id = window.setInterval(() => {
      setStatusIndex((i) => (i + 1) % STATUS_MESSAGES.length);
    }, 2000);
    return () => window.clearInterval(id);
  }, [open, submitting]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, submitting]);

  const handleBackdropPointerDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && !submitting) onClose();
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || submitting) return;
    setError(null);
    setSubmitting(true);
    setStatusIndex(0);
    try {
      const res = await fetch("/api/generate-persona", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          role: role.trim(),
          company: company.trim(),
          ...(linkedinUrl.trim() ? { linkedinUrl: linkedinUrl.trim() } : {}),
          ...(sourceSnippet.trim() ? { sourceSnippet: sourceSnippet.trim() } : {}),
        }),
      });
      let data: { customPersonaId?: string; error?: string };
      try {
        data = (await res.json()) as {
          customPersonaId?: string;
          error?: string;
        };
      } catch {
        throw new Error(`Request failed (${res.status})`);
      }
      if (!res.ok) {
        throw new Error(data.error ?? `Request failed (${res.status})`);
      }
      if (!data.customPersonaId) {
        throw new Error("Missing customPersonaId in response");
      }
      onClose();
      router.push(`/practice/custom/${data.customPersonaId}`);
    } catch (err) {
      setSubmitting(false);
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  }

  const labelClass =
    "mb-2 block font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-fg2";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onMouseDown={handleBackdropPointerDown}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="custom-persona-modal-title"
            className={cn(
              "relative max-h-[min(90vh,900px)] w-full max-w-2xl overflow-y-auto rounded-xl border border-line2",
              "bg-slate-950/90 p-8 shadow-[0_0_0_1px_rgba(255,255,255,0.04),0_24px_80px_-20px_rgba(0,0,0,0.65)]",
            )}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => !submitting && onClose()}
              disabled={submitting}
              className="absolute right-5 top-5 rounded-lg p-2 text-fg2 transition hover:bg-white/5 hover:text-fg disabled:opacity-40"
              aria-label="Close"
            >
              <X className="h-5 w-5" strokeWidth={1.75} />
            </button>

            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.25em] text-accent">
              // BUILD YOUR PROSPECT
            </p>
            <h2
              id="custom-persona-modal-title"
              className="mt-2 pr-10 text-2xl font-semibold tracking-tight text-fg"
            >
              Who are we calling?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-fg2">
              Drop in a real person — Claude will turn them into a prospect.
            </p>

            <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
              <div>
                <label htmlFor="cp-name" className={labelClass}>
                  Name
                </label>
                <input
                  id="cp-name"
                  name="name"
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="Sarah Chen"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={submitting}
                  className={cn(
                    "w-full rounded-lg border border-line bg-surface px-4 py-3 text-fg placeholder:text-fg3",
                    "outline-none transition focus:border-accent/50 focus:ring-2 focus:ring-accent/20",
                    "disabled:opacity-50",
                  )}
                />
              </div>

              <div>
                <label htmlFor="cp-role" className={labelClass}>
                  Job Title
                </label>
                <input
                  id="cp-role"
                  name="role"
                  type="text"
                  required
                  placeholder="VP of Customer Success"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  disabled={submitting}
                  className={cn(
                    "w-full rounded-lg border border-line bg-surface px-4 py-3 text-fg placeholder:text-fg3",
                    "outline-none transition focus:border-accent/50 focus:ring-2 focus:ring-accent/20",
                    "disabled:opacity-50",
                  )}
                />
              </div>

              <div>
                <label htmlFor="cp-company" className={labelClass}>
                  Company
                </label>
                <input
                  id="cp-company"
                  name="company"
                  type="text"
                  required
                  placeholder="Datadog"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  disabled={submitting}
                  className={cn(
                    "w-full rounded-lg border border-line bg-surface px-4 py-3 text-fg placeholder:text-fg3",
                    "outline-none transition focus:border-accent/50 focus:ring-2 focus:ring-accent/20",
                    "disabled:opacity-50",
                  )}
                />
              </div>

              <div>
                <label htmlFor="cp-linkedin" className={labelClass}>
                  LinkedIn URL
                </label>
                <input
                  id="cp-linkedin"
                  name="linkedinUrl"
                  type="url"
                  inputMode="url"
                  placeholder="https://linkedin.com/in/..."
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  disabled={submitting}
                  className={cn(
                    "w-full rounded-lg border border-line bg-surface px-4 py-3 text-fg placeholder:text-fg3",
                    "outline-none transition focus:border-accent/50 focus:ring-2 focus:ring-accent/20",
                    "disabled:opacity-50",
                  )}
                />
              </div>

              <div>
                <label htmlFor="cp-snippet" className={labelClass}>
                  Profile snippet
                </label>
                <textarea
                  id="cp-snippet"
                  name="sourceSnippet"
                  rows={4}
                  placeholder="Optional — paste their LinkedIn About section, headline, or any bio details. The more context, the more realistic your practice partner."
                  value={sourceSnippet}
                  onChange={(e) => setSourceSnippet(e.target.value)}
                  disabled={submitting}
                  className={cn(
                    "w-full resize-y rounded-lg border border-line bg-surface px-4 py-3 text-fg placeholder:text-fg3",
                    "outline-none transition focus:border-accent/50 focus:ring-2 focus:ring-accent/20",
                    "disabled:opacity-50",
                  )}
                />
                <p className="mt-2 text-xs leading-relaxed text-fg3">
                  Paste manually — we don&apos;t scrape LinkedIn (their ToS,
                  plus it&apos;s unreliable). The more you give us, the better
                  the result.
                </p>
              </div>

              {error && (
                <p className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
                  {error}
                </p>
              )}

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={!canSubmit || submitting}
                  className={cn(
                    "inline-flex w-full items-center justify-center gap-2 rounded-lg border border-accent/40",
                    "bg-accent/15 px-6 py-3.5 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-accent",
                    "shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] transition",
                    "hover:bg-accent/25 hover:border-accent/55 disabled:pointer-events-none disabled:opacity-40",
                    "md:w-auto md:min-w-[240px]",
                  )}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
                      GENERATING...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 shrink-0" aria-hidden />
                      GENERATE PROSPECT
                    </>
                  )}
                </button>

                <AnimatePresence mode="wait">
                  {submitting && (
                    <motion.p
                      key={STATUS_MESSAGES[statusIndex]}
                      className="mt-4 text-center text-sm text-fg2"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.35 }}
                    >
                      {STATUS_MESSAGES[statusIndex]}
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
