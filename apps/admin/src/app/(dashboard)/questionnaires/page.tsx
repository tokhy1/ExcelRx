"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import {
  FileQuestion,
  Plus,
  Edit,
  Trash2,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Stethoscope,
  Code,
  ArrowLeft,
} from "lucide-react";

interface Question {
  id: string;
  questionText: string;
  type: string;
  options: any[] | null;
  isRequired: boolean;
  orderIndex: number;
  flagRules: any | null;
}

interface Questionnaire {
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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingQuestions, setEditingQuestions] = useState<Question[]>([]);
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [questionForm, setQuestionForm] = useState({
    questionText: "",
    type: "single_choice",
    options: "",
    isRequired: true,
    flagRules: "",
  });
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);

  const fetch = () => {
    setLoading(true);
    Promise.all([
      apiFetch<Questionnaire[]>("/admin/questionnaires"),
      apiFetch<any[]>("/admin/treatments"),
    ])
      .then(([q, t]) => {
        setItems(q);
        setTreatments(t);
      })
      .catch((err: unknown) =>
        setMessage({ text: (err as Error).message || "Failed to load", type: "error" })
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetch();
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
      fetch();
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
      fetch();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to delete", type: "error" });
    }
  }

  function openEdit(q: Questionnaire) {
    setEditingId(q.id);
    setEditingQuestions(q.questions || []);
    setShowQuestionForm(false);
    setQuestionForm({
      questionText: "",
      type: "single_choice",
      options: "",
      isRequired: true,
      flagRules: "",
    });
    setEditingQuestionId(null);
  }

  function closeEdit() {
    setEditingId(null);
    setEditingQuestions([]);
    setShowQuestionForm(false);
    setEditingQuestionId(null);
  }

  async function addQuestion() {
    if (!questionForm.questionText) {
      setMessage({ text: "Question text is required", type: "error" });
      return;
    }

    let options = null;
    if (questionForm.options && ["single_choice", "multiple_choice"].includes(questionForm.type)) {
      try {
        options = questionForm.options
          .split("\n")
          .filter((o) => o.trim())
          .map((o) => ({
            label: o.trim(),
            value: o.trim().toLowerCase().replace(/\s+/g, "_"),
          }));
      } catch {
        setMessage({
          text: "Invalid options format. Put each option on a new line.",
          type: "error",
        });
        return;
      }
    }

    let flagRules = null;
    if (questionForm.flagRules) {
      try {
        flagRules = JSON.parse(questionForm.flagRules);
      } catch {
        setMessage({
          text: 'Invalid flag rules JSON. Format: [{"operator":"equals","value":"Yes","action":"reject","message":"Not suitable"}]',
          type: "error",
        });
        return;
      }
    }

    try {
      const newQuestion = await apiFetch<Question>(`/admin/questionnaires/${editingId}/questions`, {
        method: "POST",
        body: JSON.stringify({
          questionText: questionForm.questionText,
          type: questionForm.type,
          options,
          isRequired: questionForm.isRequired,
          flagRules,
        }),
      });

      setEditingQuestions([...editingQuestions, newQuestion]);
      setShowQuestionForm(false);
      setQuestionForm({
        questionText: "",
        type: "single_choice",
        options: "",
        isRequired: true,
        flagRules: "",
      });
      setMessage({ text: "Question added successfully", type: "success" });
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to add question", type: "error" });
    }
  }

  async function updateQuestion() {
    if (!editingQuestionId || !questionForm.questionText) return;

    let options = null;
    if (questionForm.options && ["single_choice", "multiple_choice"].includes(questionForm.type)) {
      options = questionForm.options
        .split("\n")
        .filter((o) => o.trim())
        .map((o) => ({
          label: o.trim(),
          value: o.trim().toLowerCase().replace(/\s+/g, "_"),
        }));
    }

    let flagRules = null;
    if (questionForm.flagRules) {
      try {
        flagRules = JSON.parse(questionForm.flagRules);
      } catch {
        setMessage({ text: "Invalid flag rules JSON syntax", type: "error" });
        return;
      }
    }

    try {
      const updated = await apiFetch<Question>(`/admin/questions/${editingQuestionId}`, {
        method: "PATCH",
        body: JSON.stringify({
          questionText: questionForm.questionText,
          type: questionForm.type,
          options,
          isRequired: questionForm.isRequired,
          flagRules,
        }),
      });

      setEditingQuestions(
        editingQuestions.map((q) => (q.id === editingQuestionId ? updated : q))
      );
      setEditingQuestionId(null);
      setShowQuestionForm(false);
      setQuestionForm({
        questionText: "",
        type: "single_choice",
        options: "",
        isRequired: true,
        flagRules: "",
      });
      setMessage({ text: "Question updated successfully", type: "success" });
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to update question", type: "error" });
    }
  }

  async function deleteQuestion(qId: string) {
    if (!confirm("Delete this question from template?")) return;
    try {
      await apiFetch(`/admin/questions/${qId}`, { method: "DELETE" });
      setEditingQuestions(editingQuestions.filter((q) => q.id !== qId));
      setMessage({ text: "Question deleted", type: "success" });
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to delete question", type: "error" });
    }
  }

  function startEditQuestion(q: Question) {
    setEditingQuestionId(q.id);
    setShowQuestionForm(true);
    setQuestionForm({
      questionText: q.questionText,
      type: q.type,
      options: q.options ? q.options.map((o: any) => o.label || o).join("\n") : "",
      isRequired: q.isRequired,
      flagRules: q.flagRules ? JSON.stringify(q.flagRules, null, 2) : "",
    });
  }

  const getFlagRuleDescription = (flagRules: any) => {
    if (!Array.isArray(flagRules) || flagRules.length === 0) return null;
    const parts = flagRules.map((r: any) => {
      const action =
        r.action === "reject"
          ? "Auto-Reject"
          : r.action === "refer"
          ? "Refer to GP"
          : r.action === "flag"
          ? "Clinical Flag"
          : String(r.action || "flag");
      const op = r.operator ? ` ${r.operator} ` : " ";
      return `${action} if answer${op}${JSON.stringify(r.value)}${
        r.message ? ` ("${r.message}")` : ""
      }`;
    });
    return parts.join(" | ");
  };

  const typeLabels: Record<string, string> = {
    single_choice: "Single Choice (Radio)",
    multiple_choice: "Multiple Choice (Checkboxes)",
    text: "Freeform Text",
    boolean: "Yes / No Toggle",
    number_range: "Numeric Input",
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">
            Consultation Questionnaires
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Dynamic medical triage forms, logic branching, and contraindication flag rules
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
          className={`flex items-center gap-2.5 p-4 rounded-2xl text-xs font-semibold ${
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
                placeholder="e.g. Hair Loss Assessment"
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
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <button
                type="button"
                onClick={closeEdit}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted hover:text-ink-primary mb-2 transition-colors"
              >
                <ArrowLeft className="size-3.5" /> Back to Questionnaires
              </button>
              <h3 className="text-xl font-extrabold text-ink-primary tracking-tight">
                {items.find((q) => q.id === editingId)?.title} — Questions ({editingQuestions.length})
              </h3>
            </div>
            {!showQuestionForm && (
              <button
                type="button"
                onClick={() => {
                  setShowQuestionForm(true);
                  setEditingQuestionId(null);
                  setQuestionForm({
                    questionText: "",
                    type: "single_choice",
                    options: "",
                    isRequired: true,
                    flagRules: "",
                  });
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all shadow-xs"
              >
                <Plus className="size-4" /> Add Question
              </button>
            )}
          </div>

          {/* Add / Edit Question Form */}
          {showQuestionForm && (
            <div className="rounded-3xl border border-accent-brand/30 bg-surface-brand p-6 sm:p-8 shadow-md space-y-4 animate-slide-up">
              <h4 className="text-base font-extrabold text-ink-primary">
                {editingQuestionId ? "Edit Question" : "New Question"}
              </h4>
              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                  Question Text *
                </label>
                <input
                  placeholder="e.g. Do you have a history of heart disease or liver impairment?"
                  value={questionForm.questionText}
                  onChange={(e) =>
                    setQuestionForm({ ...questionForm, questionText: e.target.value })
                  }
                  className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-medium text-ink-primary focus:border-accent-brand focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                    Answer Field Type
                  </label>
                  <select
                    value={questionForm.type}
                    onChange={(e) => setQuestionForm({ ...questionForm, type: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-semibold text-ink-primary focus:border-accent-brand focus:outline-none"
                  >
                    <option value="single_choice">Single Choice (Radio Buttons)</option>
                    <option value="multiple_choice">Multiple Choice (Checkboxes)</option>
                    <option value="boolean">Yes / No Toggle</option>
                    <option value="text">Freeform Text</option>
                    <option value="number_range">Numeric Input</option>
                  </select>
                </div>

                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="req"
                    checked={questionForm.isRequired}
                    onChange={(e) =>
                      setQuestionForm({ ...questionForm, isRequired: e.target.checked })
                    }
                    className="rounded border-slate-300 text-accent-brand focus:ring-accent-brand"
                  />
                  <label htmlFor="req" className="text-xs font-semibold text-ink-primary cursor-pointer">
                    Required question (patient must answer before submitting)
                  </label>
                </div>
              </div>

              {["single_choice", "multiple_choice"].includes(questionForm.type) && (
                <div>
                  <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                    Answer Options (one per line)
                  </label>
                  <textarea
                    value={questionForm.options}
                    onChange={(e) =>
                      setQuestionForm({ ...questionForm, options: e.target.value })
                    }
                    placeholder={"Yes\nNo\nNot Sure"}
                    rows={3}
                    className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-mono text-ink-primary focus:border-accent-brand focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-1 flex items-center gap-1.5">
                  <Code className="size-3.5 text-accent-brand" />
                  Clinical Flag & Rejection Rules (JSON)
                </label>
                <textarea
                  value={questionForm.flagRules}
                  onChange={(e) =>
                    setQuestionForm({ ...questionForm, flagRules: e.target.value })
                  }
                  placeholder={
                    '[\n  { "operator": "equals", "value": "Yes", "action": "reject", "message": "Treatment contraindicated" }\n]'
                  }
                  rows={4}
                  className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-mono text-ink-primary focus:border-accent-brand focus:outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowQuestionForm(false);
                    setEditingQuestionId(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-ink-secondary text-xs font-bold hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={editingQuestionId ? updateQuestion : addQuestion}
                  className="px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary"
                >
                  {editingQuestionId ? "Update Question" : "Add Question"}
                </button>
              </div>
            </div>
          )}

          {/* List of configured questions */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs space-y-3">
            {editingQuestions.length === 0 && !showQuestionForm ? (
              <p className="text-center text-xs text-ink-muted py-8">
                No clinical questions created yet. Click &quot;Add Question&quot; to build the assessment form.
              </p>
            ) : (
              editingQuestions.map((q, idx) => (
                <div
                  key={q.id}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-colors flex items-start justify-between gap-4"
                >
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-accent-brand bg-accent-brand/10 px-2 py-0.5 rounded-md">
                        Q{idx + 1}
                      </span>
                      <span className="text-xs font-bold text-ink-primary">{q.questionText}</span>
                      {q.isRequired && <span className="text-xs font-bold text-rose-500">*</span>}
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-ink-muted font-medium">
                      <span>{typeLabels[q.type] || q.type}</span>
                      {q.options && <span>· {q.options.length} options defined</span>}
                    </div>
                    {q.flagRules && (
                      <div className="mt-2 text-[11px] p-2 rounded-xl bg-amber-50/80 border border-amber-200/60 text-amber-900 font-medium">
                        <span className="font-bold">Logic Flag: </span>
                        <span>{getFlagRuleDescription(q.flagRules)}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEditQuestion(q)}
                      className="p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-slate-200 transition-colors"
                      title="Edit"
                    >
                      <Edit className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteQuestion(q.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
