"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";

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
  const [message, setMessage] = useState("");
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
      .catch((err: unknown) => setMessage((err as Error).message || "Failed to load"))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetch(); }, []);

  async function createQuestionnaire() {
    setMessage("");
    if (!form.treatmentId || !form.title) {
      setMessage("Treatment and title are required");
      return;
    }
    try {
      await apiFetch("/admin/questionnaires", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setShowForm(false);
      setForm({ treatmentId: "", title: "" });
      fetch();
    } catch (err: unknown) {
      setMessage((err as Error).message || "Failed to create questionnaire");
    }
  }

  async function deleteQuestionnaire(id: string) {
    if (!confirm("Delete this questionnaire and all its questions?")) return;
    await apiFetch(`/admin/questionnaires/${id}`, { method: "DELETE" });
    fetch();
  }

  function openEdit(q: Questionnaire) {
    setEditingId(q.id);
    setEditingQuestions(q.questions || []);
    setShowQuestionForm(false);
    setQuestionForm({ questionText: "", type: "single_choice", options: "", isRequired: true, flagRules: "" });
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
      setMessage("Question text is required");
      return;
    }

    let options = null;
    if (questionForm.options && ["single_choice", "multiple_choice"].includes(questionForm.type)) {
      try {
        options = questionForm.options.split("\n").filter((o) => o.trim()).map((o) => ({ label: o.trim(), value: o.trim().toLowerCase().replace(/\s+/g, "_") }));
      } catch {
        setMessage("Invalid options format. Put each option on a new line.");
        return;
      }
    }

    let flagRules = null;
    if (questionForm.flagRules) {
      try {
        flagRules = JSON.parse(questionForm.flagRules);
      } catch {
        setMessage("Invalid flag rules JSON. Use an array: [{\"operator\":\"equals\",\"value\":\"Yes\",\"action\":\"reject\",\"message\":\"Not suitable\"}]");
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
      setQuestionForm({ questionText: "", type: "single_choice", options: "", isRequired: true, flagRules: "" });
      setMessage("");
    } catch (err: unknown) {
      setMessage((err as Error).message || "Failed to add question");
    }
  }

  async function updateQuestion() {
    if (!editingQuestionId || !questionForm.questionText) return;

    let options = null;
    if (questionForm.options && ["single_choice", "multiple_choice"].includes(questionForm.type)) {
      options = questionForm.options.split("\n").filter((o) => o.trim()).map((o) => ({ label: o.trim(), value: o.trim().toLowerCase().replace(/\s+/g, "_") }));
    }

    let flagRules = null;
    if (questionForm.flagRules) {
      try {
        flagRules = JSON.parse(questionForm.flagRules);
      } catch {
        setMessage("Invalid flag rules JSON");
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

      setEditingQuestions(editingQuestions.map((q) => q.id === editingQuestionId ? updated : q));
      setEditingQuestionId(null);
      setShowQuestionForm(false);
      setQuestionForm({ questionText: "", type: "single_choice", options: "", isRequired: true, flagRules: "" });
      setMessage("");
    } catch (err: unknown) {
      setMessage((err as Error).message || "Failed to update question");
    }
  }

  async function deleteQuestion(qId: string) {
    if (!confirm("Delete this question?")) return;
    await apiFetch(`/admin/questions/${qId}`, { method: "DELETE" });
    setEditingQuestions(editingQuestions.filter((q) => q.id !== qId));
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
        r.action === "reject" ? "Reject" : r.action === "refer" ? "Refer" : r.action === "flag" ? "Flag" : String(r.action || "flag");
      const op = r.operator ? ` ${r.operator} ` : " ";
      return `${action} if answer${op}${JSON.stringify(r.value)}${r.message ? ` — ${r.message}` : ""}`;
    });
    return parts.join(" | ");
  };

  const typeLabels: Record<string, string> = {
    single_choice: "Single Choice",
    multiple_choice: "Multiple Choice",
    text: "Text",
    boolean: "Yes/No",
    number_range: "Number Range",
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Questionnaires</h2>
        {!editingId && (
          <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">
            {showForm ? "Cancel" : "New Questionnaire"}
          </button>
        )}
      </div>

      {message && <div className="px-4 py-3 rounded-lg text-sm mb-4 bg-red-50 text-error">{message}</div>}

      {!editingId && showForm && (
        <div className="bg-white rounded-xl shadow-card p-5 mb-6 space-y-3">
          <h3 className="font-semibold">Create New Questionnaire</h3>
          <p className="text-sm text-text-muted">This will create a new version and deactivate any existing questionnaire for the selected treatment.</p>
          <select value={form.treatmentId} onChange={(e) => setForm({ ...form, treatmentId: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm">
            <option value="">Select Treatment *</option>
            {treatments.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <input placeholder="Title (e.g. Hair Loss Assessment)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
          <button onClick={createQuestionnaire} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">Create</button>
        </div>
      )}

      {!editingId && (
        <div className="bg-white rounded-xl shadow-card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-text-muted text-xs uppercase">
              <tr>
                <th className="text-left px-5 py-3">Title</th>
                <th className="text-left px-5 py-3">Treatment</th>
                <th className="text-left px-5 py-3">Version</th>
                <th className="text-left px-5 py-3">Questions</th>
                <th className="text-left px-5 py-3">Status</th>
                <th className="text-right px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? <tr><td colSpan={6} className="px-5 py-8 text-center">Loading...</td></tr> :
               items.length === 0 ? <tr><td colSpan={6} className="px-5 py-8 text-center text-text-muted">No questionnaires yet. Create one to configure consultation questions.</td></tr> :
               items.map((q) => (
                <tr key={q.id}>
                  <td className="px-5 py-3 font-medium">{q.title}</td>
                  <td className="px-5 py-3 text-text-secondary">{q.treatmentName || "—"}</td>
                  <td className="px-5 py-3 text-text-muted text-xs">v{q.version}</td>
                  <td className="px-5 py-3">{q.questionCount}</td>
                  <td className="px-5 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${q.isActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}>
                      {q.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right space-x-2">
                    <button onClick={() => openEdit(q)} className="text-primary text-xs hover:underline font-medium">Manage Questions</button>
                    <button onClick={() => deleteQuestionnaire(q.id)} className="text-error text-xs hover:underline">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editingId && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <button onClick={closeEdit} className="text-sm text-primary hover:underline">&larr; Back to Questionnaires</button>
            <h3 className="font-semibold text-lg">
              {items.find((q) => q.id === editingId)?.title} — Questions
            </h3>
          </div>

          <div className="bg-white rounded-xl shadow-card p-4">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-medium">Questions ({editingQuestions.length})</h4>
              {!showQuestionForm && (
                <button onClick={() => { setShowQuestionForm(true); setEditingQuestionId(null); setQuestionForm({ questionText: "", type: "single_choice", options: "", isRequired: true, flagRules: "" }); }} className="px-3 py-1.5 text-sm bg-primary text-white rounded-lg hover:bg-primary-light">
                  Add Question
                </button>
              )}
            </div>

            {showQuestionForm && (
              <div className="mb-4 p-4 border border-gray-200 rounded-lg bg-gray-50 space-y-3">
                <h5 className="font-medium text-sm">{editingQuestionId ? "Edit Question" : "New Question"}</h5>
                <input
                  placeholder="Question text *"
                  value={questionForm.questionText}
                  onChange={(e) => setQuestionForm({ ...questionForm, questionText: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <select value={questionForm.type} onChange={(e) => setQuestionForm({ ...questionForm, type: e.target.value })} className="px-3 py-2 border rounded-lg text-sm">
                    <option value="single_choice">Single Choice</option>
                    <option value="multiple_choice">Multiple Choice</option>
                    <option value="text">Text Answer</option>
                    <option value="boolean">Yes / No</option>
                    <option value="number_range">Number Range</option>
                  </select>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={questionForm.isRequired} onChange={(e) => setQuestionForm({ ...questionForm, isRequired: e.target.checked })} className="rounded" />
                    Required
                  </label>
                </div>
                {["single_choice", "multiple_choice"].includes(questionForm.type) && (
                  <div>
                    <label className="text-xs text-text-muted uppercase font-semibold">Options (one per line)</label>
                    <textarea
                      value={questionForm.options}
                      onChange={(e) => setQuestionForm({ ...questionForm, options: e.target.value })}
                      placeholder={"Yes\nNo\nMaybe"}
                      rows={4}
                      className="w-full mt-1 px-3 py-2 border rounded-lg text-sm font-mono"
                    />
                  </div>
                )}
                <div>
                  <label className="text-xs text-text-muted uppercase font-semibold">Consultation Logic (JSON)</label>
                  <textarea
                    value={questionForm.flagRules}
                    onChange={(e) => setQuestionForm({ ...questionForm, flagRules: e.target.value })}
                    placeholder={'[\n  { "operator": "equals", "value": "Yes", "action": "reject", "message": "Not suitable" }\n]'}
                    rows={4}
                    className="w-full mt-1 px-3 py-2 border rounded-lg text-sm font-mono"
                  />
                  <p className="text-xs text-text-muted mt-1">
                    Array of rules. <strong>operator</strong> = equals | not_equals | in | gt | lt | gte | lte · <strong>value</strong> = compared value · <strong>action</strong> = reject | refer | flag · optional <strong>message</strong>.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button onClick={editingQuestionId ? updateQuestion : addQuestion} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">
                    {editingQuestionId ? "Update" : "Add Question"}
                  </button>
                  <button onClick={() => { setShowQuestionForm(false); setEditingQuestionId(null); }} className="px-4 py-2 border border-gray-300 text-sm rounded-lg hover:bg-gray-100">
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {editingQuestions.length === 0 && !showQuestionForm && (
              <p className="text-sm text-text-muted text-center py-8">No questions yet. Click "Add Question" to start building this questionnaire.</p>
            )}

            <div className="space-y-3">
              {editingQuestions.map((q, idx) => (
                <div key={q.id} className="p-4 border border-gray-200 rounded-lg">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-mono text-text-muted">#{idx + 1}</span>
                        <span className="text-sm font-medium">{q.questionText}</span>
                        {q.isRequired && <span className="text-xs text-error">*</span>}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-text-muted">
                        <span>{typeLabels[q.type] || q.type}</span>
                        {q.options && <span>{q.options.length} options</span>}
                      </div>
                      {q.flagRules && (
                        <div className="mt-2 text-xs">
                          <span className="text-text-muted font-medium">Logic: </span>
                          <span className="text-primary">{getFlagRuleDescription(q.flagRules)}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2 ml-4">
                      <button onClick={() => startEditQuestion(q)} className="text-primary text-xs hover:underline">Edit</button>
                      <button onClick={() => deleteQuestion(q.id)} className="text-error text-xs hover:underline">Delete</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
