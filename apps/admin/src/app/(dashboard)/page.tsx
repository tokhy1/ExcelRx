"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ShoppingBag,
  TrendingUp,
  Clock,
  Users,
  Search,
  ChevronRight,
  Stethoscope,
  CheckSquare,
  Boxes,
  MessageSquare,
  AlertTriangle,
  FileText,
  ClipboardCheck,
  CheckCircle2,
  Shield,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";
import { useAuth } from "@/lib/auth-store";
import { RevenueChart } from "@/components/widgets/revenue-chart";

interface DashboardStats {
  ordersToday: number;
  revenueToday: number;
  revenueThisMonth: number;
  totalUsers: number;
  pendingConsultations: number;
  pendingOrders: number;
  dispensingOrders: number;
  dispensedToday: number;
  lowStockCount: number;
  openTickets: number;
  urgentTickets: number;
  recentOrders?: Array<{
    id: string;
    orderNumber: string;
    status: string;
    total: string;
    createdAt: string;
    userEmail?: string;
    userFirstName?: string;
    userLastName?: string;
  }>;
  recentConsultations?: Array<{
    id: string;
    patientId: string;
    treatmentId: string;
    status: string;
    startedAt: string;
    createdAt: string;
    patientEmail?: string;
    patientFirstName?: string;
    patientLastName?: string;
    treatmentName?: string;
  }>;
  recentPrescriptions?: Array<{
    id: string;
    consultationId: string;
    status: string;
    issuedAt: string;
    patientEmail?: string;
    patientFirstName?: string;
    patientLastName?: string;
    treatmentName?: string;
  }>;
  recentTickets?: Array<{
    id: string;
    subject: string;
    status: string;
    priority: string;
    createdAt: string;
    userEmail?: string;
    userFirstName?: string;
    userLastName?: string;
  }>;
  chartData?: Array<{
    day: string;
    date: string;
    revenue: number;
    orders: number;
  }>;
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  // Filter state for recent orders table
  const [orderFilterTab, setOrderFilterTab] = useState<"all" | "paid" | "processing" | "dispensed" | "shipped">("all");
  const [searchTerm, setSearchTerm] = useState("");

  const userRoles = user?.roles ?? [];
  const isSuperAdmin = userRoles.includes("SuperAdmin");
  const isAdmin = userRoles.includes("Admin") || isSuperAdmin;
  const isDoctor = userRoles.includes("Doctor");
  const isPharmacist = userRoles.includes("Pharmacist");
  const isSupport = userRoles.includes("Support");

  useEffect(() => {
    setLoading(true);
    apiFetch<DashboardStats>("/admin/stats/dashboard")
      .then((data) => {
        setStats(data);
      })
      .catch(() => {
        setStats(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case "paid":
        return "bg-emerald-50 text-emerald-700 border-emerald-200/80";
      case "processing":
        return "bg-amber-50 text-amber-700 border-amber-200/80";
      case "shipped":
      case "dispensed":
        return "bg-sky-50 text-sky-700 border-sky-200/80";
      case "delivered":
      case "completed":
        return "bg-teal-50 text-teal-700 border-teal-200/80";
      case "cancelled":
      case "payment_failed":
        return "bg-rose-50 text-rose-700 border-rose-200";
      default:
        return "bg-slate-50 text-slate-700 border-slate-200";
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority.toLowerCase()) {
      case "urgent":
        return "bg-rose-50 text-rose-700 border-rose-200";
      case "high":
        return "bg-amber-50 text-amber-700 border-amber-200";
      default:
        return "bg-slate-50 text-slate-600 border-slate-200";
    }
  };

  if (loading && !stats) {
    return (
      <div className="space-y-8 animate-pulse">
        <div className="h-14 bg-slate-200/60 rounded-2xl w-1/3" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-slate-200/60 rounded-3xl" />
          ))}
        </div>
        <div className="h-80 bg-slate-200/60 rounded-3xl" />
      </div>
    );
  }

  // 1. DOCTOR CLINICAL DASHBOARD VIEW
  if (isDoctor && !isAdmin) {
    const consultations = stats?.recentConsultations ?? [];

    return (
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200/80 pb-5">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
              Clinical Prescribing Console
            </h2>
            <p className="text-sm text-ink-muted mt-0.5">
              Review patient assessments, evaluate clinical safety, and issue authorized prescriptions.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
              <Shield className="w-3.5 h-3.5 text-emerald-600" />
              GMC Registered Prescriber
            </span>
            <Link
              href="/consultations"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary-brand px-4 py-2 text-xs font-semibold text-surface-brand shadow-sm hover:bg-primary-dark transition-colors"
            >
              <Stethoscope className="w-3.5 h-3.5" />
              Open Clinical Queue
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-3xl border border-slate-200/80 bg-surface-light p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-muted">Awaiting Doctor Review</span>
              <div className="size-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-ink-primary mt-3">
              {stats?.pendingConsultations ?? 0}
            </p>
            <p className="text-xs text-ink-muted mt-1">Pending clinical review</p>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-surface-light p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-muted">Prescriptions Dispensed Today</span>
              <div className="size-10 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-ink-primary mt-3">
              {stats?.dispensedToday ?? 0}
            </p>
            <p className="text-xs text-ink-muted mt-1">Medications fulfilled</p>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-surface-light p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-muted">Active Treatments</span>
              <div className="size-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <FileText className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <p className="text-xs font-semibold text-ink-muted">Condition Protocols</p>
              <Link href="/treatments" className="text-xs font-bold text-accent-brand hover:underline">
                View Catalog &rarr;
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-surface-light p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-muted">Medical Assessments</span>
              <div className="size-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <ClipboardCheck className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <p className="text-xs font-semibold text-ink-muted">Questionnaire Templates</p>
              <Link href="/questionnaires" className="text-xs font-bold text-accent-brand hover:underline">
                View Questionnaires &rarr;
              </Link>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-surface-light p-6 sm:p-8 shadow-2xs">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-bold text-ink-primary">
                Pending Patient Consultations
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Patients awaiting clinical evaluation and prescriber decision
              </p>
            </div>
            <Link
              href="/consultations"
              className="text-xs font-bold text-accent-brand hover:underline inline-flex items-center gap-1"
            >
              Full Review Queue <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 text-xs font-bold text-ink-muted uppercase tracking-wider">
                  <th className="pb-3 pr-4">Patient</th>
                  <th className="pb-3 px-4">Treatment / Condition</th>
                  <th className="pb-3 px-4">Status</th>
                  <th className="pb-3 px-4">Submitted</th>
                  <th className="pb-3 pl-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {consultations.length > 0 ? (
                  consultations.map((cons) => {
                    const patientName = cons.patientFirstName
                      ? `${cons.patientFirstName} ${cons.patientLastName || ""}`.trim()
                      : cons.patientEmail?.split("@")[0] || "Patient";

                    return (
                      <tr key={cons.id} className="group hover:bg-slate-50/80 transition-colors">
                        <td className="py-4 pr-4">
                          <p className="font-semibold text-ink-primary">{patientName}</p>
                          <p className="text-xs text-ink-muted">{cons.patientEmail}</p>
                        </td>
                        <td className="py-4 px-4 font-medium text-xs text-ink-primary">
                          {cons.treatmentName || "Clinical Consultation"}
                        </td>
                        <td className="py-4 px-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            Awaiting Review
                          </span>
                        </td>
                        <td className="py-4 px-4 text-xs text-ink-muted">
                          {formatDateTime(cons.createdAt)}
                        </td>
                        <td className="py-4 pl-4 text-right">
                          <Link
                            href={`/consultations`}
                            className="inline-flex items-center gap-1 rounded-lg bg-primary-brand px-3 py-1.5 text-xs font-semibold text-surface-brand shadow-xs hover:bg-primary-dark transition-colors"
                          >
                            <Stethoscope className="w-3 h-3" />
                            Review
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-ink-muted">
                      No pending consultations awaiting review.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // 2. PHARMACIST DISPENSARY DASHBOARD VIEW
  if (isPharmacist && !isAdmin) {
    const prescriptions = stats?.recentPrescriptions ?? [];

    return (
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200/80 pb-5">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
              Dispensary & Pharmacy Console
            </h2>
            <p className="text-sm text-ink-muted mt-0.5">
              Dispense approved prescriptions, control inventory levels, and manage pharmacy stock.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
              <Shield className="w-3.5 h-3.5 text-emerald-600" />
              GPhC Registered Pharmacy
            </span>
            <Link
              href="/pharmacy"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary-brand px-4 py-2 text-xs font-semibold text-surface-brand shadow-sm hover:bg-primary-dark transition-colors"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              Open Dispensing Queue
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-3xl border border-slate-200/80 bg-surface-light p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-muted">Ready to Dispense</span>
              <div className="size-10 rounded-2xl bg-cyan-50 text-cyan-600 flex items-center justify-center">
                <CheckSquare className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-ink-primary mt-3">
              {stats?.dispensingOrders ?? 0}
            </p>
            <p className="text-xs text-ink-muted mt-1">Prescriptions awaiting dispensing</p>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-surface-light p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-muted">Low Stock Alerts</span>
              <div className="size-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-ink-primary mt-3">
              {stats?.lowStockCount ?? 0}
            </p>
            <p className="text-xs text-ink-muted mt-1">SKU items below threshold</p>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-surface-light p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-muted">Dispensed Today</span>
              <div className="size-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-ink-primary mt-3">
              {stats?.dispensedToday ?? 0}
            </p>
            <p className="text-xs text-ink-muted mt-1">Medications fulfilled today</p>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-surface-light p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-muted">Inventory & Stock</span>
              <div className="size-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Boxes className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <p className="text-xs font-semibold text-ink-muted">Manage stock levels</p>
              <Link href="/inventory" className="text-xs font-bold text-accent-brand hover:underline">
                Inventory &rarr;
              </Link>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-surface-light p-6 sm:p-8 shadow-2xs">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-bold text-ink-primary">
                Prescriptions Ready for Dispensing
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Clinically approved prescriptions with confirmed customer payment
              </p>
            </div>
            <Link
              href="/pharmacy"
              className="text-xs font-bold text-accent-brand hover:underline inline-flex items-center gap-1"
            >
              Full Dispensing Queue <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 text-xs font-bold text-ink-muted uppercase tracking-wider">
                  <th className="pb-3 pr-4">Prescription Ref</th>
                  <th className="pb-3 px-4">Patient</th>
                  <th className="pb-3 px-4">Medication / Treatment</th>
                  <th className="pb-3 px-4">Approved At</th>
                  <th className="pb-3 pl-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {prescriptions.length > 0 ? (
                  prescriptions.map((p) => {
                    const patientName = p.patientFirstName
                      ? `${p.patientFirstName} ${p.patientLastName || ""}`.trim()
                      : p.patientEmail || "Patient";

                    return (
                      <tr key={p.id} className="group hover:bg-slate-50/80 transition-colors">
                        <td className="py-4 pr-4 font-mono font-bold text-xs text-ink-primary">
                          {p.id.slice(0, 8)}
                        </td>
                        <td className="py-4 px-4 font-semibold text-ink-primary">
                          {patientName}
                        </td>
                        <td className="py-4 px-4 font-medium text-xs text-ink-primary">
                          {p.treatmentName || "Prescription Item"}
                        </td>
                        <td className="py-4 px-4 text-xs text-ink-muted">
                          {formatDateTime(p.issuedAt)}
                        </td>
                        <td className="py-4 pl-4 text-right">
                          <Link
                            href="/pharmacy"
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors"
                          >
                            <CheckSquare className="w-3 h-3" />
                            Dispense
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-ink-muted">
                      No prescriptions currently awaiting dispensing.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // 3. SUPPORT HELPDESK DASHBOARD VIEW
  if (isSupport && !isAdmin) {
    const tickets = stats?.recentTickets ?? [];

    return (
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200/80 pb-5">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
              Patient Support & Inquiries Console
            </h2>
            <p className="text-sm text-ink-muted mt-0.5">
              Respond to patient questions, assist with prescription orders, and manage support tickets.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/support-tickets"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary-brand px-4 py-2 text-xs font-semibold text-surface-brand shadow-sm hover:bg-primary-dark transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Open Support Tickets
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-3xl border border-slate-200/80 bg-surface-light p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-muted">Open Support Tickets</span>
              <div className="size-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <MessageSquare className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-ink-primary mt-3">
              {stats?.openTickets ?? 0}
            </p>
            <p className="text-xs text-ink-muted mt-1">Pending agent reply</p>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-surface-light p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-muted">Urgent Priority Tickets</span>
              <div className="size-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-ink-primary mt-3">
              {stats?.urgentTickets ?? 0}
            </p>
            <p className="text-xs text-ink-muted mt-1">Requires immediate attention</p>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-surface-light p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-muted">Orders Today</span>
              <div className="size-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <ShoppingBag className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-ink-primary mt-3">
              {stats?.ordersToday ?? 0}
            </p>
            <p className="text-xs text-ink-muted mt-1">Total orders placed today</p>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-surface-light p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-muted">Clinical Inquiries</span>
              <div className="size-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-ink-primary mt-3">
              {stats?.pendingConsultations ?? 0}
            </p>
            <p className="text-xs text-ink-muted mt-1">Consultations undergoing review</p>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-surface-light p-6 sm:p-8 shadow-2xs">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-bold text-ink-primary">
                Open Patient Inquiries
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Tickets awaiting response from customer care team
              </p>
            </div>
            <Link
              href="/support-tickets"
              className="text-xs font-bold text-accent-brand hover:underline inline-flex items-center gap-1"
            >
              All Support Tickets <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 text-xs font-bold text-ink-muted uppercase tracking-wider">
                  <th className="pb-3 pr-4">Patient</th>
                  <th className="pb-3 px-4">Subject</th>
                  <th className="pb-3 px-4 text-center">Priority</th>
                  <th className="pb-3 px-4">Created At</th>
                  <th className="pb-3 pl-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tickets.length > 0 ? (
                  tickets.map((t) => (
                    <tr key={t.id} className="group hover:bg-slate-50/80 transition-colors">
                      <td className="py-4 pr-4">
                        <p className="font-semibold text-ink-primary">
                          {t.userFirstName ? `${t.userFirstName} ${t.userLastName || ""}`.trim() : t.userEmail?.split("@")[0]}
                        </p>
                        <p className="text-xs text-ink-muted">{t.userEmail}</p>
                      </td>
                      <td className="py-4 px-4 font-medium text-xs text-ink-primary max-w-xs truncate">
                        {t.subject}
                      </td>
                      <td className="py-4 px-4 text-center">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${getPriorityBadge(t.priority)}`}>
                          {t.priority}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-xs text-ink-muted">
                        {formatDateTime(t.createdAt)}
                      </td>
                      <td className="py-4 pl-4 text-right">
                        <Link
                          href="/support-tickets"
                          className="inline-flex items-center gap-1 rounded-lg bg-primary-brand px-3 py-1.5 text-xs font-semibold text-surface-brand shadow-xs hover:bg-primary-dark transition-colors"
                        >
                          <MessageSquare className="w-3 h-3" />
                          Respond
                        </Link>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-ink-muted">
                      No open support tickets.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // 4. SUPERADMIN & ADMIN EXECUTIVE DASHBOARD VIEW
  const orders = stats?.recentOrders ?? [];

  const filteredOrders = orders.filter((order) => {
    const matchesFilter =
      orderFilterTab === "all" || (order.status || "").toLowerCase() === orderFilterTab;
    const matchesSearch =
      (order.orderNumber || order.id || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (order.userEmail || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (order.userFirstName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (order.userLastName || "").toLowerCase().includes(searchTerm.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const kpiList = [
    {
      label: "Orders today",
      value: String(stats?.ordersToday ?? 0),
      subtext: `Pending payment: ${stats?.pendingOrders ?? 0}`,
      icon: ShoppingBag,
      accent: "bg-teal-50 text-teal-600 border-teal-100",
    },
    {
      label: "Revenue today",
      value: `£${(stats?.revenueToday ?? 0).toFixed(2)}`,
      subtext: `This month: £${(stats?.revenueThisMonth ?? 0).toFixed(2)}`,
      icon: TrendingUp,
      accent: "bg-emerald-50 text-emerald-600 border-emerald-100",
    },
    {
      label: "Pending consultations",
      value: String(stats?.pendingConsultations ?? 0),
      subtext: "Awaiting doctor review",
      icon: Clock,
      accent: "bg-amber-50 text-amber-600 border-amber-100",
    },
    {
      label: "Registered Users",
      value: String(stats?.totalUsers ?? 0),
      subtext: `Open tickets: ${stats?.openTickets ?? 0}`,
      icon: Users,
      accent: "bg-blue-50 text-blue-600 border-blue-100",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
            Control Panel Overview
          </h2>
          <p className="text-sm text-ink-muted mt-0.5">
            Live operational metrics, recent orders, and patient consultations.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            System Live
          </span>
          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary-brand px-4 py-2 text-xs font-semibold text-surface-brand shadow-sm hover:bg-primary-dark transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Manage All Orders
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiList.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-3xl border border-slate-200/80 bg-surface-light p-6 shadow-2xs transition-all hover:shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-muted">
                  {kpi.label}
                </span>
                <div
                  className={`flex size-10 items-center justify-center rounded-2xl border ${kpi.accent}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
              </div>

              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-ink-primary">
                  {kpi.value}
                </span>
              </div>

              <p className="text-xs text-ink-muted mt-1">{kpi.subtext}</p>
            </div>
          );
        })}
      </div>

      <RevenueChart data={stats?.chartData} />

      <div className="rounded-3xl border border-slate-200/80 bg-surface-light p-6 sm:p-8 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-lg font-bold text-ink-primary">
              Recent Pharmacy Orders
            </h3>
            <p className="text-xs text-ink-muted mt-1">
              Real-time patient orders processed by Excel Rx registered dispensary
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search orders, customers..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50/50 pl-8 pr-3 py-1.5 text-xs text-ink-primary placeholder:text-slate-400 focus:bg-surface-light focus:outline-accent-brand"
              />
            </div>

            <div className="flex items-center rounded-xl bg-slate-100 p-1">
              {(["all", "paid", "processing", "dispensed", "shipped"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setOrderFilterTab(tab)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition-all ${
                    orderFilterTab === tab
                      ? "bg-surface-light text-ink-primary shadow-xs"
                      : "text-ink-muted hover:text-ink-primary"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 text-xs font-bold text-ink-muted uppercase tracking-wider">
                <th className="pb-3 pr-4">Order Ref</th>
                <th className="pb-3 px-4">Customer</th>
                <th className="pb-3 px-4">Status</th>
                <th className="pb-3 px-4">Date</th>
                <th className="pb-3 pl-4 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.length > 0 ? (
                filteredOrders.map((order) => {
                  const customerName = order.userFirstName
                    ? `${order.userFirstName} ${order.userLastName || ""}`.trim()
                    : order.userEmail?.split("@")[0] || "Customer";

                  return (
                    <tr
                      key={order.id}
                      className="group hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-4 pr-4">
                        <Link
                          href={`/orders/${order.id}`}
                          className="font-mono font-bold text-xs text-ink-primary group-hover:text-accent-brand transition-colors hover:underline"
                        >
                          {order.orderNumber || order.id.slice(0, 8)}
                        </Link>
                      </td>

                      <td className="py-4 px-4">
                        <p className="font-semibold text-ink-primary">{customerName}</p>
                        <p className="text-xs text-ink-muted">{order.userEmail}</p>
                      </td>

                      <td className="py-4 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${getStatusBadge(
                            order.status
                          )}`}
                        >
                          {order.status}
                        </span>
                      </td>

                      <td className="py-4 px-4 text-xs text-ink-muted">
                        {formatDateTime(order.createdAt)}
                      </td>

                      <td className="py-4 pl-4 text-right">
                        <p className="font-extrabold text-ink-primary text-base">
                          £{parseFloat(order.total || "0").toFixed(2)}
                        </p>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-sm text-ink-muted">
                    No orders found matching &quot;{searchTerm}&quot;
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-100 text-xs text-ink-muted">
          <p>
            Showing <span className="font-semibold text-ink-primary">{filteredOrders.length}</span> of{" "}
            <span className="font-semibold text-ink-primary">{orders.length}</span> recent orders
          </p>
          <Link
            href="/orders"
            className="inline-flex items-center gap-1 font-semibold text-accent-brand hover:underline"
          >
            View complete order history
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
