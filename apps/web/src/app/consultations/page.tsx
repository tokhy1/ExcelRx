"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import { getConsultationDisplayStatus } from "@/lib/consultation-status";
import { formatCurrency } from "@excelrx/utils/client";
import {
  Stethoscope,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  ShoppingBag,
  ArrowRight,
  ShieldCheck,
  Search,
  Calendar,
  Pill,
  ChevronRight,
  ClipboardList,
  UserCheck,
  Sparkles,
} from "lucide-react";

interface Consultation {
  id: string;
  status: string;
  treatmentId: string;
  treatmentName?: string;
  treatmentSlug?: string;
  clinicalNotes: string | null;
  rejectionReason: string | null;
  startedAt: string;
  reviewedAt: string | null;
  createdAt: string;
  order?: {
    id: string;
    orderNumber: string;
    status: string;
    total: string;
    createdAt: string;
  } | null;
}

type FilterTab = "all" | "in_review" | "approved" | "info_required" | "ordered" | "rejected";

export default function ConsultationsPage() {
  return (
    <AuthGuard>
      <ConsultationsContent />
    </AuthGuard>
  );
}

function ConsultationsContent() {
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    loadConsultations();
  }, []);

  const loadConsultations = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<Consultation[]>("/consultations");
      const consultationList = data || [];

      const withOrders = await Promise.all(
        consultationList.map(async (cons) => {
          try {
            const order = await apiFetch<Consultation["order"]>(`/orders/by-consultation/${cons.id}`);
            return { ...cons, order };
          } catch {
            return { ...cons, order: null };
          }
        }),
      );

      setConsultations(withOrders);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to load consultations");
    } finally {
      setLoading(false);
    }
  };

  const filteredConsultations = useMemo(() => {
    return consultations.filter((cons) => {
      // Tab filter
      if (activeTab === "in_review") {
        if (!["pending", "under_review"].includes(cons.status)) return false;
      } else if (activeTab === "approved") {
        if (cons.status !== "approved" || cons.order) return false;
      } else if (activeTab === "info_required") {
        if (cons.status !== "info_required") return false;
      } else if (activeTab === "ordered") {
        if (!cons.order) return false;
      } else if (activeTab === "rejected") {
        if (cons.status !== "rejected") return false;
      }

      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const name = (cons.treatmentName || "Consultation").toLowerCase();
        const id = cons.id.toLowerCase();
        const orderNum = (cons.order?.orderNumber || "").toLowerCase();
        return name.includes(q) || id.includes(q) || orderNum.includes(q);
      }

      return true;
    });
  }, [consultations, activeTab, searchQuery]);

  const stats = useMemo(() => {
    const total = consultations.length;
    const inReview = consultations.filter((c) => ["pending", "under_review"].includes(c.status)).length;
    const readyToOrder = consultations.filter((c) => c.status === "approved" && !c.order).length;
    const ordered = consultations.filter((c) => !!c.order).length;
    return { total, inReview, readyToOrder, ordered };
  }, [consultations]);

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-brand pt-40 pb-20 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="size-12 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
          <p className="text-sm font-bold text-ink-muted">Loading your clinical consultations...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-brand pt-36 pb-20 sm:pt-44 sm:pb-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Hero Banner */}
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
                Patient Medical Portal
              </span>
              <span className="text-slate-300">•</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                <ShieldCheck className="size-3.5" /> GPhC Regulated (#9013248)
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary">
              My Consultations & Prescriptions
            </h1>
            <p className="text-sm text-ink-secondary max-w-2xl">
              Review your medical questionnaires, prescriber evaluations, clinical notes, and tracked medication deliveries.
            </p>
          </div>

          <Link
            href="/treatments"
            className="inline-flex items-center gap-2 rounded-full bg-primary-brand px-6 py-3 text-xs font-bold text-surface-brand shadow-sm hover:bg-accent-brand hover:text-ink-primary transition-all shrink-0 self-start md:self-auto"
          >
            <Stethoscope className="size-4" />
            <span>Start New Consultation</span>
          </Link>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 mt-6 border-t border-slate-100">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100/80">
            <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted block">
              Total Consultations
            </span>
            <span className="text-xl font-extrabold text-ink-primary mt-1 block">
              {stats.total}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100/80">
            <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted block">
              In Doctor Review
            </span>
            <span className="text-xl font-extrabold text-amber-600 mt-1 block">
              {stats.inReview}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100/80">
            <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted block">
              Approved & Ready
            </span>
            <span className="text-xl font-extrabold text-emerald-600 mt-1 block">
              {stats.readyToOrder}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100/80">
            <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted block">
              Orders Placed
            </span>
            <span className="text-xl font-extrabold text-primary-brand mt-1 block">
              {stats.ordered}
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 font-semibold flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 sm:pb-0 scrollbar-none">
          {[
            { key: "all", label: "All" },
            { key: "in_review", label: `In Review (${stats.inReview})` },
            { key: "approved", label: `Ready to Order (${stats.readyToOrder})` },
            { key: "ordered", label: `Orders (${stats.ordered})` },
            { key: "info_required", label: "Info Needed" },
            { key: "rejected", label: "Declined" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key as FilterTab)}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                activeTab === tab.key
                  ? "bg-primary-brand text-surface-brand shadow-xs"
                  : "bg-surface-light border border-slate-200 text-ink-secondary hover:border-accent-brand hover:text-ink-primary"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative min-w-[240px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted" />
          <input
            type="text"
            placeholder="Search treatment or ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-full bg-surface-light border border-slate-200 text-xs font-medium text-ink-primary placeholder:text-ink-muted focus:bg-white focus:border-accent-brand focus:outline-none"
          />
        </div>
      </div>

      {/* Consultations List */}
      {filteredConsultations.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-12 text-center space-y-4 shadow-sm">
          <div className="size-16 rounded-2xl bg-accent-brand/10 text-accent-brand flex items-center justify-center mx-auto">
            <ClipboardList className="size-8" />
          </div>
          <h2 className="text-xl font-extrabold text-ink-primary">
            {searchQuery ? "No matching consultations found" : "No consultations in this view"}
          </h2>
          <p className="text-sm text-ink-secondary max-w-md mx-auto">
            {searchQuery
              ? `We couldn't find any consultations matching "${searchQuery}". Try a different keyword.`
              : "Choose from our registered UK clinical treatments and complete an online medical questionnaire to get started."}
          </p>
          <div className="pt-2">
            <Link
              href="/treatments"
              className="inline-flex items-center gap-2 rounded-full bg-primary-brand px-7 py-3 text-xs font-bold text-surface-brand hover:bg-accent-brand hover:text-ink-primary transition-all"
            >
              <span>Explore Clinical Treatments</span>
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredConsultations.map((cons) => {
            const config = getConsultationDisplayStatus(cons);
            const hasOrder = cons.order && cons.order.id;

            return (
              <div
                key={cons.id}
                className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-7 shadow-sm hover:border-accent-brand hover:shadow-md transition-all space-y-5"
              >
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-xs font-bold uppercase tracking-wider text-accent-brand">
                        Medical Consultation
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="text-xs font-mono text-ink-muted">
                        Ref: #{cons.id.slice(0, 8)}
                      </span>
                    </div>
                    <h3 className="text-lg sm:text-xl font-extrabold text-ink-primary">
                      {cons.treatmentName || "Prescription Consultation"}
                    </h3>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold ${config.color}`}
                    >
                      {config.label}
                    </span>
                  </div>
                </div>

                {/* Body Meta & Clinical Review */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  {/* Left Column: Dates & Status info */}
                  <div className="space-y-2 text-ink-secondary">
                    <div className="flex items-center gap-2">
                      <Calendar className="size-3.5 text-ink-muted" />
                      <span>
                        Submitted on{" "}
                        <strong className="text-ink-primary font-bold">
                          {new Date(cons.createdAt).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </strong>
                      </span>
                    </div>

                    {cons.reviewedAt && (
                      <div className="flex items-center gap-2">
                        <UserCheck className="size-3.5 text-accent-brand" />
                        <span>
                          Reviewed by doctor on{" "}
                          <strong className="text-ink-primary font-bold">
                            {new Date(cons.reviewedAt).toLocaleDateString("en-GB", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </strong>
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Right Column: Doctor Notes or Action Alerts */}
                  <div>
                    {cons.clinicalNotes && (
                      <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-0.5">
                        <span className="font-bold text-ink-primary block text-[11px] uppercase tracking-wider">
                          Doctor's Clinical Note:
                        </span>
                        <p className="italic text-ink-secondary text-xs">
                          &ldquo;{cons.clinicalNotes}&rdquo;
                        </p>
                      </div>
                    )}

                    {cons.rejectionReason && (
                      <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 space-y-0.5 text-rose-800">
                        <span className="font-bold block text-[11px] uppercase tracking-wider">
                          Reason for Decline:
                        </span>
                        <p className="text-xs">{cons.rejectionReason}</p>
                      </div>
                    )}

                    {cons.status === "info_required" && (
                      <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 space-y-0.5 text-amber-900">
                        <span className="font-bold block text-[11px] uppercase tracking-wider">
                          Information Required:
                        </span>
                        <p className="text-xs">
                          The reviewing doctor needs further details before issuing a prescription.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Linked Order Card (if order placed) */}
                {hasOrder && (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <ShoppingBag className="size-4 text-primary-brand" />
                        <span className="font-extrabold text-ink-primary text-xs">
                          Pharmacy Order #{cons.order!.orderNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold uppercase text-ink-secondary">
                          {cons.order!.status}
                        </span>
                      </div>
                      <p className="text-xs text-ink-muted">
                        Placed on {new Date(cons.order!.createdAt).toLocaleDateString("en-GB")} • Total:{" "}
                        <strong className="text-ink-primary">
                          {formatCurrency(cons.order!.total, "GBP")}
                        </strong>
                      </p>
                    </div>

                    <Link
                      href={`/account/orders/${cons.order!.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-accent-brand hover:underline self-end sm:self-auto"
                    >
                      <span>View Order Details</span>
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </div>
                )}

                {/* Action Bar Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                  <Link
                    href={`/consultations/${cons.id}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-ink-primary transition-all"
                  >
                    <FileText className="size-3.5 text-ink-muted" />
                    <span>View Consultation Details</span>
                    <ChevronRight className="size-3.5" />
                  </Link>

                  <div className="flex items-center gap-2">
                    {cons.status === "approved" && !hasOrder && (
                      <Link
                        href={`/checkout?consultationId=${cons.id}`}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-all shadow-sm"
                      >
                        <Sparkles className="size-3.5" />
                        <span>Proceed to Payment</span>
                        <ArrowRight className="size-3.5" />
                      </Link>
                    )}

                    {hasOrder && (
                      <Link
                        href={`/account/orders/${cons.order!.id}`}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all"
                      >
                        <span>Track Delivery</span>
                        <ArrowRight className="size-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Back to Account Link */}
      <div className="text-center pt-4">
        <Link
          href="/account"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted hover:text-accent-brand transition-colors"
        >
          <span>← Back to My Account Overview</span>
        </Link>
      </div>
    </div>
  </div>
  );
}
