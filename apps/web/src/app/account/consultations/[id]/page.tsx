"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { getConsultationDisplayStatus } from "@/lib/consultation-status";

interface QuestionAnswer {
  questionId: string;
  questionText: string;
  answer: string;
}

interface Consultation {
  id: string;
  treatmentId: string;
  treatmentName?: string;
  status: string;
  clinicalNotes: string | null;
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  answers?: QuestionAnswer[];
  order?: {
    id: string;
    orderNumber: string;
    status: string;
    total: string;
    createdAt: string;
  } | null;
}

export default function ConsultationDetailPage() {
  const params = useParams();
  const consultationId = (params as any).id as string;

  return <ConsultationDetailContent consultationId={consultationId} />;
}

function ConsultationDetailContent({ consultationId }: { consultationId: string }) {
  const [consultation, setConsultation] = useState<Consultation | null>(null);
  const [order, setOrder] = useState<Consultation["order"]>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadConsultation();
  }, [consultationId]);

  const loadConsultation = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<Consultation>(`/consultations/${consultationId}`);
      setConsultation(data);
      try {
        const o = await apiFetch<Consultation["order"]>(`/orders/by-consultation/${consultationId}`);
        setOrder(o);
      } catch {
        setOrder(null);
      }
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to load consultation");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
          <p className="text-text-secondary">Loading consultation...</p>
        </div>
      </div>
    );
  }

  if (error || !consultation) {
    return (
      <div className="py-6 lg:py-8">
        <div className="bg-white rounded-2xl shadow-card p-12 text-center">
          <h2 className="font-display text-lg font-bold text-text-primary mb-2">Consultation not found</h2>
          <p className="text-text-secondary mb-6">{error || "This consultation does not exist."}</p>
          <Link href="/account/consultations" className="btn-primary inline-flex">Back to Consultations</Link>
        </div>
      </div>
    );
  }

  const config = getConsultationDisplayStatus({ status: consultation.status, order });

  return (
    <div className="py-6 lg:py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/account/consultations" className="text-sm text-primary hover:underline mb-2 block">← Back to Consultations</Link>
          <h1 className="font-display text-2xl font-bold text-text-primary">
            {consultation.treatmentName || "Consultation"}
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Started on {new Date(consultation.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
          </p>
        </div>
        <span className={`inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium ${config.color}`}>
          {config.label}
        </span>
      </div>

      {consultation.status === "info_required" && (
        <div className="bg-secondary/5 border border-secondary/20 rounded-xl p-4">
          <p className="text-sm text-text-secondary">
            A doctor has requested more information. Please review your answers below and update them if needed.
          </p>
        </div>
      )}

      {consultation.rejectionReason && (
        <div className="bg-error/5 border border-error/20 rounded-xl p-4">
          <h3 className="font-semibold text-error mb-2">Rejection Reason</h3>
          <p className="text-sm text-text-secondary">{consultation.rejectionReason}</p>
        </div>
      )}

      {consultation.clinicalNotes && (
        <div className="bg-white rounded-2xl shadow-card p-5">
          <h2 className="font-semibold text-text-primary mb-3">Doctor's Notes</h2>
          <p className="text-text-secondary">{consultation.clinicalNotes}</p>
        </div>
      )}

      {consultation.answers && consultation.answers.length > 0 && (
        <div className="bg-white rounded-2xl shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="font-semibold text-text-primary">Your Answers</h2>
          </div>
          <div className="divide-y divide-gray-50">
            {consultation.answers.map((answer, index) => (
              <div key={answer.questionId} className="px-5 py-4">
                <p className="font-medium text-text-primary mb-1">{index + 1}. {answer.questionText}</p>
                <p className="text-text-secondary whitespace-pre-wrap">{answer.answer}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-3">
        <Link href="/account/consultations" className="btn-secondary flex-1 justify-center">
          Back to Consultations
        </Link>
        {consultation.status === "approved" && order && order.id && !["payment_failed", "refunded"].includes(order.status) ? (
          <Link
            href={`/account/orders/${order.id}`}
            className="btn-primary flex-1 justify-center"
          >
            View Order {order.orderNumber} →
          </Link>
        ) : consultation.status === "approved" ? (
          <Link
            href={`/checkout?consultationId=${consultation.id}`}
            className="btn-primary flex-1 justify-center"
          >
            Proceed to Payment →
          </Link>
        ) : null}
      </div>
    </div>
  );
}
