"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import {
  FileQuestion,
  Plus,
  Edit,
  Trash2,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Stethoscope,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  ShieldAlert,
  GitBranch,
  Info,
  Check,
  AlertTriangle,
  XCircle,
} from "lucide-react";

export interface OptionItem {
  label: string;
  value: string;
}

export interface ClinicalRule {
  operator: "equals" | "not_equals" | "in" | "gt" | "lt" | "gte" | "lte";
  value: any;
  action: "flag" | "refer" | "reject";
  message?: string;
}

export interface QuestionCondition {
  dependsOnQuestionId: string;
  answerValue: string;
}

export interface Question {
  id: string;
  questionText: string;
  type: string;
  options: any | null; // { items: OptionItem[], helpText?: string } or OptionItem[]
  isRequired: boolean;
  orderIndex: number;
  flagRules: any | null; // { rules: ClinicalRule[], condition?: QuestionCondition } or ClinicalRule[]
}

export interface Questionnaire {
  id: string;
  title: string;
  version: number;
  isActive: boolean;
  treatmentName: string | null;
  treatmentSlug: string | null;
  questionCount: number;
  questions: Question[];
}

export default function QuestionnairesPage() {
  const [items, setItems] = useState<Questionnaire[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ treatmentId: "", title: "" });
  const [treatments, setTreatments] = useState<any[]>([]);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({
    text: "",
    type: "success",
  });

  // Questionnaire Editing State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingQuestions, setEditingQuestions] = useState<Question[]>([]);

  // Question Form State
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);

  const [qText, setQText] = useState("");
  const [qHelpText, setQHelpText] = useState("");
  const [qType, setQType] = useState("single_choice");
  const [qRequired, setQRequired] = useState(true);
  const [qOptions, setQOptions] = useState<OptionItem[]>([
    { label: "Yes", value: "yes" },
    { label: "No", value: "no" },
  ]);

  // Clinical Rule State
  const [enableClinicalAction, setEnableClinicalAction] = useState(false);
  const [clinicalRules, setClinicalRules] = useState<ClinicalRule[]>([]);

  // Conditional Display State
  const [enableCondition, setEnableCondition] = useState(false);
  const [condition, setCondition] = useState<QuestionCondition>({
    dependsOnQuestionId: "",
    answerValue: "yes",
  });

  const fetchData = () => {
    setLoading(true);
    Promise.all([
      apiFetch<Questionnaire[]>("/admin/questionnaires"),
      apiFetch<any[]>("/admin/treatments"),
    ])
      .then(([q, t]) => {
        setItems(q);
        setTreatments(t);
        if (editingId) {
          const current = q.find((item) => item.id === editingId);
          if (current) {
            setEditingQuestions(
              [...(current.questions || [])].sort((a, b) => a.orderIndex - b.orderIndex)
            );
          }
        }
      })
      .catch((err: unknown) =>
        setMessage({ text: (err as Error).message || "Failed to load", type: "error" })
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData();
  }, []);

  async function createQuestionnaire() {
    setMessage({ text: "", type: "success" });
    if (!form.treatmentId || !form.title) {
      setMessage({ text: "Treatment service and title are required", type: "error" });
      return;
    }
    try {
      await apiFetch("/admin/questionnaires", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setShowForm(false);
      setForm({ treatmentId: "", title: "" });
      setMessage({ text: "New questionnaire version created successfully", type: "success" });
      fetchData();
    } catch (err: unknown) {
      setMessage({
        text: (err as Error).message || "Failed to create questionnaire",
        type: "error",
      });
    }
  }

  async function deleteQuestionnaire(id: string) {
    if (!confirm("Delete this questionnaire and all its clinical questions?")) return;
    try {
      await apiFetch(`/admin/questionnaires/${id}`, { method: "DELETE" });
      setMessage({ text: "Questionnaire deleted", type: "success" });
      fetchData();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to delete", type: "error" });
    }
  }

  function openEdit(q: Questionnaire) {
    setEditingId(q.id);
    setEditingQuestions([...(q.questions || [])].sort((a, b) => a.orderIndex - b.orderIndex));
    resetQuestionForm();
  }

  function closeEdit() {
    setEditingId(null);
    setEditingQuestions([]);
    resetQuestionForm();
  }

  function resetQuestionForm() {
    setShowQuestionForm(false);
    setEditingQuestionId(null);
    setQText("");
    setQHelpText("");
    setQType("single_choice");
    setQRequired(true);
    setQOptions([
      { label: "Option 1", value: "option_1" },
      { label: "Option 2", value: "option_2" },
    ]);
    setEnableClinicalAction(false);
    setClinicalRules([]);
    setEnableCondition(false);
    setCondition({ dependsOnQuestionId: "", answerValue: "yes" });
  }

  function startAddQuestion() {
    resetQuestionForm();
    setQType("boolean");
    setQOptions([
      { label: "Yes", value: "yes" },
      { label: "No", value: "no" },
    ]);
    setShowQuestionForm(true);
  }

  function startEditQuestion(q: Question) {
    setEditingQuestionId(q.id);
    setShowQuestionForm(true);
    setQText(q.questionText || "");
    setQType(q.type || "single_choice");
    setQRequired(q.isRequired ?? true);

    // Parse options & helpText
    let opts: OptionItem[] = [];
    let help = "";
    if (q.options) {
      if (Array.isArray(q.options)) {
        opts = q.options.map((o: any) =>
          typeof o === "string"
            ? { label: o, value: o.toLowerCase().replace(/\s+/g, "_") }
            : { label: o.label || String(o.value || ""), value: String(o.value || o.label || "") }
        );
      } else if (typeof q.options === "object") {
        help = (q.options as any).helpText || "";
        if (Array.isArray((q.options as any).items)) {
          opts = (q.options as any).items.map((o: any) => ({
            label: o.label || String(o.value || ""),
            value: String(o.value || o.label || ""),
          }));
        }
      }
    }
    if (opts.length === 0) {
      if (q.type === "boolean") {
        opts = [
          { label: "Yes", value: "yes" },
          { label: "No", value: "no" },
        ];
      } else if (["single_choice", "multiple_choice"].includes(q.type)) {
        opts = [{ label: "Option 1", value: "option_1" }];
      }
    }
    setQOptions(opts);
    setQHelpText(help);

    // Parse clinical rules and condition
    let rules: ClinicalRule[] = [];
    let cond: QuestionCondition = { dependsOnQuestionId: "", answerValue: "yes" };
    let hasCond = false;

    if (q.flagRules) {
      if (Array.isArray(q.flagRules)) {
        rules = q.flagRules.filter((r) => r.operator && r.action);
        const condObj = q.flagRules.find((r) => r.condition)?.condition;
        if (condObj && condObj.dependsOnQuestionId) {
          cond = condObj;
          hasCond = true;
        }
      } else if (typeof q.flagRules === "object") {
        if (Array.isArray((q.flagRules as any).rules)) {
          rules = (q.flagRules as any).rules;
        }
        if ((q.flagRules as any).condition?.dependsOnQuestionId) {
          cond = (q.flagRules as any).condition;
          hasCond = true;
        }
      }
    }

    setClinicalRules(rules);
    setEnableClinicalAction(rules.length > 0);
    setCondition(cond);
    setEnableCondition(hasCond);
  }

  // Handle Type Change
  function handleTypeChange(newType: string) {
    setQType(newType);
    if (newType === "boolean") {
      setQOptions([
        { label: "Yes", value: "yes" },
        { label: "No", value: "no" },
      ]);
    } else if (
      ["single_choice", "multiple_choice"].includes(newType) &&
      qOptions.length === 0
    ) {
      setQOptions([
        { label: "Option 1", value: "option_1" },
        { label: "Option 2", value: "option_2" },
      ]);
    }
  }

  // Option Operations
  function addOption() {
    const nextIdx = qOptions.length + 1;
    setQOptions([
      ...qOptions,
      { label: `Option ${nextIdx}`, value: `option_${nextIdx}` },
    ]);
  }

  function updateOptionLabel(idx: number, newLabel: string) {
    const updated = [...qOptions];
    const item = updated[idx];
    if (item) {
      item.label = newLabel;
      item.value = newLabel.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_") || `opt_${idx + 1}`;
    }
    setQOptions(updated);
  }

  function deleteOption(idx: number) {
    if (qOptions.length <= 1) return;
    setQOptions(qOptions.filter((_, i) => i !== idx));
  }

  function moveOption(idx: number, direction: "up" | "down") {
    if (
      (direction === "up" && idx === 0) ||
      (direction === "down" && idx === qOptions.length - 1)
    )
      return;
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    const updated = [...qOptions];
    const temp = updated[idx]!;
    updated[idx] = updated[targetIdx]!;
    updated[targetIdx] = temp;
    setQOptions(updated);
  }

  // Clinical Rule Operations
  function addClinicalRule() {
    const defaultVal =
      qType === "boolean"
        ? "yes"
        : qOptions.length > 0
        ? qOptions[0]!.value
        : "yes";
    setClinicalRules([
      ...clinicalRules,
      {
        operator: "equals",
        value: defaultVal,
        action: "flag",
        message: "Please review this response before proceeding.",
      },
    ]);
    setEnableClinicalAction(true);
  }

  function updateClinicalRule(
    idx: number,
    field: keyof ClinicalRule,
    value: any
  ) {
    const updated = [...clinicalRules];
    if (updated[idx]) {
      (updated[idx] as any)[field] = value;
      setClinicalRules(updated);
    }
  }

  function deleteClinicalRule(idx: number) {
    const updated = clinicalRules.filter((_, i) => i !== idx);
    setClinicalRules(updated);
    if (updated.length === 0) setEnableClinicalAction(false);
  }

  // Save / Submit Question
  async function saveQuestion() {
    if (!qText.trim()) {
      setMessage({ text: "Question text is required", type: "error" });
      return;
    }

    // Format options payload
    let optionsPayload: any = null;
    if (["single_choice", "multiple_choice", "boolean"].includes(qType)) {
      const cleanOptions = qOptions.map((o) => ({
        label: o.label.trim() || o.value,
        value: o.value.trim() || o.label.toLowerCase().replace(/\s+/g, "_"),
      }));
      optionsPayload = qHelpText.trim()
        ? { items: cleanOptions, helpText: qHelpText.trim() }
        : cleanOptions;
    } else if (qHelpText.trim()) {
      optionsPayload = { helpText: qHelpText.trim() };
    }

    // Format flagRules payload
    let flagRulesPayload: any = null;
    const activeRules = enableClinicalAction
      ? clinicalRules.map((r) => ({
          operator: r.operator || "equals",
          value: r.value,
          action: r.action || "flag",
          message: r.message?.trim() || undefined,
        }))
      : [];

    const activeCondition =
      enableCondition && condition.dependsOnQuestionId
        ? {
            dependsOnQuestionId: condition.dependsOnQuestionId,
            answerValue: condition.answerValue,
          }
        : null;

    if (activeRules.length > 0 || activeCondition) {
      flagRulesPayload = {
        rules: activeRules,
        condition: activeCondition,
      };
    }

    const payload = {
      questionText: qText.trim(),
      type: qType,
      options: optionsPayload,
      isRequired: qRequired,
      flagRules: flagRulesPayload,
    };

    try {
      if (editingQuestionId) {
        const updated = await apiFetch<Question>(
          `/admin/questions/${editingQuestionId}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );
        setEditingQuestions(
          editingQuestions.map((q) => (q.id === editingQuestionId ? updated : q))
        );
        setMessage({ text: "Question updated successfully", type: "success" });
      } else {
        const newQuestion = await apiFetch<Question>(
          `/admin/questionnaires/${editingId}/questions`,
          {
            method: "POST",
            body: JSON.stringify({
              ...payload,
              orderIndex: editingQuestions.length,
            }),
          }
        );
        setEditingQuestions([...editingQuestions, newQuestion]);
        setMessage({ text: "Question added successfully", type: "success" });
      }
      resetQuestionForm();
      fetchData();
    } catch (err: unknown) {
      setMessage({
        text: (err as Error).message || "Failed to save question",
        type: "error",
      });
    }
  }

  async function deleteQuestion(qId: string) {
    if (!confirm("Delete this clinical question from the questionnaire?")) return;
    try {
      await apiFetch(`/admin/questions/${qId}`, { method: "DELETE" });
      setEditingQuestions(editingQuestions.filter((q) => q.id !== qId));
      setMessage({ text: "Question deleted", type: "success" });
      fetchData();
    } catch (err: unknown) {
      setMessage({
        text: (err as Error).message || "Failed to delete question",
        type: "error",
      });
    }
  }

  async function moveQuestionOrder(idx: number, direction: "up" | "down") {
    if (
      (direction === "up" && idx === 0) ||
      (direction === "down" && idx === editingQuestions.length - 1)
    )
      return;
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    const list = [...editingQuestions];
    const currentQ = list[idx]!;
    const targetQ = list[targetIdx]!;

    const newCurrentOrder = targetQ.orderIndex ?? targetIdx;
    const newTargetOrder = currentQ.orderIndex ?? idx;

    // Swap locally
    list[idx] = { ...targetQ, orderIndex: newCurrentOrder };
    list[targetIdx] = { ...currentQ, orderIndex: newTargetOrder };
    setEditingQuestions([...list].sort((a, b) => a.orderIndex - b.orderIndex));

    try {
      await Promise.all([
        apiFetch(`/admin/questions/${currentQ.id}`, {
          method: "PATCH",
          body: JSON.stringify({ orderIndex: newCurrentOrder }),
        }),
        apiFetch(`/admin/questions/${targetQ.id}`, {
          method: "PATCH",
          body: JSON.stringify({ orderIndex: newTargetOrder }),
        }),
      ]);
      fetchData();
    } catch (err: unknown) {
      setMessage({
        text: (err as Error).message || "Failed to reorder",
        type: "error",
      });
    }
  }

  // Preceding questions for conditional display
  const availableParentQuestions = editingQuestions.filter(
    (q) => !editingQuestionId || q.id !== editingQuestionId
  );

  const typeLabels: Record<string, string> = {
    single_choice: "Single Choice",
    multiple_choice: "Multiple Choice",
    boolean: "Yes / No",
    text: "Free Text",
    number_range: "Numeric Input",
    date: "Date Picker",
  };

  return (
    <AuthGuard requiredRoles={["SuperAdmin", "Admin", "Doctor"]}>
      <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">
            Consultation Questionnaires
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Clinical triage assessments, decision safety rules, and patient consultations
          </p>
        </div>
        {!editingId && (
          <button
            type="button"
            onClick={() => setShowForm(!showForm)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all shadow-xs"
          >
            {showForm ? "Cancel" : <><Plus className="size-4" /> Add Questionnaire</>}
          </button>
        )}
      </div>

      {/* Alert message */}
      {message.text && (
        <div
          className={`flex items-center gap-2.5 p-4 rounded-2xl text-xs font-semibold animate-fade-in ${
            message.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="size-4 text-rose-600 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Create Questionnaire Form */}
      {!editingId && showForm && (
        <div className="rounded-3xl border border-accent-brand/30 bg-surface-brand p-6 sm:p-8 shadow-md space-y-4 animate-slide-up">
          <h3 className="text-base font-extrabold text-ink-primary">Create New Questionnaire</h3>
          <p className="text-xs text-ink-secondary">
            This will initialize an active questionnaire template for the selected treatment condition.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
            <div>
              <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                Target Treatment *
              </label>
              <select
                value={form.treatmentId}
                onChange={(e) => setForm({ ...form, treatmentId: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-semibold text-ink-primary focus:border-accent-brand focus:outline-none"
              >
                <option value="">Select Treatment Service *</option>
                {treatments.map((t: any) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                Questionnaire Title *
              </label>
              <input
                placeholder="e.g. Weight Loss Medical Assessment"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-medium text-ink-primary focus:border-accent-brand focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 text-ink-secondary text-xs font-bold hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={createQuestionnaire}
              className="px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary"
            >
              Create Questionnaire
            </button>
          </div>
        </div>
      )}

      {/* Main List Table (when not in edit mode) */}
      {!editingId && (
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-bold text-ink-muted uppercase tracking-wider">
                  <th className="py-3.5 px-3">Title</th>
                  <th className="py-3.5 px-3">Treatment Service</th>
                  <th className="py-3.5 px-3">Version</th>
                  <th className="py-3.5 px-3 text-center">Questions</th>
                  <th className="py-3.5 px-3">Status</th>
                  <th className="py-3.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center">
                      <div className="size-8 rounded-full border-2 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center text-xs text-ink-muted">
                      No questionnaires created. Click &quot;Add Questionnaire&quot; to build one.
                    </td>
                  </tr>
                ) : (
                  items.map((q) => (
                    <tr key={q.id} className="group hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-xs text-ink-primary flex items-center gap-2">
                          <FileQuestion className="size-4 text-accent-brand shrink-0" />
                          <span>{q.title}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-ink-secondary">
                        {q.treatmentName || "—"}
                      </td>
                      <td className="py-3.5 px-3 text-xs font-mono text-ink-muted">v{q.version}</td>
                      <td className="py-3.5 px-3 text-center font-bold text-xs text-ink-primary">
                        {q.questionCount}
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border capitalize ${
                            q.isActive
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}
                        >
                          {q.isActive ? "Active" : "Archived"}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(q)}
                            className="px-3 py-1.5 rounded-xl bg-accent-brand/10 text-accent-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all"
                          >
                            Manage Questions →
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteQuestionnaire(q.id)}
                            className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Questionnaire Questions Builder (Edit Mode) */}
      {editingId && (
        <div className="space-y-6 animate-fade-in">
          {/* Top Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-light p-6 rounded-3xl border border-slate-200 shadow-xs">
            <div>
              <button
                type="button"
                onClick={closeEdit}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted hover:text-ink-primary mb-1 transition-colors"
              >
                <ArrowLeft className="size-3.5" /> Back to Questionnaires List
              </button>
              <h3 className="text-xl font-extrabold text-ink-primary tracking-tight flex items-center gap-2">
                <Stethoscope className="size-5 text-accent-brand" />
                <span>{items.find((q) => q.id === editingId)?.title}</span>
                <span className="text-xs font-normal text-ink-muted bg-slate-100 px-2.5 py-0.5 rounded-full">
                  {editingQuestions.length} {editingQuestions.length === 1 ? "Question" : "Questions"}
                </span>
              </h3>
            </div>
            {!showQuestionForm && (
              <button
                type="button"
                onClick={startAddQuestion}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all shadow-sm"
              >
                <Plus className="size-4" /> Add Question
              </button>
            )}
          </div>

          {/* Clean Doctor/Admin Question Form */}
          {showQuestionForm && (
            <div className="rounded-3xl border-2 border-accent-brand/40 bg-surface-light p-6 sm:p-8 shadow-lg space-y-6 animate-slide-up">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h4 className="text-base font-extrabold text-ink-primary flex items-center gap-2">
                  <span className="size-6 rounded-full bg-accent-brand/15 text-accent-brand flex items-center justify-center text-xs">
                    {editingQuestionId ? <Edit className="size-3.5" /> : <Plus className="size-3.5" />}
                  </span>
                  {editingQuestionId ? "Edit Question" : "New Question"}
                </h4>
                <span className="text-xs text-ink-muted">All changes save directly to the clinical protocol</span>
              </div>

              {/* 1. Question Section */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-ink-primary uppercase tracking-wider mb-1.5">
                    Question Text *
                  </label>
                  <input
                    placeholder="e.g. Do you have a personal history of heart disease, hypertension, or stroke?"
                    value={qText}
                    onChange={(e) => setQText(e.target.value)}
                    className="w-full p-3.5 rounded-2xl bg-surface-brand border border-slate-200 text-sm font-medium text-ink-primary focus:border-accent-brand focus:outline-none focus:ring-2 focus:ring-accent-brand/20 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-ink-muted uppercase tracking-wider mb-1.5 flex items-center gap-1">
                    <span>Help / Guidance Text (Optional)</span>
                    <Info className="size-3 text-ink-muted" />
                  </label>
                  <input
                    placeholder="e.g. Include any prescribed medications or past surgical procedures."
                    value={qHelpText}
                    onChange={(e) => setQHelpText(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-surface-brand border border-slate-200 text-xs font-normal text-ink-primary focus:border-accent-brand focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className="block text-xs font-bold text-ink-primary uppercase tracking-wider mb-1.5">
                      Answer Type *
                    </label>
                    <select
                      value={qType}
                      onChange={(e) => handleTypeChange(e.target.value)}
                      className="w-full p-3 rounded-2xl bg-surface-brand border border-slate-200 text-xs font-bold text-ink-primary focus:border-accent-brand focus:outline-none"
                    >
                      <option value="single_choice">Single Choice (Radio selection)</option>
                      <option value="multiple_choice">Multiple Choice (Checkboxes)</option>
                      <option value="boolean">Yes / No (Two buttons)</option>
                      <option value="text">Free Text (Paragraph / Response)</option>
                      <option value="number_range">Numeric Input (Age, Weight, Blood Pressure)</option>
                      <option value="date">Date (Calendar picker)</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-3 p-3 rounded-2xl bg-surface-brand border border-slate-200">
                    <input
                      type="checkbox"
                      id="req-checkbox"
                      checked={qRequired}
                      onChange={(e) => setQRequired(e.target.checked)}
                      className="size-4.5 rounded border-slate-300 text-accent-brand focus:ring-accent-brand accent-accent-brand cursor-pointer"
                    />
                    <label htmlFor="req-checkbox" className="text-xs font-bold text-ink-primary cursor-pointer select-none">
                      Required question
                      <span className="block text-[11px] font-normal text-ink-muted">
                        Patient must provide an answer before submission
                      </span>
                    </label>
                  </div>
                </div>
              </div>

              {/* 2. Options Section (for choice types) */}
              {["single_choice", "multiple_choice", "boolean"].includes(qType) && (
                <div className="p-5 rounded-2xl bg-surface-brand border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h5 className="text-xs font-extrabold text-ink-primary uppercase tracking-wider">
                        Answer Options
                      </h5>
                      <p className="text-[11px] text-ink-muted">
                        {qType === "boolean"
                          ? "Standard binary choices for clinical triage"
                          : "Configure the options presented to the patient"}
                      </p>
                    </div>
                    {qType !== "boolean" && (
                      <button
                        type="button"
                        onClick={addOption}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent-brand/10 text-accent-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all"
                      >
                        <Plus className="size-3.5" /> Add Option
                      </button>
                    )}
                  </div>

                  <div className="space-y-2 pt-1">
                    {qOptions.map((opt, oIdx) => (
                      <div
                        key={oIdx}
                        className="flex items-center gap-2 bg-surface-light p-2 rounded-xl border border-slate-200"
                      >
                        <span className="size-5 rounded-full bg-slate-100 text-[10px] font-bold text-ink-muted flex items-center justify-center shrink-0">
                          {oIdx + 1}
                        </span>
                        <input
                          value={opt.label}
                          disabled={qType === "boolean"}
                          onChange={(e) => updateOptionLabel(oIdx, e.target.value)}
                          placeholder={`Option ${oIdx + 1}`}
                          className="flex-1 px-3 py-1.5 rounded-lg bg-surface-brand border border-slate-200 text-xs font-semibold text-ink-primary focus:border-accent-brand focus:outline-none disabled:opacity-75"
                        />
                        {qType !== "boolean" && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveOption(oIdx, "up")}
                              disabled={oIdx === 0}
                              className="p-1 text-ink-muted hover:text-ink-primary disabled:opacity-30"
                              title="Move Up"
                            >
                              <ArrowUp className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveOption(oIdx, "down")}
                              disabled={oIdx === qOptions.length - 1}
                              className="p-1 text-ink-muted hover:text-ink-primary disabled:opacity-30"
                              title="Move Down"
                            >
                              <ArrowDown className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteOption(oIdx)}
                              disabled={qOptions.length <= 1}
                              className="p-1 text-rose-500 hover:text-rose-700 disabled:opacity-30"
                              title="Delete Option"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 3. Simple Clinical Action Section */}
              <div className="p-5 rounded-2xl bg-amber-50/50 border border-amber-200/70 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="size-4 text-amber-600" />
                    <div>
                      <h5 className="text-xs font-extrabold text-ink-primary uppercase tracking-wider">
                        Clinical Action (Optional)
                      </h5>
                      <p className="text-[11px] text-ink-muted">
                        Trigger clinical warnings, doctor flags, or safety blocks based on patient answers
                      </p>
                    </div>
                  </div>
                  {!enableClinicalAction ? (
                    <button
                      type="button"
                      onClick={addClinicalRule}
                      className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition-all shadow-xs"
                    >
                      + Add Clinical Rule
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={addClinicalRule}
                      className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-bold hover:bg-amber-200"
                    >
                      + Add Another Rule
                    </button>
                  )}
                </div>

                {enableClinicalAction && clinicalRules.length > 0 && (
                  <div className="space-y-3 pt-1">
                    {clinicalRules.map((rule, rIdx) => (
                      <div
                        key={rIdx}
                        className="p-4 rounded-2xl bg-surface-light border border-amber-200/80 space-y-3"
                      >
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                          <span className="text-[11px] font-bold text-amber-800">
                            Rule #{rIdx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteClinicalRule(rIdx)}
                            className="text-rose-500 hover:text-rose-700 text-xs font-bold flex items-center gap-1"
                          >
                            <Trash2 className="size-3" /> Remove
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-ink-muted uppercase mb-1">
                              IF patient answer is:
                            </label>
                            {["single_choice", "multiple_choice", "boolean"].includes(qType) ? (
                              <select
                                value={String(rule.value)}
                                onChange={(e) => updateClinicalRule(rIdx, "value", e.target.value)}
                                className="w-full p-2.5 rounded-xl bg-surface-brand border border-slate-200 text-xs font-bold text-ink-primary focus:border-accent-brand focus:outline-none"
                              >
                                {qOptions.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                placeholder="Expected answer value..."
                                value={String(rule.value || "")}
                                onChange={(e) => updateClinicalRule(rIdx, "value", e.target.value)}
                                className="w-full p-2.5 rounded-xl bg-surface-brand border border-slate-200 text-xs font-medium text-ink-primary focus:border-accent-brand focus:outline-none"
                              />
                            )}
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-ink-muted uppercase mb-1">
                              THEN action:
                            </label>
                            <select
                              value={rule.action}
                              onChange={(e) => updateClinicalRule(rIdx, "action", e.target.value)}
                              className="w-full p-2.5 rounded-xl bg-surface-brand border border-slate-200 text-xs font-bold text-ink-primary focus:border-accent-brand focus:outline-none"
                            >
                              <option value="flag">⚠️ Show Warning Banner (Flags for prescriber)</option>
                              <option value="refer">📋 Require Doctor Review (Flags consultation)</option>
                              <option value="reject">⛔ Block Submission (Treatment contraindicated)</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-ink-muted uppercase mb-1">
                            Clinical Guidance / Warning Message:
                          </label>
                          <input
                            placeholder="e.g. Please review patient medical history regarding cardiovascular risks."
                            value={rule.message || ""}
                            onChange={(e) => updateClinicalRule(rIdx, "message", e.target.value)}
                            className="w-full p-2.5 rounded-xl bg-surface-brand border border-slate-200 text-xs font-medium text-ink-primary focus:border-accent-brand focus:outline-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 4. Conditional Display Section (Simple Branching) */}
              <div className="p-5 rounded-2xl bg-indigo-50/40 border border-indigo-200/60 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <GitBranch className="size-4 text-indigo-600" />
                    <div>
                      <h5 className="text-xs font-extrabold text-ink-primary uppercase tracking-wider">
                        Conditional Display (Optional)
                      </h5>
                      <p className="text-[11px] text-ink-muted">
                        Only show this question if a previous question received a specific answer
                      </p>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enableCondition}
                      disabled={availableParentQuestions.length === 0}
                      onChange={(e) => {
                        setEnableCondition(e.target.checked);
                        if (e.target.checked && !condition.dependsOnQuestionId && availableParentQuestions[0]) {
                          setCondition({
                            dependsOnQuestionId: availableParentQuestions[0].id,
                            answerValue: "yes",
                          });
                        }
                      }}
                      className="size-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 accent-indigo-600"
                    />
                    <span className="text-xs font-bold text-indigo-900">Enable Branching</span>
                  </label>
                </div>

                {enableCondition && (
                  <div className="pt-2">
                    {availableParentQuestions.length === 0 ? (
                      <p className="text-xs text-ink-muted italic">
                        No previous questions available to branch from. Add more questions first.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-surface-light border border-indigo-200">
                        <div>
                          <label className="block text-[11px] font-bold text-ink-muted uppercase mb-1">
                            Show this question when:
                          </label>
                          <select
                            value={condition.dependsOnQuestionId}
                            onChange={(e) =>
                              setCondition({ ...condition, dependsOnQuestionId: e.target.value })
                            }
                            className="w-full p-2.5 rounded-xl bg-surface-brand border border-slate-200 text-xs font-bold text-ink-primary focus:border-indigo-500 focus:outline-none"
                          >
                            {availableParentQuestions.map((pq, pIdx) => (
                              <option key={pq.id} value={pq.id}>
                                Q{pIdx + 1}: {pq.questionText.slice(0, 50)}...
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-ink-muted uppercase mb-1">
                            Is answered as:
                          </label>
                          <input
                            placeholder="e.g. yes (or specific option label)"
                            value={condition.answerValue}
                            onChange={(e) =>
                              setCondition({ ...condition, answerValue: e.target.value })
                            }
                            className="w-full p-2.5 rounded-xl bg-surface-brand border border-slate-200 text-xs font-bold text-ink-primary focus:border-indigo-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Form Action Buttons */}
              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={resetQuestionForm}
                  className="px-5 py-2.5 rounded-2xl bg-slate-100 text-ink-secondary text-xs font-bold hover:bg-slate-200 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveQuestion}
                  className="px-6 py-2.5 rounded-2xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all shadow-sm flex items-center gap-1.5"
                >
                  <Check className="size-4" />
                  <span>{editingQuestionId ? "Save Changes" : "Add Question"}</span>
                </button>
              </div>
            </div>
          )}

          {/* Clean Questions Cards List */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h4 className="text-sm font-extrabold text-ink-primary uppercase tracking-wider">
                Questionnaire Flow ({editingQuestions.length})
              </h4>
              <span className="text-xs text-ink-muted">
                Use arrows to reorder questions in the patient triage sequence
              </span>
            </div>

            {editingQuestions.length === 0 && !showQuestionForm ? (
              <div className="text-center py-12 space-y-3">
                <FileQuestion className="size-10 text-ink-muted/50 mx-auto" />
                <p className="text-xs font-semibold text-ink-muted">
                  No clinical questions created yet. Click &quot;Add Question&quot; above to build the triage protocol.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {editingQuestions.map((q, idx) => {
                  // Parse rules
                  let rules: ClinicalRule[] = [];
                  let cond: QuestionCondition | null = null;
                  if (q.flagRules) {
                    if (Array.isArray(q.flagRules)) {
                      rules = q.flagRules.filter((r) => r.operator && r.action);
                      cond = q.flagRules.find((r) => r.condition)?.condition || null;
                    } else if (typeof q.flagRules === "object") {
                      if (Array.isArray((q.flagRules as any).rules)) rules = (q.flagRules as any).rules;
                      if ((q.flagRules as any).condition?.dependsOnQuestionId) cond = (q.flagRules as any).condition;
                    }
                  }

                  // Parse options count
                  let optionCount = 0;
                  if (q.options) {
                    if (Array.isArray(q.options)) optionCount = q.options.length;
                    else if (Array.isArray((q.options as any).items)) optionCount = (q.options as any).items.length;
                  }

                  const parentQuestion = cond
                    ? editingQuestions.find((pq) => pq.id === cond!.dependsOnQuestionId)
                    : null;
                  const parentIdx = parentQuestion
                    ? editingQuestions.indexOf(parentQuestion) + 1
                    : null;

                  return (
                    <div
                      key={q.id}
                      className="p-5 rounded-2xl border border-slate-200 bg-surface-brand hover:border-accent-brand/40 transition-all flex flex-col sm:flex-row sm:items-start justify-between gap-4 shadow-xs"
                    >
                      <div className="flex items-start gap-3.5 flex-1">
                        {/* Order & Reorder Controls */}
                        <div className="flex flex-col items-center shrink-0">
                          <span className="size-7 rounded-xl bg-primary-brand text-surface-brand text-xs font-extrabold flex items-center justify-center">
                            Q{idx + 1}
                          </span>
                          <div className="flex flex-col gap-0.5 mt-1.5">
                            <button
                              type="button"
                              onClick={() => moveQuestionOrder(idx, "up")}
                              disabled={idx === 0}
                              className="p-1 rounded text-ink-muted hover:text-ink-primary hover:bg-slate-200 disabled:opacity-20 transition-colors"
                              title="Move Up"
                            >
                              <ArrowUp className="size-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveQuestionOrder(idx, "down")}
                              disabled={idx === editingQuestions.length - 1}
                              className="p-1 rounded text-ink-muted hover:text-ink-primary hover:bg-slate-200 disabled:opacity-20 transition-colors"
                              title="Move Down"
                            >
                              <ArrowDown className="size-3" />
                            </button>
                          </div>
                        </div>

                        {/* Content */}
                        <div className="space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h5 className="text-sm font-bold text-ink-primary">{q.questionText}</h5>
                            {q.isRequired && (
                              <span className="text-[10px] font-extrabold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                                Required
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-ink-muted">
                            <span className="bg-slate-100 text-ink-secondary px-2.5 py-0.5 rounded-md">
                              {typeLabels[q.type] || q.type}
                            </span>
                            {optionCount > 0 && (
                              <span>· {optionCount} choice options</span>
                            )}
                          </div>

                          {/* Clinical Rules Summary */}
                          {rules.length > 0 && (
                            <div className="pt-1.5 flex flex-wrap gap-2">
                              {rules.map((r, rIndex) => (
                                <div
                                  key={rIndex}
                                  className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-xl border ${
                                    r.action === "reject"
                                      ? "bg-rose-50 text-rose-800 border-rose-200"
                                      : r.action === "refer"
                                      ? "bg-amber-50 text-amber-800 border-amber-200"
                                      : "bg-blue-50 text-blue-800 border-blue-200"
                                  }`}
                                >
                                  {r.action === "reject" ? (
                                    <XCircle className="size-3.5 text-rose-600 shrink-0" />
                                  ) : r.action === "refer" ? (
                                    <AlertTriangle className="size-3.5 text-amber-600 shrink-0" />
                                  ) : (
                                    <AlertCircle className="size-3.5 text-blue-600 shrink-0" />
                                  )}
                                  <span>
                                    {r.action === "reject" ? "Blocks" : r.action === "refer" ? "Doctor Review" : "Warning"} if &quot;{String(r.value)}&quot;
                                    {r.message && ` — ${r.message}`}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Condition Summary */}
                          {cond && (
                            <div className="pt-1">
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-lg border border-indigo-200">
                                <GitBranch className="size-3 text-indigo-600" />
                                <span>
                                  Shown only if {parentIdx ? `Q${parentIdx}` : "Question"} is answered as &quot;{cond.answerValue}&quot;
                                </span>
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center gap-2 self-end sm:self-start shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditQuestion(q)}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-ink-primary text-xs font-bold flex items-center gap-1.5 transition-all"
                        >
                          <Edit className="size-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteQuestion(q.id)}
                          className="p-1.5 rounded-xl text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                          title="Delete Question"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
    </AuthGuard>
  );
}
