"use client";

import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@excelrx/ui";
import { FileHeart, Plus, Edit2, CheckCircle2, AlertCircle, ShieldAlert } from "lucide-react";

interface MedicalHistory {
  conditions: string[];
  allergies: string[];
  currentMedications: string[];
}

export default function MedicalHistoryPage() {
  const [history, setHistory] = useState<MedicalHistory>({
    conditions: [],
    allergies: [],
    currentMedications: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({
    conditions: "",
    allergies: "",
    currentMedications: "",
  });

  useEffect(() => {
    loadMedicalHistory();
  }, []);

  const loadMedicalHistory = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<MedicalHistory>("/auth/me/medical-history");
      setHistory(data);
      setFormData({
        conditions: (data.conditions || []).join("\n"),
        allergies: (data.allergies || []).join("\n"),
        currentMedications: (data.currentMedications || []).join("\n"),
      });
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to load medical history");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await apiFetch("/auth/me/medical-history", {
        method: "PATCH",
        body: JSON.stringify({
          conditions: formData.conditions.split("\n").filter((line) => line.trim()),
          allergies: formData.allergies.split("\n").filter((line) => line.trim()),
          currentMedications: formData.currentMedications.split("\n").filter((line) => line.trim()),
        }),
      });
      setEditing(false);
      loadMedicalHistory();
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to update medical history");
    }
  };

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
          <p className="text-sm font-semibold text-ink-muted">Loading medical record history...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
              Clinical Background
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary mt-1">
              Medical History &amp; Allergies
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              Keep your health profile accurate to prevent dangerous drug interactions.
            </p>
          </div>
          {!editing && (
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => setEditing(true)}
              className="self-start sm:self-auto"
            >
              <Edit2 className="size-4 mr-1.5" />
              <span>Edit Medical Details</span>
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 font-semibold flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {editing ? (
        <form onSubmit={handleSubmit} className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm space-y-6">
          <div>
            <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
              Diagnosed Medical Conditions (one per line)
            </label>
            <textarea
              rows={4}
              value={formData.conditions}
              onChange={(e) => setFormData((p) => ({ ...p, conditions: e.target.value }))}
              placeholder="e.g. Asthma&#10;Hypertension&#10;Type 2 Diabetes"
              className="w-full rounded-2xl border border-slate-200 bg-surface-brand p-4 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
              Known Drug Allergies &amp; Intolerances (one per line)
            </label>
            <textarea
              rows={3}
              value={formData.allergies}
              onChange={(e) => setFormData((p) => ({ ...p, allergies: e.target.value }))}
              placeholder="e.g. Penicillin&#10;Sulphonamides&#10;Aspirin"
              className="w-full rounded-2xl border border-slate-200 bg-surface-brand p-4 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
              Current Medications &amp; Daily Supplements (one per line)
            </label>
            <textarea
              rows={4}
              value={formData.currentMedications}
              onChange={(e) => setFormData((p) => ({ ...p, currentMedications: e.target.value }))}
              placeholder="e.g. Ramipril 5mg daily&#10;Salbutamol inhaler as needed&#10;Vitamin D3"
              className="w-full rounded-2xl border border-slate-200 bg-surface-brand p-4 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
            />
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <Button type="button" variant="outline" size="md" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md">
              Save Medical Record
            </Button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Conditions */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-sm space-y-3">
            <h2 className="text-sm font-extrabold text-ink-primary pb-3 border-b border-slate-100">
              Medical Conditions
            </h2>
            {history.conditions?.length > 0 ? (
              <ul className="space-y-2 text-xs text-ink-secondary">
                {history.conditions.map((c, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="size-1.5 rounded-full bg-accent-brand mt-1.5 shrink-0" />
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-ink-muted italic">No diagnosed conditions recorded.</p>
            )}
          </div>

          {/* Allergies */}
          <div className="rounded-3xl border-2 border-red-200 bg-red-50/50 p-6 shadow-sm space-y-3">
            <div className="flex items-center gap-1.5 text-red-800 font-extrabold text-sm pb-3 border-b border-red-200">
              <ShieldAlert className="size-4 text-red-600" />
              <h2>Allergies &amp; Warnings</h2>
            </div>
            {history.allergies?.length > 0 ? (
              <ul className="space-y-2 text-xs text-red-900 font-semibold">
                {history.allergies.map((a, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="size-1.5 rounded-full bg-red-500 mt-1.5 shrink-0" />
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-red-700 italic">No known drug allergies reported.</p>
            )}
          </div>

          {/* Current Medications */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-sm space-y-3">
            <h2 className="text-sm font-extrabold text-ink-primary pb-3 border-b border-slate-100">
              Current Medications
            </h2>
            {history.currentMedications?.length > 0 ? (
              <ul className="space-y-2 text-xs text-ink-secondary">
                {history.currentMedications.map((m, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="size-1.5 rounded-full bg-accent-brand mt-1.5 shrink-0" />
                    <span>{m}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-ink-muted italic">No concurrent medicines listed.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
