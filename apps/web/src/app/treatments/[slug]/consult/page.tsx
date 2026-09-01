"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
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
import {
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  Calendar,
  HelpCircle,
  Info,
} from "lucide-react";

export interface OptionItem {
  label: string;
  value: string;
}

export interface ClinicalRule {
  operator?: string;
  value?: any;
  action?: "flag" | "refer" | "reject";
  message?: string;
}

export interface QuestionCondition {
  dependsOnQuestionId?: string;
  answerValue?: string;
}

export interface Question {
  id: string;
  questionText: string;
  type: "single_choice" | "multiple_choice" | "text" | "boolean" | "number_range" | "date" | string;
  options: any | null; // OptionItem[] or { items: OptionItem[], helpText?: string }
  isRequired: boolean;
  orderIndex: number;
  flagRules: any | null; // ClinicalRule[] or { rules?: ClinicalRule[], condition?: QuestionCondition }
}

export interface Template {
  id: string;
  title: string;
  version: number;
}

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

  // Helper to extract options and helpText for a question
  const parseQuestionConfig = (q: Question) => {
    let items: OptionItem[] = [];
    let helpText: string | null = null;

    if (q.options) {
      if (Array.isArray(q.options)) {
        items = q.options.map((o: any) =>
          typeof o === "string"
            ? { label: o, value: o.toLowerCase().replace(/\s+/g, "_") }
            : { label: o.label || String(o.value || ""), value: String(o.value || o.label || "") }
        );
      } else if (typeof q.options === "object") {
        helpText = (q.options as any).helpText || null;
        if (Array.isArray((q.options as any).items)) {
          items = (q.options as any).items.map((o: any) => ({
            label: o.label || String(o.value || ""),
            value: String(o.value || o.label || ""),
          }));
        }
      }
    }

    if (q.type === "boolean" && items.length === 0) {
      items = [
        { label: "Yes", value: "yes" },
        { label: "No", value: "no" },
      ];
    }

    // Parse flag rules and conditions
    let rules: ClinicalRule[] = [];
    let condition: QuestionCondition | null = null;

    if (q.flagRules) {
      if (Array.isArray(q.flagRules)) {
        rules = q.flagRules.filter((r) => r && r.action);
        const condObj = q.flagRules.find((r) => r && r.condition)?.condition;
        if (condObj && condObj.dependsOnQuestionId) {
          condition = condObj;
        }
      } else if (typeof q.flagRules === "object") {
        if (Array.isArray((q.flagRules as any).rules)) {
          rules = (q.flagRules as any).rules;
        }
        if ((q.flagRules as any).condition?.dependsOnQuestionId) {
          condition = (q.flagRules as any).condition;
        }
      }
    }

    return { items, helpText, rules, condition };
  };

  // Check if a question is currently visible based on conditional branching
  const isQuestionVisible = (q: Question): boolean => {
    const { condition } = parseQuestionConfig(q);
    if (!condition || !condition.dependsOnQuestionId) return true;

    const parentAnswer = answers[condition.dependsOnQuestionId];
    if (parentAnswer === undefined || parentAnswer === null || parentAnswer === "") return false;

    const expected = String(condition.answerValue || "").trim().toLowerCase();
    const actual = String(parentAnswer).trim().toLowerCase();

    // Support boolean variations (yes/true, no/false)
    if (expected === "yes" && (actual === "yes" || actual === "true")) return true;
    if (expected === "no" && (actual === "no" || actual === "false")) return true;

    return actual === expected;
  };

  // Visible questions ordered by sequence
  const visibleQuestions = useMemo(() => {
    return questions.filter(isQuestionVisible);
  }, [questions, answers]);

  // Evaluate active clinical warnings and blocking rules
  const clinicalStatus = useMemo(() => {
    const warnings: Array<{ questionId: string; message: string; isBlock: boolean }> = [];
    let isBlocked = false;

    for (const q of visibleQuestions) {
      const { rules } = parseQuestionConfig(q);
      const val = answers[q.id];
      if (val === undefined || val === null || val === "") continue;

      for (const rule of rules) {
        let match = false;
        const actualStr = String(val).trim().toLowerCase();
        const ruleValStr = String(rule.value || "").trim().toLowerCase();

        // Handle boolean mapping
        if (
          (ruleValStr === "yes" && (actualStr === "yes" || actualStr === "true")) ||
          (ruleValStr === "no" && (actualStr === "no" || actualStr === "false"))
        ) {
          match = true;
        } else if (Array.isArray(val)) {
          match = val.some((v) => String(v).toLowerCase() === ruleValStr);
        } else {
          match = actualStr === ruleValStr;
        }

        if (match) {
          const isReject = rule.action === "reject";
          if (isReject) isBlocked = true;
          warnings.push({
            questionId: q.id,
            message:
              rule.message ||
              (isReject
                ? "This treatment is contraindicated based on your response and cannot be prescribed online."
                : "Please review this answer. Our clinical team will assess this during consultation review."),
            isBlock: isReject,
          });
        }
      }
    }

    return { warnings, isBlocked };
  }, [visibleQuestions, answers]);

  const setAnswer = (questionId: string, value: unknown) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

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

    if (clinicalStatus.isBlocked) {
      setError("This consultation cannot be submitted due to clinical safety contraindications.");
      return;
    }

    // Validate visible required questions
    for (const q of visibleQuestions) {
      if (!q.isRequired) continue;
      const v = answers[q.id];
      const empty =
        v === undefined ||
        v === null ||
        v === "" ||
        (Array.isArray(v) && v.length === 0);

      if (empty) {
        setError("Please answer all required questions before submitting your consultation.");
        return;
      }

      if (q.type === "number_range" && isNaN(Number(v))) {
        setError("Please provide a valid numeric value for required questions.");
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

      // Submit only visible answers
      const payload = visibleQuestions.map((q) => ({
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
            <div className="mb-8 flex items-center gap-3 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold animate-shake">
              <AlertCircle className="size-5 shrink-0 text-rose-600" />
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
              <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm space-y-8">
                {/* Protocol Header */}
                <div className="flex items-center justify-between pb-6 border-b border-slate-100">
                  <div>
                    <h2 className="text-lg font-extrabold text-ink-primary">{template.title}</h2>
                    <p className="text-xs text-ink-muted mt-0.5">Clinical Protocol Version {template.version}</p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-accent-brand bg-accent-brand/10 px-3 py-1 rounded-full">
                    <ShieldCheck className="size-4" />
                    <span>GMC Compliant</span>
                  </div>
                </div>

                {/* Questions List */}
                <div className="space-y-8">
                  {visibleQuestions.map((q, idx) => {
                    const { items, helpText } = parseQuestionConfig(q);
                    const qWarning = clinicalStatus.warnings.find((w) => w.questionId === q.id);

                    return (
                      <div
                        key={q.id}
                        className="space-y-3 pb-8 border-b border-slate-100 last:border-0 last:pb-0 animate-fade-in"
                      >
                        {/* Question Label */}
                        <div>
                          <label className="block text-sm font-extrabold text-ink-primary leading-snug">
                            <span className="text-accent-brand mr-2 font-mono font-bold">{idx + 1}.</span>
                            {q.questionText}
                            {q.isRequired && <span className="text-rose-500 ml-1 font-bold">*</span>}
                          </label>
                          {helpText && (
                            <p className="text-xs text-ink-muted mt-1 ml-6 leading-relaxed">
                              {helpText}
                            </p>
                          )}
                        </div>

                        {/* Control: Single Choice */}
                        {q.type === "single_choice" && (
                          <div className="space-y-2.5 pt-1 ml-0 sm:ml-6">
                            {items.map((opt) => {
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

                        {/* Control: Multiple Choice */}
                        {q.type === "multiple_choice" && (
                          <div className="space-y-2.5 pt-1 ml-0 sm:ml-6">
                            {items.map((opt) => {
                              const selected =
                                (answers[q.id] as string[] | undefined)?.includes(opt.value) || false;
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

                        {/* Control: Yes / No (Boolean) */}
                        {q.type === "boolean" && (
                          <div className="grid grid-cols-2 gap-3 pt-1 ml-0 sm:ml-6">
                            {[
                              { label: "Yes", value: "yes" },
                              { label: "No", value: "no" },
                            ].map((opt) => {
                              const isChecked =
                                answers[q.id] === opt.value ||
                                (opt.value === "yes" && answers[q.id] === "true") ||
                                (opt.value === "no" && answers[q.id] === "false");

                              return (
                                <button
                                  type="button"
                                  key={opt.value}
                                  onClick={() => setAnswer(q.id, opt.value)}
                                  className={`p-4 rounded-2xl border-2 text-center text-sm font-bold transition-all ${
                                    isChecked
                                      ? "border-accent-brand bg-accent-brand/10 text-accent-brand shadow-xs"
                                      : "border-slate-200 hover:border-slate-300 bg-surface-brand text-ink-primary"
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* Control: Free Text */}
                        {q.type === "text" && (
                          <div className="pt-1 ml-0 sm:ml-6">
                            <textarea
                              value={(answers[q.id] as string) || ""}
                              onChange={(e) => setAnswer(q.id, e.target.value)}
                              rows={3}
                              className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none focus:ring-2 focus:ring-accent-brand/20 transition-all"
                              placeholder="Please provide specific clinical details here..."
                            />
                          </div>
                        )}

                        {/* Control: Numeric Input */}
                        {q.type === "number_range" && (
                          <div className="pt-1 ml-0 sm:ml-6">
                            <input
                              type="number"
                              value={(answers[q.id] as string) || ""}
                              onChange={(e) => setAnswer(q.id, e.target.value)}
                              className="w-full sm:max-w-xs rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm font-semibold text-ink-primary focus:border-accent-brand focus:outline-none focus:ring-2 focus:ring-accent-brand/20 transition-all"
                              placeholder="e.g. 75"
                            />
                          </div>
                        )}

                        {/* Control: Date */}
                        {q.type === "date" && (
                          <div className="pt-1 ml-0 sm:ml-6">
                            <input
                              type="date"
                              value={(answers[q.id] as string) || ""}
                              onChange={(e) => setAnswer(q.id, e.target.value)}
                              className="w-full sm:max-w-xs rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm font-semibold text-ink-primary focus:border-accent-brand focus:outline-none focus:ring-2 focus:ring-accent-brand/20 transition-all"
                            />
                          </div>
                        )}

                        {/* Real-Time Clinical Warning / Contraindication Message */}
                        {qWarning && (
                          <div
                            className={`ml-0 sm:ml-6 p-4 rounded-2xl border flex items-start gap-3 animate-fade-in ${
                              qWarning.isBlock
                                ? "bg-rose-50 border-rose-200 text-rose-900"
                                : "bg-amber-50 border-amber-200 text-amber-900"
                            }`}
                          >
                            {qWarning.isBlock ? (
                              <XCircle className="size-5 text-rose-600 shrink-0 mt-0.5" />
                            ) : (
                              <AlertTriangle className="size-5 text-amber-600 shrink-0 mt-0.5" />
                            )}
                            <div className="text-xs font-semibold leading-relaxed">
                              <p className="font-extrabold uppercase tracking-wider text-[11px] mb-0.5">
                                {qWarning.isBlock ? "Clinical Contraindication" : "Prescriber Advisory"}
                              </p>
                              <p>{qWarning.message}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Blocking Warning Banner */}
              {clinicalStatus.isBlocked && (
                <div className="p-5 rounded-3xl bg-rose-50 border-2 border-rose-300 text-rose-900 flex items-start gap-3.5 shadow-sm animate-fade-in">
                  <XCircle className="size-6 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs leading-relaxed">
                    <h4 className="text-sm font-extrabold text-rose-900">Treatment Cannot Be Prescribed Online</h4>
                    <p className="font-medium text-rose-800">
                      Based on your clinical assessment answers, this medication presents a safety contraindication with your medical history. We advise consulting your GP or local clinic for in-person evaluation.
                    </p>
                  </div>
                </div>
              )}

              {/* Form Bottom Navigation */}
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
                  disabled={submitting || clinicalStatus.isBlocked}
                  className={`w-full sm:w-auto ${
                    clinicalStatus.isBlocked ? "opacity-50 cursor-not-allowed bg-slate-400" : ""
                  }`}
                >
                  <span>
                    {submitting
                      ? "Submitting Assessment..."
                      : clinicalStatus.isBlocked
                      ? "Submission Blocked (Safety)"
                      : "Submit Consultation to Doctor"}
                  </span>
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
