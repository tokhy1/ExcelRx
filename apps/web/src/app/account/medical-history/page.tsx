"use client";

import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api-client";

interface MedicalHistory {
  conditions: string[];
  allergies: string[];
  currentMedications: string[];
}

export default function MedicalHistoryPage() {
  return <MedicalHistoryContent />;
}

function MedicalHistoryContent() {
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
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
          <p className="text-text-secondary">Loading medical history...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="py-6 lg:py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-2xl font-bold text-text-primary">Medical History</h1>
        {!editing && (
          <button onClick={() => setEditing(true)} className="btn-primary">
            Edit Medical History
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-sm text-error mb-4">{error}</div>
      )}

      <div className="space-y-6">
        {/* Conditions */}
        <div className="bg-white rounded-2xl shadow-card p-5">
          <h2 className="font-semibold text-text-primary mb-3">Medical Conditions</h2>
          {editing ? (
            <textarea
              value={formData.conditions}
              onChange={(e) => setFormData({ ...formData, conditions: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              rows={4}
              placeholder="Enter each condition on a new line (e.g., Hypertension, Diabetes)"
            />
          ) : (
            <div className="text-text-secondary">
              {history.conditions.length > 0 ? (
                <ul className="list-disc list-inside space-y-1">
                  {history.conditions.map((condition, index) => (
                    <li key={index}>{condition}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-text-muted">No medical conditions recorded</p>
              )}
            </div>
          )}
        </div>

        {/* Allergies */}
        <div className="bg-white rounded-2xl shadow-card p-5">
          <h2 className="font-semibold text-text-primary mb-3">Allergies</h2>
          {editing ? (
            <textarea
              value={formData.allergies}
              onChange={(e) => setFormData({ ...formData, allergies: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              rows={4}
              placeholder="Enter each allergy on a new line (e.g., Penicillin, Latex)"
            />
          ) : (
            <div className="text-text-secondary">
              {history.allergies.length > 0 ? (
                <ul className="list-disc list-inside space-y-1">
                  {history.allergies.map((allergy, index) => (
                    <li key={index} className="text-error">{allergy}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-text-muted">No allergies recorded</p>
              )}
            </div>
          )}
        </div>

        {/* Current Medications */}
        <div className="bg-white rounded-2xl shadow-card p-5">
          <h2 className="font-semibold text-text-primary mb-3">Current Medications</h2>
          {editing ? (
            <textarea
              value={formData.currentMedications}
              onChange={(e) => setFormData({ ...formData, currentMedications: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              rows={4}
              placeholder="Enter each medication on a new line (e.g., Metformin 500mg)"
            />
          ) : (
            <div className="text-text-secondary">
              {history.currentMedications.length > 0 ? (
                <ul className="list-disc list-inside space-y-1">
                  {history.currentMedications.map((medication, index) => (
                    <li key={index}>{medication}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-text-muted">No current medications</p>
              )}
            </div>
          )}
        </div>
      </div>

      {editing && (
        <div className="flex gap-3 mt-6">
          <button onClick={handleSubmit} className="btn-primary">
            Save Medical History
          </button>
          <button onClick={() => { setEditing(false); loadMedicalHistory(); }} className="btn-secondary">
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
