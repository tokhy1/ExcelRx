"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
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
  ExternalLink,
  ChevronRight,
  HelpCircle,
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

export default function ConsultationDetailPage() {
  return (
    <AuthGuard>
      <ConsultationDetailContent />
    </AuthGuard>
  );
}

function ConsultationDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [consultation, setConsultation] = useState<ConsultationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (params.id) {
      loadConsultation(params.id);
    }
  }, [params.id]);

  const loadConsultation = async (id: string) => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<ConsultationDetail>(`/consultations/${id}`);
      setConsultation(data);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to load consultation details");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-brand pt-40 pb-20 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="size-12 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
          <p className="text-sm font-bold text-ink-muted">Retrieving medical consultation record...</p>
        </div>
      </div>
    );
  }

  if (error || !consultation) {
    return (
      <div className="min-h-screen bg-surface-brand pt-36 pb-20 sm:pt-44 sm:pb-28">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-10 sm:p-14 text-center space-y-4 shadow-sm">
            <div className="size-14 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto text-rose-600">
              <AlertCircle className="size-7" />
            </div>
            <h2 className="text-xl font-extrabold text-ink-primary">Consultation Not Found</h2>
            <p className="text-sm text-ink-secondary max-w-md mx-auto">
              {error || "The medical consultation record you are looking for could not be found."}
            </p>
            <div className="pt-2">
              <Link
                href="/consultations"
                className="inline-flex items-center gap-2 rounded-full bg-primary-brand px-6 py-2.5 text-xs font-bold text-surface-brand hover:bg-accent-brand hover:text-ink-primary transition-all"
              >
                <ArrowLeft className="size-4" />
                <span>Back to Consultations</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const statusConfig = getConsultationDisplayStatus({
    status: consultation.status,
    order: consultation.order,
  });

  return (
    <div className="min-h-screen bg-surface-brand pt-36 pb-20 sm:pt-44 sm:pb-28">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Top Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/consultations"
          className="inline-flex items-center gap-2 text-xs font-bold text-ink-muted hover:text-accent-brand transition-colors"
        >
          <ArrowLeft className="size-4" />
          <span>Back to My Consultations</span>
        </Link>
        <span className="text-xs font-mono text-ink-muted bg-slate-100 px-3 py-1 rounded-full">
          ID: {consultation.id}
        </span>
      </div>

      {/* Main Header Card */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-bold uppercase tracking-wider text-accent-brand">
                Clinical Consultation
              </span>
              <span className="text-slate-300">•</span>
              <span className="text-xs text-ink-muted flex items-center gap-1">
                <Calendar className="size-3.5" />
                Submitted {new Date(consultation.createdAt).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary">
              {consultation.treatmentName}
            </h1>
            {consultation.selectedVariant && (
              <p className="text-sm font-semibold text-accent-brand">
                Selected Treatment: {consultation.selectedVariant.name} (
                {formatCurrency(consultation.selectedVariant.price, "GBP")})
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold ${statusConfig.color}`}
            >
              {statusConfig.label}
            </span>

            {consultation.status === "approved" && !consultation.order && (
              <Link
                href={`/checkout?consultationId=${consultation.id}`}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-all shadow-sm"
              >
                <span>Proceed to Checkout</span>
                <ChevronRight className="size-4" />
              </Link>
            )}
          </div>
        </div>

        {/* Doctor Review & Prescriber Section */}
        {consultation.doctor || consultation.clinicalNotes || consultation.rejectionReason ? (
          <div className="rounded-2xl bg-slate-50/80 border border-slate-200/80 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-ink-primary uppercase tracking-wider">
                <Stethoscope className="size-4 text-accent-brand" />
                <span>Doctor Assessment & Prescribing Notes</span>
              </div>
              {consultation.reviewedAt && (
                <span className="text-xs text-ink-muted">
                  Reviewed on {new Date(consultation.reviewedAt).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              )}
            </div>

            {consultation.doctor && (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-white border border-slate-100 text-xs">
                <div className="size-8 rounded-full bg-accent-brand/10 text-accent-brand flex items-center justify-center font-bold">
                  Dr
                </div>
                <div>
                  <p className="font-bold text-ink-primary">{consultation.doctor.name}</p>
                  <p className="text-ink-muted text-[11px]">
                    Registered UK Prescriber • GMC #{consultation.doctor.gmcNumber}
                  </p>
                </div>
              </div>
            )}

            {consultation.clinicalNotes && (
              <div className="p-4 rounded-xl bg-white border border-slate-100 text-xs text-ink-secondary space-y-1">
                <span className="font-bold text-ink-primary block">Clinical Instructions / Advice:</span>
                <p className="italic">&ldquo;{consultation.clinicalNotes}&rdquo;</p>
              </div>
            )}

            {consultation.rejectionReason && (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1">
                <span className="font-bold block">Medical Unsuitability Notice:</span>
                <p>{consultation.rejectionReason}</p>
              </div>
            )}
          </div>
        ) : null}

        {/* Linked Prescription & Order Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Prescription Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold text-ink-primary uppercase tracking-wider">
              <Pill className="size-4 text-primary-brand" />
              <span>Digital Prescription</span>
            </div>
            {consultation.prescription ? (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span className="text-ink-muted">Prescription Status</span>
                  <span className="font-bold text-emerald-700 capitalize">
                    {consultation.prescription.status}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span className="text-ink-muted">Issued Date</span>
                  <span className="font-semibold text-ink-primary">
                    {new Date(consultation.prescription.issuedAt).toLocaleDateString("en-GB")}
                  </span>
                </div>
                {consultation.prescription.pdfUrl && (
                  <div className="pt-2">
                    <a
                      href={consultation.prescription.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-accent-brand hover:underline"
                    >
                      <FileText className="size-3.5" /> View Digital Prescription PDF
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-ink-muted">
                {consultation.status === "approved"
                  ? "Prescription issued and filed with dispensary."
                  : "Prescription will be generated upon doctor clinical approval."}
              </p>
            )}
          </div>

          {/* Linked Pharmacy Order Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold text-ink-primary uppercase tracking-wider">
              <ShoppingBag className="size-4 text-accent-brand" />
              <span>Pharmacy Order & Dispatch</span>
            </div>
            {consultation.order ? (
              <div className="space-y-3 text-xs">
                <div className="flex justify-between items-center py-1 border-b border-slate-50">
                  <span className="text-ink-muted">Order Number</span>
                  <span className="font-bold text-ink-primary font-mono">
                    {consultation.order.orderNumber}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-slate-50">
                  <span className="text-ink-muted">Total Charged</span>
                  <span className="font-extrabold text-ink-primary">
                    £{Number(consultation.order.total).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-1">
                  <span className="font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-ink-primary uppercase text-[10px]">
                    {consultation.order.status}
                  </span>
                  <Link
                    href={`/account/orders/${consultation.order.id}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-accent-brand hover:underline"
                  >
                    <span>View Order Details</span>
                    <ChevronRight className="size-3.5" />
                  </Link>
                </div>
              </div>
            ) : consultation.status === "approved" ? (
              <div className="space-y-2">
                <p className="text-xs text-ink-secondary">
                  Your consultation has been approved! Proceed to checkout to choose your London delivery slot and complete order.
                </p>
                <Link
                  href={`/checkout?consultationId=${consultation.id}`}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all w-full justify-center"
                >
                  <ShoppingBag className="size-3.5" />
                  <span>Order Medication Now</span>
                </Link>
              </div>
            ) : (
              <p className="text-xs text-ink-muted">
                No pharmacy order placed yet. Orders can be completed once doctor review is approved.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Patient Questionnaire Answers Section */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-xl bg-primary-brand/10 text-primary-brand flex items-center justify-center">
              <FileText className="size-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-ink-primary">
                Patient Medical Questionnaire
              </h2>
              <p className="text-xs text-ink-muted">
                Your submitted clinical answers for doctor assessment
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-ink-muted">
            {consultation.answers?.length || 0} Questions
          </span>
        </div>

        {consultation.answers && consultation.answers.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {consultation.answers.map((ans, idx) => (
              <div key={ans.questionId || idx} className="py-4 space-y-1.5 first:pt-0 last:pb-0">
                <p className="text-xs font-bold text-ink-primary">
                  <span className="text-accent-brand mr-1.5">Q{idx + 1}.</span>
                  {ans.questionText}
                </p>
                <div className="p-3 rounded-xl bg-slate-50 text-xs font-medium text-ink-secondary whitespace-pre-wrap border border-slate-100">
                  {ans.answer}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-ink-muted py-4">No questionnaire responses recorded.</p>
        )}
      </div>

      {/* Medical History Section */}
      {consultation.medicalHistory && (
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-xs font-extrabold text-ink-primary uppercase tracking-wider">
            <ShieldCheck className="size-4 text-emerald-600" />
            <span>Declared Medical History at Submission</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
              <span className="font-bold text-ink-primary block">Known Conditions</span>
              <p className="text-ink-secondary">
                {consultation.medicalHistory.conditions?.length > 0
                  ? consultation.medicalHistory.conditions.join(", ")
                  : "None declared"}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
              <span className="font-bold text-ink-primary block">Drug Allergies</span>
              <p className="text-ink-secondary">
                {consultation.medicalHistory.allergies?.length > 0
                  ? consultation.medicalHistory.allergies.join(", ")
                  : "None declared"}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
              <span className="font-bold text-ink-primary block">Current Medications</span>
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
  </div>
  );
}
