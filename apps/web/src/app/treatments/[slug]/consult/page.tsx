"use client";

import { useState, useEffect, Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";

interface Question {
  id: string;
  questionText: string;
  type: "single_choice" | "multiple_choice" | "text" | "boolean" | "number_range";
  options: { label: string; value: string }[] | null;
  isRequired: boolean;
  orderIndex: number;
}

interface Template {
  id: string;
  title: string;
  version: number;
}

const QUESTION_TYPE_LABELS: Record<string, string> = {
  single_choice: "Select one",
  multiple_choice: "Select all that apply",
  text: "Your answer",
  boolean: "Yes / No",
  number_range: "Enter a number",
};

export default function TreatmentConsultPage() {
  return (
    <AuthGuard>
      <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center">Loading…</div>}>
        <TreatmentConsultContent />
      </Suspense>
    </AuthGuard>
  );
}

function TreatmentConsultContent() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const searchParams = useSearchParams();
  // The variant the patient selected on the treatment page. Carried through to
  // the consultation so payment uses the actual selection, not a default.
  const selectedVariantId = searchParams?.get("variantId") || "";
  const router = useRouter();

  const [treatmentName, setTreatmentName] = useState("");
  const [template, setTemplate] = useState<Template | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (slug) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const treatment = await apiFetch<{ id: string; name: string }>(`/catalog/treatments/${slug}`);
      setTreatmentName(treatment.name || "");
      const data = await apiFetch<{ template: Template | null; questions: Question[] }>(
        `/questionnaire/${slug}`,
      );
      setTemplate(data.template);
      setQuestions(data.questions || []);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to load consultation");
    } finally {
      setLoading(false);
    }
  };

  const setAnswer = (questionId: string, value: unknown) =>
    setAnswers((prev) => ({ ...prev, [questionId]: value }));

  const toggleMulti = (questionId: string, value: string) => {
    const current = (answers[questionId] as string[] | undefined) || [];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    setAnswer(questionId, next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    for (const q of questions) {
      if (!q.isRequired) continue;
      const v = answers[q.id];
      const empty =
        v === undefined ||
        v === null ||
        v === "" ||
        (Array.isArray(v) && v.length === 0);
      if (empty) {
        setError("Please answer all required questions before submitting.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const treatment = await apiFetch<{ id: string }>(`/catalog/treatments/${slug}`);
      const consultation = await apiFetch<{ id: string }>("/consultations", {
        method: "POST",
        body: JSON.stringify({
          treatmentId: treatment.id,
          selectedVariantId: selectedVariantId || undefined,
        }),
      });
      const payload = questions.map((q) => ({
        questionId: q.id,
        value: answers[q.id],
      }));
      await apiFetch(`/consultations/${consultation.id}/questionnaire`, {
        method: "POST",
        body: JSON.stringify({ answers: payload }),
      });
      router.push(`/account/consultations/${consultation.id}`);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to submit consultation");
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
          <p className="text-text-secondary">Loading consultation…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface-warm min-h-screen">
      <div className="container-page py-8 sm:py-12">
        <nav className="flex items-center gap-2 text-sm text-text-secondary mb-8">
          <Link href="/treatments" className="hover:text-primary transition-colors">Treatments</Link>
          <svg className="w-4 h-4 text-text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
          <Link href={`/treatments/${slug}`} className="hover:text-primary transition-colors">{treatmentName || "Treatment"}</Link>
          <svg className="w-4 h-4 text-text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
          <span className="text-text-primary font-medium">Consultation</span>
        </nav>

        <div className="max-w-2xl mx-auto">
          <h1 className="font-display text-display-sm font-bold text-text-primary mb-2">
            Start your consultation
          </h1>
          <p className="text-text-secondary mb-8">
            Answer a few health questions about your condition. It&apos;s free, confidential, and reviewed by a UK-registered doctor — usually within hours.
          </p>

          {error && (
            <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-sm text-error mb-6">{error}</div>
          )}

          {!template ? (
            <div className="bg-white rounded-2xl shadow-card p-10 text-center">
              <h2 className="font-display text-lg font-bold text-text-primary mb-2">No questionnaire available</h2>
              <p className="text-text-secondary mb-6">
                This treatment doesn&apos;t have a consultation questionnaire set up yet. Please check back soon or browse other treatments.
              </p>
              <Link href={`/treatments/${slug}`} className="btn-primary inline-flex">Back to treatment</Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="bg-white rounded-2xl shadow-card p-6 sm:p-8">
                <h2 className="font-display text-lg font-semibold text-text-primary mb-1">{template.title}</h2>
                <p className="text-xs text-text-muted mb-6">Version {template.version}</p>

                {questions.map((q) => (
                  <div key={q.id} className="mb-6 pb-6 border-b border-gray-100 last:border-0 last:mb-0 last:pb-0">
                    <label className="block font-medium text-text-primary mb-3">
                      {q.questionText}
                      {q.isRequired && <span className="text-error ml-1">*</span>}
                    </label>

                    {q.type === "single_choice" && (
                      <div className="space-y-2">
                        {(q.options || []).map((opt) => (
                          <label key={opt.value} className="flex items-center gap-3 p-3 rounded-xl border border-gray-200 hover:border-primary/40 cursor-pointer">
                            <input
                              type="radio"
                              name={q.id}
                              value={opt.value}
                              checked={answers[q.id] === opt.value}
                              onChange={() => setAnswer(q.id, opt.value)}
                              className="accent-primary"
                            />
                            <span className="text-sm text-text-secondary">{opt.label}</span>
                          </label>
                        ))}
                      </div>
                    )}

                    {q.type === "multiple_choice" && (
                      <div className="space-y-2">
                        {(q.options || []).map((opt) => {
                          const selected = (answers[q.id] as string[] | undefined)?.includes(opt.value) || false;
                          return (
                            <label key={opt.value} className="flex items-center gap-3 p-3 rounded-xl border border-gray-200 hover:border-primary/40 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={selected}
                                onChange={() => toggleMulti(q.id, opt.value)}
                                className="accent-primary"
                              />
                              <span className="text-sm text-text-secondary">{opt.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    {q.type === "boolean" && (
                      <div className="space-y-2">
                        {[
                          { label: "Yes", value: "true" },
                          { label: "No", value: "false" },
                        ].map((opt) => (
                          <label key={opt.value} className="flex items-center gap-3 p-3 rounded-xl border border-gray-200 hover:border-primary/40 cursor-pointer">
                            <input
                              type="radio"
                              name={q.id}
                              value={opt.value}
                              checked={answers[q.id] === opt.value}
                              onChange={() => setAnswer(q.id, opt.value)}
                              className="accent-primary"
                            />
                            <span className="text-sm text-text-secondary">{opt.label}</span>
                          </label>
                        ))}
                      </div>
                    )}

                    {q.type === "text" && (
                      <textarea
                        value={(answers[q.id] as string) || ""}
                        onChange={(e) => setAnswer(q.id, e.target.value)}
                        rows={3}
                        className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm focus:outline-none focus:border-primary"
                        placeholder={QUESTION_TYPE_LABELS[q.type]}
                      />
                    )}

                    {q.type === "number_range" && (
                      <input
                        type="number"
                        value={(answers[q.id] as string) || ""}
                        onChange={(e) => setAnswer(q.id, e.target.value)}
                        className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm focus:outline-none focus:border-primary"
                        placeholder={QUESTION_TYPE_LABELS[q.type]}
                      />
                    )}
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary text-base px-8 py-3.5 inline-flex disabled:opacity-60"
              >
                {submitting ? "Submitting…" : "Submit consultation"}
              </button>
            </form>
          )}

          <div className="mt-6 text-center">
            <Link href="/account" className="text-sm text-text-secondary hover:text-primary">← Back to My Account</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
