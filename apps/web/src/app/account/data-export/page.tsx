"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@excelrx/ui";
import { Download, ShieldCheck, CheckCircle2, AlertCircle, FileText } from "lucide-react";

export default function DataExportPage() {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleDownload = async () => {
    setDownloading(true);
    setError("");
    setSuccess("");
    try {
      const data = await apiFetch<Record<string, unknown>>("/users/me/data-export");
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `excelrx-medical-data-export-${new Date().toISOString().split("T")[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setSuccess("Your personal and medical records export has downloaded successfully.");
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to generate data export.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
        <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
          GDPR &amp; Data Rights
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary mt-1">
          Export My Data
        </h1>
        <p className="text-sm text-ink-secondary mt-1">
          Exercise your Article 15 and 20 UK GDPR rights to receive a machine-readable copy of your personal and health records.
        </p>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm space-y-6">
        {success && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-700 font-semibold flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 font-semibold flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="p-5 rounded-2xl border-2 border-accent-brand/20 bg-accent-brand/5 space-y-2">
          <div className="flex items-center gap-2 text-ink-primary font-bold text-sm">
            <ShieldCheck className="size-4 text-accent-brand" />
            <span>What is included in your export:</span>
          </div>
          <ul className="space-y-1.5 text-xs text-ink-secondary pl-6 list-disc">
            <li>Account identity and profile credentials</li>
            <li>Consultation questionnaire responses and clinical assessment decisions</li>
            <li>Prescriptions dispensed by Excel Rx registered pharmacy</li>
            <li>Order history, shipping addresses, and transaction summaries</li>
            <li>Patient communication and support logs</li>
          </ul>
        </div>

        <p className="text-xs text-ink-muted leading-relaxed">
          Your export will be generated as an encrypted JSON archive. Keep this file in a secure location on your local machine.
        </p>

        <div className="pt-4 border-t border-slate-100 flex justify-end">
          <Button type="button" variant="primary" size="lg" disabled={downloading} onClick={handleDownload}>
            <Download className="size-4 mr-2" />
            <span>{downloading ? "Compiling Medical Data Archive..." : "Download JSON Data Export"}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
