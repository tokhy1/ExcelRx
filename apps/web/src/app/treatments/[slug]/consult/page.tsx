"use client";

import { useState, useEffect, Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth-store";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import Link from "next/link";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api/v1";

interface Question {
  id: string;
  questionText: string;
  type: string;
  options: Array<{ label: string; value: string }> | null;
  isRequired: boolean;
  orderIndex: number;
  flagRules: any;
}

interface Template {
  id: string;
  title: string;
  version: number;
}

export default function ConsultPage() {
  return (
    <AuthGuard>
      <Suspense fallback={<Loading />}>
        <ConsultContent />
      </Suspense>
    </AuthGuard>
  );
}

function Loading() {
  return (
    <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm">
      <div className="text-center">
        <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
        <p className="text-text-secondary">Loading...</p>
      </div>
    </div>
  );
}

function ConsultContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const slug = params?.slug as string;
  const existingConsultationId = searchParams?.get("consultationId");

  const { user } = useAuth();
  const [step, setStep] = useState<"loading" | "start" | "questionnaire" | "complete">("loading");
  const [template, setTemplate] = useState<Template | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [consultationId, setConsultationId] = useState(existingConsultationId || "");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    loadTemplate();
  }, [slug]);

  const loadTemplate = async () => {
    try {
      const data = await apiFetch<{ template: Template | null; questions: Question[] }>(
        `/questionnaire/${slug}`,
      );
      if (data.template) {
        setTemplate(data.template);
        setQuestions(data.questions);
        if (existingConsultationId) {
          setStep("questionnaire");
        } else {
          setStep("start");
        }
      } else {
        setError("No questionnaire template found for this treatment.");
        setStep("start");
      }
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to load questionnaire");
      setStep("start");
    }
  };

  const startConsultation = async () => {
    setSubmitting(true);
    setError("");
    try {
      // Get treatment ID from the API
      const treatment = await apiFetch<any>(`/catalog/treatments/${slug}`);
      if (!treatment) throw new Error("Treatment not found");

      const cons = await apiFetch<any>(`/consultations`, {
        method: "POST",
        body: JSON.stringify({ treatmentId: treatment.id }),
      });
      setConsultationId(cons.id);
      setStep("questionnaire");
      router.replace(`/treatments/${slug}/consult?consultationId=${cons.id}`, { scroll: false });
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to start consultation");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAnswer = (value: any) => {
    const q = questions[currentQuestionIndex];
    if (!q) return;
    setAnswers((prev) => ({ ...prev, [q.id]: value }));
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    }
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) setCurrentQuestionIndex(currentQuestionIndex - 1);
  };

  const submitQuestionnaire = async () => {
    setSubmitting(true);
    setError("");
    try {
      const answerList = Object.entries(answers).map(([questionId, value]) => ({
        questionId,
        value,
      }));
      const data = await apiFetch<any>(`/consultations/${consultationId}/questionnaire`, {
        method: "POST",
        body: JSON.stringify({ answers: answerList }),
      });
      setResult(data);
      setStep("complete");
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to submit answers");
    } finally {
      setSubmitting(false);
    }
  };

  const currentQuestion = questions[currentQuestionIndex];
  const answeredCount = Object.keys(answers).length;
  const progress = questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;
  const isLastQuestion = currentQuestionIndex === questions.length - 1;
  const canSubmit = answeredCount === questions.length;

  if (step === "loading") return <Loading />;

  if (step === "complete") {
    const isRejected = result?.status === "rejected";
    const isApproved = result?.status === "approved";
    return (
      <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm">
        <div className="w-full max-w-md mx-4 text-center">
          <div className="bg-white rounded-2xl shadow-card p-8">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${isRejected ? "bg-error/10" : "bg-success/10"}`}>
              {isRejected ? (
                <svg className="w-8 h-8 text-error" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
              ) : (
                <svg className="w-8 h-8 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
              )}
            </div>
            <h2 className="font-display text-xl font-bold text-text-primary mb-2">
              {isRejected ? "Consultation Rejected" : "Answers Submitted"}
            </h2>
            <p className="text-text-secondary mb-6">{result?.message}</p>
            {result?.flaggedAnswers && (
              <div className="p-3 bg-warning/5 border border-warning/20 rounded-xl mb-4 text-left">
                <p className="text-sm font-medium text-text-primary mb-1">Flagged Answers:</p>
                {result.flaggedAnswers.map((f: any, i: number) => (
                  <p key={i} className="text-xs text-text-secondary">
                    • {f.message || `Question ${f.questionId.slice(0, 8)}...`} ({f.action})
                  </p>
                ))}
              </div>
            )}
            <div className="flex flex-col gap-3">
              {isApproved && (
                <Link
                  href={`/checkout?consultationId=${consultationId}`}
                  className="btn-primary"
                >
                  Proceed to Checkout
                </Link>
              )}
              <Link href="/consultations" className={`${isApproved ? "btn-outline" : "btn-primary"} inline-flex`}>View Consultation Status</Link>
              <Link href="/account" className="text-sm text-text-secondary hover:text-primary">Go to My Account</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] bg-surface-warm">
      {/* Progress bar */}
      <div className="bg-white border-b border-gray-100">
        <div className="container-page py-4">
          <div className="flex items-center gap-4">
            <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
              <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${progress}%` }} />
            </div>
            <span className="text-sm font-medium text-text-secondary">{answeredCount}/{questions.length}</span>
          </div>
          {template && <p className="text-xs text-text-muted mt-1">{template.title} v{template.version}</p>}
        </div>
      </div>

      <div className="container-page py-8">
        {step === "start" && (
          <div className="max-w-lg mx-auto text-center">
            <h1 className="font-display text-display-md font-bold text-text-primary mb-4">Start Consultation</h1>
            <p className="text-text-secondary mb-2">You&apos;re about to start a consultation for <strong>{slug.replace(/-/g, " ")}</strong>.</p>
            {template && <p className="text-sm text-text-muted mb-2">{template.title} — {questions.length} questions</p>}
            {questions.length === 0 && !error && (
              <p className="text-sm text-warning mb-4">No questionnaire is available for this treatment yet.</p>
            )}
            {error && <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-sm text-error mb-4">{error}</div>}
            <button onClick={startConsultation} disabled={submitting || questions.length === 0} className="btn-primary">
              {submitting ? "Starting..." : "Start Consultation"}
            </button>
            <p className="text-xs text-text-muted mt-3">
              By starting, you agree to share your health information with our medical team.
            </p>
          </div>
        )}

        {step === "questionnaire" && currentQuestion && (
          <div className="max-w-lg mx-auto">
            <div className="bg-white rounded-2xl shadow-card p-6 sm:p-8">
              {/* Question number */}
              <p className="text-sm font-medium text-primary mb-4">
                Question {currentQuestionIndex + 1} of {questions.length}
                {currentQuestion.isRequired && <span className="text-error ml-1">*</span>}
              </p>

              {/* Question text */}
              <h2 className="font-display text-xl font-bold text-text-primary mb-6">{currentQuestion.questionText}</h2>

              {/* Answer input based on type */}
              {(currentQuestion.type === "single_choice" || currentQuestion.type === "multiple_choice") && currentQuestion.options && (
                <div className="space-y-2 mb-6">
                  {currentQuestion.options.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => handleAnswer(opt.value)}
                      className={`w-full text-left p-4 rounded-xl border transition-all ${
                        answers[currentQuestion.id] === opt.value
                          ? "border-primary bg-primary/5 text-primary font-medium"
                          : "border-gray-200 hover:border-gray-300 text-text-secondary"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              {currentQuestion.type === "boolean" && (
                <div className="flex gap-3 mb-6">
                  {["Yes", "No"].map((opt) => (
                    <button
                      key={opt}
                      onClick={() => handleAnswer(opt === "Yes")}
                      className={`flex-1 p-4 rounded-xl border text-center transition-all ${
                        answers[currentQuestion.id] === (opt === "Yes")
                          ? "border-primary bg-primary/5 text-primary font-medium"
                          : "border-gray-200 hover:border-gray-300 text-text-secondary"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}

              {currentQuestion.type === "text" && (
                <div className="mb-6">
                  <textarea
                    className="input-field min-h-[120px]"
                    placeholder="Type your answer..."
                    value={answers[currentQuestion.id] || ""}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [currentQuestion.id]: e.target.value }))}
                  />
                  {isLastQuestion ? (
                    <button
                      onClick={() => {
                        setAnswers((prev) => ({ ...prev, [currentQuestion.id]: answers[currentQuestion.id] || "" }));
                        setTimeout(() => submitQuestionnaire(), 0);
                      }}
                      disabled={submitting || !answers[currentQuestion.id]}
                      className="btn-primary mt-3 w-full"
                    >
                      {submitting ? "Submitting..." : "Submit Answers"}
                    </button>
                  ) : (
                    <button
                      onClick={() => handleAnswer(answers[currentQuestion.id] || "")}
                      disabled={!answers[currentQuestion.id]}
                      className="btn-primary mt-3 w-full"
                    >
                      Continue
                    </button>
                  )}
                </div>
              )}

              {/* Navigation — always visible for all question types */}
              <div className="flex justify-between items-center pt-4 border-t border-gray-100">
                <button
                  onClick={handlePrevious}
                  disabled={currentQuestionIndex === 0}
                  className="text-sm text-text-secondary hover:text-primary disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  ← Previous
                </button>
                <div className="flex gap-3">
                  {isLastQuestion && canSubmit && currentQuestion.type !== "text" ? (
                    <button onClick={submitQuestionnaire} disabled={submitting} className="btn-primary">
                      {submitting ? "Submitting..." : "Submit Answers"}
                    </button>
                  ) : !isLastQuestion ? (
                    <span className="text-sm text-text-muted self-center">
                      {answeredCount < questions.length ? "Answer all questions to submit" : ""}
                    </span>
                  ) : (
                    <span className="text-sm text-text-muted self-center">
                      {answeredCount < questions.length ? "Answer all questions to submit" : ""}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Question quick-nav dots */}
            <div className="flex justify-center gap-2 mt-6">
              {questions.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentQuestionIndex(i)}
                  className={`w-3 h-3 rounded-full transition-all ${
                    i === currentQuestionIndex
                      ? "bg-primary scale-125"
                      : answers[questions[i]?.id ?? ""]
                        ? "bg-primary/40"
                        : "bg-gray-200"
                  }`}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
