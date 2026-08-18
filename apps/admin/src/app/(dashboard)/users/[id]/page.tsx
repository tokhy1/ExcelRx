"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { formatDate, formatDateTime } from "@/lib/format";
import { useAuth } from "@/lib/auth-store";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { formatCurrency } from "@excelrx/utils/client";

const ALL_ROLES = ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support", "User"];

interface OrderItem {
  id: string; orderNumber: string; total: string; currency: string; status: string; createdAt: string;
}

export default function UserDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user: currentUser } = useAuth();
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({ text: "", type: "success" });
  const [editing, setEditing] = useState(false);
  const [newStatus, setNewStatus] = useState("");
  const [newRoles, setNewRoles] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [confirmRoleChange, setConfirmRoleChange] = useState(false);
  const [confirmMfaDisable, setConfirmMfaDisable] = useState(false);
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const isSuperAdmin = currentUser?.roles?.includes("SuperAdmin") ?? false;

  const fetchUser = () => {
    apiFetch(`/admin/users/${params.id}`)
      .then((data: any) => {
        setUserData(data);
        setNotes(data.metadata?.internalNotes || "");
      })
      .catch((err: unknown) => setMessage({ text: (err as Error).message || "Failed to load user", type: "error" }))
      .finally(() => setLoading(false));
  };

  const fetchOrders = () => {
    setOrdersLoading(true);
    apiFetch<{ items: OrderItem[] }>(`/admin/orders?userId=${params.id}&limit=10`)
      .then((d) => setOrders(d.items || []))
      .catch(() => setOrders([]))
      .finally(() => setOrdersLoading(false));
  };

  useEffect(() => { fetchUser(); fetchOrders(); }, [params.id]);

  useEffect(() => {
    if (userData) {
      setNewStatus(userData.status);
      setNewRoles(userData.roles || []);
    }
  }, [userData]);

  useEffect(() => {
    const hasUnsavedChanges = editing && (
      newStatus !== userData?.status ||
      JSON.stringify(newRoles) !== JSON.stringify(userData?.roles || []) ||
      notes !== (userData?.metadata?.internalNotes || "")
    );

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = "";
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [editing, newStatus, newRoles, notes, userData]);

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
      const currentMetadata = userData.metadata || {};
      const updatedMetadata = { ...currentMetadata, internalNotes: notes };
      const updated = await apiFetch(`/admin/users/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus, roles: newRoles, metadata: updatedMetadata }),
      });
      setUserData(updated);
      setEditing(false);
      setMessage({ text: "User updated successfully", type: "success" });
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to update user", type: "error" });
    }
  }

  async function resetPassword() {
    try {
      await apiFetch(`/admin/users/${params.id}/reset-password`, { method: "POST" });
      setMessage({ text: "Password reset email sent", type: "success" });
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to reset password", type: "error" });
    }
  }

  async function disableMfa() {
    setConfirmMfaDisable(false);
    try {
      const updated = await apiFetch(`/admin/users/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({ mfaEnabled: false }),
      });
      setUserData(updated);
      setMessage({ text: "MFA disabled for this user", type: "success" });
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to disable MFA", type: "error" });
    }
  }

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>;
  if (!userData) return <div className="text-center py-12 text-text-muted">User not found</div>;

  return (
    <div>
      <ConfirmDialog
        open={confirmRoleChange}
        title="Confirm Role Change"
        message="Are you sure you want to change this user's roles? This may grant or revoke significant access privileges."
        variant="warning"
        confirmLabel="Confirm Change"
        onConfirm={executeSave}
        onCancel={() => { setConfirmRoleChange(false); setEditing(false); setNewRoles(userData.roles || []); }}
      />
      <ConfirmDialog
        open={confirmMfaDisable}
        title="Disable MFA"
        message="Are you sure you want to disable Multi-Factor Authentication for this user? This will reduce their account security."
        variant="warning"
        confirmLabel="Disable MFA"
        onConfirm={disableMfa}
        onCancel={() => setConfirmMfaDisable(false)}
      />
      <button onClick={() => router.back()} className="text-sm text-primary hover:underline mb-4 inline-block">&larr; Back to Users</button>
      <h2 className="text-2xl font-bold text-text-primary mb-1">{userData.firstName} {userData.lastName}</h2>
      <p className="text-sm text-text-muted mb-6">{userData.email}</p>

      {message.text && (
        <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.type === "error" ? "bg-red-50 text-error" : "bg-green-50 text-success"}`}>{message.text}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold">Profile</h3>
            <div className="flex gap-2">
              {editing && (
                <button onClick={handleCancel} className="px-3 py-1.5 text-sm border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors">Cancel</button>
              )}
              <button onClick={handleSaveClick} className="px-3 py-1.5 text-sm border border-primary text-primary rounded-lg hover:bg-primary/5 transition-colors">
                {editing ? "Save" : "Edit"}
              </button>
            </div>
          </div>
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-3 gap-2">
              <span className="text-text-muted">Status</span>
              {editing ? (
                <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} className="col-span-2 px-2 py-1 border border-gray-200 rounded text-sm">
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                  <option value="locked">Locked</option>
                </select>
              ) : (
                <span className={`px-2 py-0.5 rounded-full text-xs w-fit font-medium ${
                  userData.status === "active" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                }`}>{userData.status}</span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <span className="text-text-muted">Roles</span>
              {editing ? (
                <div className="col-span-2 space-y-1">
                  {!canEditRoles() && (
                    <p className="text-xs text-warning mb-2">Only SuperAdmin can modify roles for SuperAdmin users</p>
                  )}
                  {availableRoles.map((r) => (
                    <label key={r} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={newRoles.includes(r)}
                        onChange={() => setNewRoles((prev) => prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r])}
                        className="rounded"
                        disabled={!canEditRoles() && r === "SuperAdmin"}
                      />
                      <span className="text-sm">{r}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <div className="col-span-2 flex flex-wrap gap-1">
                  {userData.roles?.map((r: string) => (
                    <span key={r} className="px-1.5 py-0.5 text-xs rounded-full bg-primary/10 text-primary font-medium">{r}</span>
                  ))}
                </div>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2"><span className="text-text-muted">Phone</span><span>{userData.phone || "—"}</span></div>
            <div className="grid grid-cols-3 gap-2"><span className="text-text-muted">DOB</span><span>{userData.dateOfBirth ? new Date(userData.dateOfBirth).toLocaleDateString("en-GB") : "—"}</span></div>
            <div className="grid grid-cols-3 gap-2"><span className="text-text-muted">Email Verified</span><span>{userData.emailVerified ? <span className="text-success">Yes</span> : <span className="text-warning">No</span>}</span></div>
            <div className="grid grid-cols-3 gap-2">
              <span className="text-text-muted">MFA</span>
              <span className="flex items-center gap-2">
                {userData.mfaEnabled ? <span className="text-success">Enabled</span> : "Disabled"}
                {userData.mfaEnabled && (
                  <button onClick={() => setConfirmMfaDisable(true)} className="text-error text-xs hover:underline">Disable</button>
                )}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2"><span className="text-text-muted">Joined</span><span>{userData.createdAt ? new Date(userData.createdAt).toLocaleDateString("en-GB") : "—"}</span></div>
          </div>
          <div className="mt-4 pt-4 border-t border-gray-100">
            <button onClick={resetPassword} className="px-3 py-1.5 text-sm border border-warning text-warning rounded-lg hover:bg-warning/5 transition-colors">Reset Password</button>
          </div>
        </div>

        {userData.addresses?.length > 0 && (
          <div className="bg-white rounded-xl shadow-card p-5">
            <h3 className="text-base font-semibold mb-3">Addresses</h3>
            <div className="space-y-3">
              {userData.addresses.map((addr: any) => (
                <div key={addr.id} className="text-sm border border-gray-100 rounded-lg p-3">
                  <span className="text-xs text-text-muted uppercase">{addr.type}</span>
                  {addr.isDefault && <span className="ml-2 text-xs text-primary">(default)</span>}
                  <p className="mt-1 font-medium">{addr.addressLine1}</p>
                  {addr.addressLine2 && <p>{addr.addressLine2}</p>}
                  <p>{addr.city}, {addr.county} {addr.postcode}</p>
                  <p>{addr.country}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl shadow-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-semibold">Internal Notes</h3>
          </div>
          {editing ? (
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add internal notes about this user..."
              rows={4}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
            />
          ) : (
            <p className="text-sm text-text-secondary whitespace-pre-wrap">{notes || <span className="text-text-muted italic">No internal notes</span>}</p>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-card p-5 lg:col-span-2">
          <h3 className="text-base font-semibold mb-3">Order History</h3>
          {ordersLoading ? (
            <p className="text-sm text-text-muted">Loading...</p>
          ) : orders.length > 0 ? (
            <div className="overflow-x-auto text-sm">
              <table className="w-full">
                <thead className="text-text-muted text-xs uppercase bg-gray-50">
                  <tr>
                    <th className="text-left py-2 px-3">Order #</th>
                    <th className="text-left py-2 px-3">Total</th>
                    <th className="text-left py-2 px-3">Status</th>
                    <th className="text-left py-2 px-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {orders.map((o) => (
                    <tr key={o.id} className="hover:bg-gray-50">
                      <td className="py-2 px-3"><a href={`/orders/${o.id}`} className="text-primary hover:underline font-mono text-xs">{o.orderNumber}</a></td>
                      <td className="py-2 px-3 font-medium">{formatCurrency(o.total, o.currency)}</td>
                      <td className="py-2 px-3"><span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">{o.status}</span></td>
                      <td className="py-2 px-3 text-text-muted text-xs">{new Date(o.createdAt).toLocaleDateString("en-GB")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-text-muted">No orders found</p>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-card p-5 lg:col-span-2">
          <h3 className="text-base font-semibold mb-3">Consultation History</h3>
          {userData.consultations?.length > 0 ? (
            <div className="overflow-x-auto text-sm">
              <table className="w-full">
                <thead className="text-text-muted text-xs uppercase bg-gray-50">
                  <tr>
                    <th className="text-left py-2 px-3">Date</th>
                    <th className="text-left py-2 px-3">Doctor</th>
                    <th className="text-left py-2 px-3">Status</th>
                    <th className="text-right py-2 px-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {userData.consultations.map((cons: any) => (
                    <tr key={cons.id} className="hover:bg-gray-50">
                      <td className="py-2 px-3 text-text-secondary">{new Date(cons.createdAt).toLocaleDateString("en-GB")}</td>
                      <td className="py-2 px-3">{cons.doctorId ? "Assigned" : "Unassigned"}</td>
                      <td className="py-2 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          cons.status === "completed" ? "bg-green-100 text-green-800" :
                          cons.status === "rejected" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"
                        }`}>{cons.status}</span>
                      </td>
                      <td className="py-2 px-3 text-right">
                        <a href={`/consultations/${cons.id}`} className="text-primary hover:underline text-xs">View</a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-text-muted">No consultations found</p>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-card p-5 lg:col-span-2">
          <h3 className="text-base font-semibold mb-3">Recent Audit Logs</h3>
          {userData.recentAuditLogs?.length > 0 ? (
            <div className="overflow-x-auto text-sm">
              <table className="w-full">
                <thead className="text-text-muted text-xs">
                  <tr>
                    <th className="text-left pb-2">Action</th>
                    <th className="text-left pb-2">Entity</th>
                    <th className="text-left pb-2">IP</th>
                    <th className="text-left pb-2">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {userData.recentAuditLogs.map((log: any) => (
                    <tr key={log.id}>
                      <td className="py-2 text-xs font-mono">{log.action}</td>
                      <td className="py-2 text-text-secondary">{log.entityType}</td>
                      <td className="py-2 text-text-muted text-xs">{log.ipAddress || "—"}</td>
                      <td className="py-2 text-text-muted text-xs">{new Date(log.createdAt).toLocaleString("en-GB")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-text-muted">No audit logs found</p>
          )}
        </div>
      </div>
    </div>
  );
}
