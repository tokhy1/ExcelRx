"use client";

import { useState, useEffect, Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  Button,
  SafetyStrip,
} from "@excelrx/ui";
import { ArrowRight, ShieldCheck, UserCheck, AlertCircle } from "lucide-react";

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
  single_choice: "Select one option",
  multiple_choice: "Select all that apply",
  text: "Enter your response",
  boolean: "Select Yes or No",
  number_range: "Enter a number",
};

export default function TreatmentConsultPage() {
  return (
    <AuthGuard>
      <Suspense
        fallback={
          <div className="min-h-[70vh] flex items-center justify-center bg-surface-brand">
            <div className="text-center space-y-3">
              <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
              <p className="text-sm font-semibold text-ink-muted">Loading consultation questionnaire...</p>
            </div>
          </div>
        }
      >
        <TreatmentConsultContent />
      </Suspense>
    </AuthGuard>
  );
}

function TreatmentConsultContent() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const searchParams = useSearchParams();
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
  }, [slug]);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const treatment = await apiFetch<{ id: string; name: string }>(`/catalog/treatments/${slug}`);
      setTreatmentName(treatment.name || "");
      const data = await apiFetch<{ template: Template | null; questions: Question[] }>(
        `/questionnaire/${slug}`
      );
      setTemplate(data.template);
      setQuestions(data.questions || []);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to load consultation questionnaire");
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
        setError("Please answer all required clinical questions before submitting.");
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
      <div className="min-h-[70vh] flex items-center justify-center bg-surface-brand">
        <div className="text-center space-y-3">
          <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
          <p className="text-sm font-semibold text-ink-muted">Loading questionnaire...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <section className="bg-surface-brand pt-36 pb-12 sm:pt-40 sm:pb-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <Breadcrumb className="mb-6">
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="/">Home</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="/treatments">Treatments</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href={`/treatments/${slug}`}>{treatmentName || "Treatment"}</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Consultation</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
            Confidential Clinical Assessment
          </span>
          <h1 className="text-3xl font-extrabold text-ink-primary sm:text-4xl mt-2">
            {treatmentName ? `${treatmentName} Consultation` : "Medical Consultation"}
          </h1>
          <p className="mt-3 text-sm text-ink-secondary leading-relaxed">
            Please answer every question truthfully. Every response is assessed by a GMC-registered UK doctor to ensure treatment is safe for your health profile.
          </p>
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          {error && (
            <div className="mb-8 flex items-center gap-3 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold">
              <AlertCircle className="size-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!template ? (
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-10 text-center shadow-sm">
              <h2 className="text-xl font-extrabold text-ink-primary mb-2">No active questionnaire found</h2>
              <p className="text-sm text-ink-secondary mb-6">
                A consultation form for this category is currently being updated by our medical team. Please check back soon or browse our other clinical categories.
              </p>
              <Link
                href={`/treatments/${slug}`}
                className="inline-flex items-center gap-2 rounded-full bg-primary-brand px-7 py-3 text-sm font-bold text-surface-brand hover:bg-accent-brand hover:text-ink-primary transition-all"
              >
                Back to Treatment Details
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-8">
              <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
                <div className="flex items-center justify-between pb-6 border-b border-slate-100 mb-8">
                  <div>
                    <h2 className="text-lg font-extrabold text-ink-primary">{template.title}</h2>
                    <p className="text-xs text-ink-muted mt-0.5">Clinical Protocol Version {template.version}</p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-accent-brand bg-accent-brand/10 px-3 py-1 rounded-full">
                    <ShieldCheck className="size-4" />
                    <span>GMC Compliant</span>
                  </div>
                </div>

                <div className="space-y-8">
                  {questions.map((q, idx) => (
                    <div key={q.id} className="space-y-3 pb-6 border-b border-slate-100 last:border-0 last:pb-0">
                      <label className="block text-sm font-extrabold text-ink-primary leading-snug">
                        <span className="text-accent-brand mr-2 font-mono font-bold">{idx + 1}.</span>
                        {q.questionText}
                        {q.isRequired && <span className="text-red-500 ml-1 font-bold">*</span>}
                      </label>

                      {/* Single Choice */}
                      {q.type === "single_choice" && (
                        <div className="space-y-2.5 pt-1">
                          {(q.options || []).map((opt) => {
                            const isChecked = answers[q.id] === opt.value;
                            return (
                              <label
                                key={opt.value}
                                className={`flex items-center gap-3.5 p-4 rounded-2xl border-2 transition-all cursor-pointer ${
                                  isChecked
                                    ? "border-accent-brand bg-accent-brand/5 shadow-xs"
                                    : "border-slate-200 hover:border-slate-300 bg-surface-brand"
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={q.id}
                                  value={opt.value}
                                  checked={isChecked}
                                  onChange={() => setAnswer(q.id, opt.value)}
                                  className="size-4 text-accent-brand accent-accent-brand focus:ring-accent-brand"
                                />
                                <span className="text-sm font-semibold text-ink-primary">{opt.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {/* Multiple Choice */}
                      {q.type === "multiple_choice" && (
                        <div className="space-y-2.5 pt-1">
                          {(q.options || []).map((opt) => {
                            const selected = (answers[q.id] as string[] | undefined)?.includes(opt.value) || false;
                            return (
                              <label
                                key={opt.value}
                                className={`flex items-center gap-3.5 p-4 rounded-2xl border-2 transition-all cursor-pointer ${
                                  selected
                                    ? "border-accent-brand bg-accent-brand/5 shadow-xs"
                                    : "border-slate-200 hover:border-slate-300 bg-surface-brand"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  onChange={() => toggleMulti(q.id, opt.value)}
                                  className="size-4 rounded text-accent-brand accent-accent-brand focus:ring-accent-brand"
                                />
                                <span className="text-sm font-semibold text-ink-primary">{opt.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {/* Boolean */}
                      {q.type === "boolean" && (
                        <div className="grid grid-cols-2 gap-3 pt-1">
                          {[
                            { label: "Yes", value: "true" },
                            { label: "No", value: "false" },
                          ].map((opt) => {
                            const isChecked = answers[q.id] === opt.value;
                            return (
                              <label
                                key={opt.value}
                                className={`flex items-center justify-center gap-3 p-4 rounded-2xl border-2 transition-all cursor-pointer text-center ${
                                  isChecked
                                    ? "border-accent-brand bg-accent-brand/5 font-bold"
                                    : "border-slate-200 hover:border-slate-300 bg-surface-brand font-semibold"
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={q.id}
                                  value={opt.value}
                                  checked={isChecked}
                                  onChange={() => setAnswer(q.id, opt.value)}
                                  className="size-4 text-accent-brand accent-accent-brand"
                                />
                                <span className="text-sm text-ink-primary">{opt.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {/* Text */}
                      {q.type === "text" && (
                        <textarea
                          value={(answers[q.id] as string) || ""}
                          onChange={(e) => setAnswer(q.id, e.target.value)}
                          rows={3}
                          className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none focus:ring-2 focus:ring-accent-brand/20 transition-all"
                          placeholder="Please provide specific clinical details here..."
                        />
                      )}

                      {/* Number Range */}
                      {q.type === "number_range" && (
                        <input
                          type="number"
                          value={(answers[q.id] as string) || ""}
                          onChange={(e) => setAnswer(q.id, e.target.value)}
                          className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none focus:ring-2 focus:ring-accent-brand/20 transition-all"
                          placeholder="Enter a number..."
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <Link
                  href={`/treatments/${slug}`}
                  className="text-sm font-semibold text-ink-muted hover:text-ink-primary transition-colors text-center sm:text-left"
                >
                  &larr; Return to treatment overview
                </Link>
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={submitting}
                  className="w-full sm:w-auto"
                >
                  <span>{submitting ? "Submitting Assessment..." : "Submit Consultation to Doctor"}</span>
                  <ArrowRight className="size-4 ml-1" />
                </Button>
              </div>
            </form>
          )}
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
