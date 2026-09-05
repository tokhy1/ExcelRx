"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { getConsultationDisplayStatus } from "@/lib/consultation-status";
import { formatCurrency } from "@excelrx/utils/client";
import {
  ArrowLeft,
  Stethoscope,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  ShoppingBag,
  User,
  ShieldCheck,
  Calendar,
  Pill,
  ChevronRight,
} from "lucide-react";

interface QuestionAnswer {
  questionId: string;
  questionText: string;
  answer: string;
  isFlagged?: boolean;
}

interface ConsultationDetail {
  id: string;
  treatmentId: string;
  treatmentName: string;
  treatmentSlug?: string;
  treatmentDescription?: string;
  treatmentRequiresPrescription?: number;
  status: string;
  clinicalNotes: string | null;
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  selectedVariant?: {
    id: string;
    name: string;
    sku: string;
    price: string;
  } | null;
  doctor?: {
    id: string;
    gmcNumber: string;
    name: string;
  } | null;
  order?: {
    id: string;
    orderNumber: string;
    status: string;
    total: string;
    createdAt: string;
  } | null;
  prescription?: {
    id: string;
    status: string;
    validUntil: string | null;
    issuedAt: string;
    pdfUrl: string | null;
  } | null;
  answers?: QuestionAnswer[];
  medicalHistory?: {
    conditions: string[];
    allergies: string[];
    currentMedications: string[];
  } | null;
}

export default function AccountConsultationDetailPage() {
  const params = useParams<{ id: string }>();
  const consultationId = params.id;

  return <ConsultationDetailContent consultationId={consultationId} />;
}

function ConsultationDetailContent({ consultationId }: { consultationId: string }) {
  const [consultation, setConsultation] = useState<ConsultationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (consultationId) {
      loadConsultation();
    }
  }, [consultationId]);

  const loadConsultation = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<ConsultationDetail>(`/consultations/${consultationId}`);
      setConsultation(data);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to load consultation");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
          <p className="text-sm font-semibold text-ink-muted">Loading consultation record...</p>
        </div>
      </div>
    );
  }

  if (error || !consultation) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-10 text-center space-y-4 shadow-sm">
        <div className="size-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto text-rose-600">
          <AlertCircle className="size-6" />
        </div>
        <h2 className="text-xl font-extrabold text-ink-primary">Consultation not found</h2>
        <p className="text-sm text-ink-secondary max-w-md mx-auto">{error || "This consultation does not exist."}</p>
        <Link
          href="/account/consultations"
          className="inline-flex items-center gap-2 rounded-full bg-primary-brand px-6 py-2.5 text-xs font-bold text-surface-brand hover:bg-accent-brand hover:text-ink-primary transition-all"
        >
          <ArrowLeft className="size-4" />
          <span>Back to Consultations</span>
        </Link>
      </div>
    );
  }

  const config = getConsultationDisplayStatus({
    status: consultation.status,
    order: consultation.order,
  });

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <Link
          href="/account/consultations"
          className="inline-flex items-center gap-2 text-xs font-bold text-ink-muted hover:text-accent-brand transition-colors"
        >
          <ArrowLeft className="size-4" />
          <span>Back to Clinical Records</span>
        </Link>
        <span className="text-xs font-mono text-ink-muted bg-slate-100 px-3 py-1 rounded-full">
          ID: {consultation.id}
        </span>
      </div>

      {/* Main Card */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-accent-brand">
              Clinical Assessment Record
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary">
              {consultation.treatmentName}
            </h1>
            <p className="text-xs text-ink-muted">
              Submitted on {new Date(consultation.createdAt).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold self-start sm:self-auto ${config.color}`}
          >
            {config.label}
          </span>
        </div>

        {/* Prescriber & Notes */}
        {consultation.doctor || consultation.clinicalNotes || consultation.rejectionReason ? (
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-5 space-y-3 text-xs">
            <div className="flex items-center gap-2 font-extrabold text-ink-primary uppercase tracking-wider">
              <Stethoscope className="size-4 text-accent-brand" />
              <span>Doctor Assessment & Clinical Evaluation</span>
            </div>

            {consultation.doctor && (
              <div className="p-3 rounded-xl bg-white border border-slate-100">
                <p className="font-bold text-ink-primary">{consultation.doctor.name}</p>
                <p className="text-ink-muted text-[11px]">
                  Registered UK Prescriber • GMC #{consultation.doctor.gmcNumber}
                </p>
              </div>
            )}

            {consultation.clinicalNotes && (
              <div className="p-3 rounded-xl bg-white border border-slate-100">
                <span className="font-bold text-ink-primary block mb-1">Doctor Advice:</span>
                <p className="italic text-ink-secondary">&ldquo;{consultation.clinicalNotes}&rdquo;</p>
              </div>
            )}

            {consultation.rejectionReason && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800">
                <span className="font-bold block mb-1">Decline Notice:</span>
                <p>{consultation.rejectionReason}</p>
              </div>
            )}
          </div>
        ) : null}

        {/* Linked Order / Prescription Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-ink-primary">
              <Pill className="size-4 text-primary-brand" />
              <span>Prescription Status</span>
            </div>
            <p className="text-ink-secondary capitalize">
              {consultation.prescription?.status || (consultation.status === "approved" ? "Approved & Issued" : "Pending Doctor Review")}
            </p>
          </div>

          <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-ink-primary">
              <ShoppingBag className="size-4 text-accent-brand" />
              <span>Linked Pharmacy Order</span>
            </div>
            {consultation.order ? (
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-mono font-bold text-ink-primary block">
                    {consultation.order.orderNumber}
                  </span>
                  <span className="text-ink-muted">
                    {formatCurrency(consultation.order.total, "GBP")}
                  </span>
                </div>
                <Link
                  href={`/account/orders/${consultation.order.id}`}
                  className="font-bold text-accent-brand hover:underline"
                >
                  View Order →
                </Link>
              </div>
            ) : consultation.status === "approved" ? (
              <Link
                href={`/checkout?consultationId=${consultation.id}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition-all text-[11px]"
              >
                <span>Proceed to Checkout</span>
                <ChevronRight className="size-3.5" />
              </Link>
            ) : (
              <p className="text-ink-muted">Order can be completed once approved.</p>
            )}
          </div>
        </div>
      </div>

      {/* Answers Section */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <FileText className="size-4 text-primary-brand" />
            <h2 className="text-sm font-extrabold text-ink-primary uppercase tracking-wider">
              Submitted Medical Answers
            </h2>
          </div>
          <span className="text-xs font-bold text-ink-muted">
            {consultation.answers?.length || 0} Questions
          </span>
        </div>

        {consultation.answers && consultation.answers.length > 0 ? (
          <div className="divide-y divide-slate-100 text-xs">
            {consultation.answers.map((ans, idx) => (
              <div key={ans.questionId || idx} className="py-3.5 space-y-1 first:pt-0 last:pb-0">
                <p className="font-bold text-ink-primary">
                  <span className="text-accent-brand mr-1">Q{idx + 1}.</span>
                  {ans.questionText}
                </p>
                <div className="p-2.5 rounded-xl bg-slate-50 text-ink-secondary border border-slate-100">
                  {ans.answer}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-ink-muted">No questionnaire responses recorded.</p>
        )}
      </div>

      {/* Declared Medical History */}
      {consultation.medicalHistory && (
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-xs font-extrabold text-ink-primary uppercase tracking-wider">
            <ShieldCheck className="size-4 text-emerald-600" />
            <span>Declared Medical History at Submission</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="font-bold text-ink-primary block mb-1">Known Conditions</span>
              <p className="text-ink-secondary">
                {consultation.medicalHistory.conditions?.length > 0
                  ? consultation.medicalHistory.conditions.join(", ")
                  : "None declared"}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="font-bold text-ink-primary block mb-1">Drug Allergies</span>
              <p className="text-ink-secondary">
                {consultation.medicalHistory.allergies?.length > 0
                  ? consultation.medicalHistory.allergies.join(", ")
                  : "None declared"}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="font-bold text-ink-primary block mb-1">Current Medications</span>
              <p className="text-ink-secondary">
                {consultation.medicalHistory.currentMedications?.length > 0
                  ? consultation.medicalHistory.currentMedications.join(", ")
                  : "None declared"}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
