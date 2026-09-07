"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-store";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { formatCurrency } from "@excelrx/utils/client";
import { formatDate, formatDateTime } from "@/lib/format";
import { ImageUploader } from "@/components/media/image-uploader";
import {
  User,
  ArrowLeft,
  Shield,
  KeyRound,
  MailCheck,
  Phone,
  Calendar,
  MapPin,
  FileText,
  ShoppingBag,
  Stethoscope,
  Activity,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Lock,
  Award,
} from "lucide-react";

const ALL_ROLES = ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support", "User"];

interface OrderItem {
  id: string;
  orderNumber: string;
  total: string;
  currency: string;
  status: string;
  createdAt: string;
}

export default function UserDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user: currentUser } = useAuth();
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({
    text: "",
    type: "success",
  });
  const [editing, setEditing] = useState(false);
  const [newStatus, setNewStatus] = useState("");
  const [newRoles, setNewRoles] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [confirmRoleChange, setConfirmRoleChange] = useState(false);
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const isSuperAdmin = currentUser?.roles?.includes("SuperAdmin") ?? false;

  const fetchUser = () => {
    setLoading(true);
    apiFetch(`/admin/users/${params.id}`)
      .then((data: any) => {
        setUserData(data);
        setNotes(data.metadata?.internalNotes || "");
      })
      .catch((err: unknown) =>
        setMessage({ text: (err as Error).message || "Failed to load user", type: "error" })
      )
      .finally(() => setLoading(false));
  };

  const fetchOrders = () => {
    setOrdersLoading(true);
    apiFetch<{ items: OrderItem[] }>(`/admin/orders?userId=${params.id}&limit=10`)
      .then((d) => setOrders(d.items || []))
      .catch(() => setOrders([]))
      .finally(() => setOrdersLoading(false));
  };

  useEffect(() => {
    fetchUser();
    fetchOrders();
  }, [params.id]);

  useEffect(() => {
    if (userData) {
      setNewStatus(userData.status);
      setNewRoles(userData.roles || []);
    }
  }, [userData]);

  const canEditRoles = () => {
    if (isSuperAdmin) return true;
    if (userData?.roles?.includes("SuperAdmin")) return false;
    return true;
  };

  const availableRoles = isSuperAdmin ? ALL_ROLES : ALL_ROLES.filter((r) => r !== "SuperAdmin");

  function handleCancel() {
    setEditing(false);
    setNewStatus(userData.status);
    setNewRoles(userData.roles || []);
    setNotes(userData.metadata?.internalNotes || "");
  }

  function handleSaveClick() {
    if (!editing) {
      setEditing(true);
      return;
    }
    const rolesChanged =
      newRoles.length !== (userData.roles?.length || 0) ||
      newRoles.some((r) => !userData.roles?.includes(r));
    if (rolesChanged) {
      setConfirmRoleChange(true);
    } else {
      executeSave();
    }
  }

  async function executeSave() {
    setConfirmRoleChange(false);
    setMessage({ text: "", type: "success" });
    try {
      const updated = await apiFetch(`/admin/users/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus, roles: newRoles }),
      });
      setUserData(updated);
      setEditing(false);
      setMessage({ text: "User profile updated successfully", type: "success" });
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to update user", type: "error" });
    }
  }

  async function resetPassword() {
    try {
      await apiFetch(`/admin/users/${params.id}/reset-password`, { method: "POST" });
      setMessage({ text: "Password reset instructions dispatched via email", type: "success" });
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to reset password", type: "error" });
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-80">
        <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin" />
      </div>
    );
  }

  if (!userData) {
    return (
      <div className="text-center py-20 text-xs text-ink-muted">
        User account not found.
      </div>
    );
  }

  const fullName = `${userData.firstName || ""} ${userData.lastName || ""}`.trim() || "User Account";

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <ConfirmDialog
        open={confirmRoleChange}
        title="Confirm Role Change"
        message="Are you sure you want to change this user's roles? This will immediately alter their administrative and clinical permissions."
        variant="warning"
        confirmLabel="Confirm Role Changes"
        onConfirm={executeSave}
        onCancel={() => {
          setConfirmRoleChange(false);
          setEditing(false);
          setNewRoles(userData.roles || []);
        }}
      />

      {/* Back Button & Header */}
      <div>
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted hover:text-ink-primary mb-2 transition-colors"
        >
          <ArrowLeft className="size-3.5" /> Back to User Directory
        </button>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-primary-brand text-surface-brand font-extrabold text-base">
              {userData.firstName?.[0] || "U"}
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">{fullName}</h2>
              <p className="text-xs text-ink-muted">{userData.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {editing ? (
              <>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-ink-secondary text-xs font-bold hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveClick}
                  className="px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary"
                >
                  Save Profile
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary"
              >
                Edit Account
              </button>
            )}
          </div>
        </div>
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

      {/* 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile Card */}
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <User className="size-4 text-accent-brand" />
            <h3 className="text-sm font-extrabold text-ink-primary uppercase tracking-wider">
              Account Attributes
            </h3>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between py-1">
              <span className="font-bold text-ink-muted">Account Status</span>
              {editing ? (
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="p-1.5 rounded-xl border border-slate-200 text-xs font-bold text-ink-primary"
                >
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                  <option value="locked">Locked</option>
                </select>
              ) : (
                <span
                  className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                    userData.status === "active"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-rose-50 text-rose-700 border border-rose-200"
                  }`}
                >
                  {userData.status}
                </span>
              )}
            </div>

            <div className="py-1">
              <span className="font-bold text-ink-muted block mb-1">Roles & Permissions</span>
              {editing ? (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {availableRoles.map((r) => (
                    <label
                      key={r}
                      className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-ink-primary cursor-pointer hover:bg-slate-100"
                    >
                      <input
                        type="checkbox"
                        checked={newRoles.includes(r)}
                        onChange={() =>
                          setNewRoles((prev) =>
                            prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]
                          )
                        }
                        className="rounded border-slate-300 text-accent-brand focus:ring-accent-brand"
                        disabled={!canEditRoles() && r === "SuperAdmin"}
                      />
                      <span>{r}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {userData.roles?.map((r: string) => (
                    <span
                      key={r}
                      className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-accent-brand/10 text-accent-brand inline-flex items-center gap-1"
                    >
                      <Shield className="size-3" />
                      {r}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between py-1 border-t border-slate-50">
              <span className="font-bold text-ink-muted">Phone Number</span>
              <span className="font-semibold text-ink-primary">{userData.phone || "—"}</span>
            </div>

            <div className="flex items-center justify-between py-1 border-t border-slate-50">
              <span className="font-bold text-ink-muted">Date of Birth</span>
              <span className="font-semibold text-ink-primary">
                {userData.dateOfBirth ? formatDate(userData.dateOfBirth) : "—"}
              </span>
            </div>

            <div className="flex items-center justify-between py-1 border-t border-slate-50">
              <span className="font-bold text-ink-muted">Email Verified</span>
              <span
                className={`font-bold ${userData.emailVerified ? "text-emerald-600" : "text-amber-600"}`}
              >
                {userData.emailVerified ? "Verified" : "Pending"}
              </span>
            </div>

            <div className="flex items-center justify-between py-1 border-t border-slate-50">
              <span className="font-bold text-ink-muted">MFA Authentication</span>
              <span
                className={`font-bold ${userData.mfaEnabled ? "text-emerald-600" : "text-ink-muted"}`}
              >
                {userData.mfaEnabled ? "Active (TOTP)" : "Disabled"}
              </span>
            </div>

            <div className="flex items-center justify-between py-1 border-t border-slate-50">
              <span className="font-bold text-ink-muted">Registered On</span>
              <span className="font-semibold text-ink-primary">
                {userData.createdAt ? formatDate(userData.createdAt) : "—"}
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <button
              type="button"
              onClick={resetPassword}
              className="px-3.5 py-1.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold hover:bg-amber-100 transition-all"
            >
              Dispatch Password Reset Email
            </button>
          </div>
        </div>

        {/* Addresses & Notes Card */}
        <div className="space-y-6">
          {/* Clinical Staff Profile & Portrait (Doctor / Pharmacist) */}
          {(userData.roles?.some((r: string) => ["Doctor", "Pharmacist"].includes(r)) || userData.clinicalProfile) && (
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Stethoscope className="size-4 text-accent-brand" />
                  <h3 className="text-sm font-extrabold text-ink-primary uppercase tracking-wider">
                    Clinical Practitioner Profile
                  </h3>
                </div>
                {userData.clinicalProfile?.verificationStatus && (
                  <span
                    className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                      userData.clinicalProfile.verificationStatus === "verified"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-amber-50 text-amber-700 border border-amber-200"
                    }`}
                  >
                    {userData.clinicalProfile.verificationStatus}
                  </span>
                )}
              </div>

              {/* GMC / GPhC info */}
              <div className="space-y-2 text-xs">
                {userData.clinicalProfile?.gmcNumber && (
                  <div className="flex items-center justify-between py-1 bg-slate-50 px-3 py-2 rounded-xl">
                    <span className="font-bold text-ink-muted">GMC Prescriber No.</span>
                    <span className="font-mono font-bold text-ink-primary">
                      {userData.clinicalProfile.gmcNumber}
                    </span>
                  </div>
                )}
                {userData.clinicalProfile?.gphcNumber && (
                  <div className="flex items-center justify-between py-1 bg-slate-50 px-3 py-2 rounded-xl">
                    <span className="font-bold text-ink-muted">GPhC Dispenser No.</span>
                    <span className="font-mono font-bold text-ink-primary">
                      {userData.clinicalProfile.gphcNumber}
                    </span>
                  </div>
                )}
                {userData.clinicalProfile?.bio && (
                  <div className="py-1">
                    <span className="font-bold text-ink-muted block mb-1">Clinical Bio</span>
                    <p className="text-xs text-ink-secondary">{userData.clinicalProfile.bio}</p>
                  </div>
                )}
              </div>

              {/* Image Uploader */}
              <ImageUploader
                label="Clinical Portrait Photo"
                helperText="Square or 3:4 portrait photo for clinical directory, up to 5MB"
                aspectRatio="portrait"
                uploadEndpoint={`/admin/upload/team/${params.id}/photo`}
                currentImageUrl={userData.clinicalProfile?.portraitImageUrl}
                onUploadComplete={() => {
                  setMessage({ text: "Clinical portrait photo updated successfully", type: "success" });
                  fetchUser();
                }}
              />
            </div>
          )}
          {/* Internal Notes */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs space-y-3">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <FileText className="size-4 text-accent-brand" />
              <h3 className="text-sm font-extrabold text-ink-primary uppercase tracking-wider">
                Staff & Prescriber Internal Notes
              </h3>
            </div>
            {editing ? (
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Confidential clinical/support notes..."
                rows={4}
                className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
              />
            ) : (
              <p className="text-xs text-ink-secondary whitespace-pre-wrap">
                {notes || <span className="text-ink-muted italic">No internal staff notes recorded.</span>}
              </p>
            )}
          </div>

          {/* Saved Addresses */}
          {userData.addresses?.length > 0 && (
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs space-y-3">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                <MapPin className="size-4 text-accent-brand" />
                <h3 className="text-sm font-extrabold text-ink-primary uppercase tracking-wider">
                  Delivery Addresses ({userData.addresses.length})
                </h3>
              </div>
              <div className="space-y-2">
                {userData.addresses.map((addr: any) => (
                  <div
                    key={addr.id}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-0.5"
                  >
                    <div className="flex items-center justify-between font-bold text-ink-primary">
                      <span>{addr.addressLine1}</span>
                      {addr.isDefault && (
                        <span className="text-[10px] font-bold text-accent-brand bg-accent-brand/10 px-2 py-0.5 rounded-md">
                          Default
                        </span>
                      )}
                    </div>
                    {addr.addressLine2 && <p className="text-ink-secondary">{addr.addressLine2}</p>}
                    <p className="text-ink-muted">
                      {addr.city}, {addr.county} {addr.postcode}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Order History */}
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs lg:col-span-2 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <ShoppingBag className="size-4 text-accent-brand" />
            <h3 className="text-sm font-extrabold text-ink-primary uppercase tracking-wider">
              Recent Order History
            </h3>
          </div>

          {ordersLoading ? (
            <div className="py-8 text-center">
              <div className="size-6 rounded-full border-2 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
            </div>
          ) : orders.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-ink-muted font-bold uppercase">
                    <th className="py-2.5 px-3">Order Number</th>
                    <th className="py-2.5 px-3">Total</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3">
                        <Link
                          href={`/orders/${o.id}`}
                          className="font-bold text-accent-brand hover:underline"
                        >
                          {o.orderNumber}
                        </Link>
                      </td>
                      <td className="py-2.5 px-3 font-bold text-ink-primary">
                        {formatCurrency(o.total, o.currency)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 capitalize">
                          {o.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right text-ink-muted">
                        {formatDate(o.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-center text-xs text-ink-muted py-6">
              No orders logged for this patient.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
