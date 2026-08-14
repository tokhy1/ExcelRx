"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-store";

const ALL_ROLES = ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support", "User"];

export default function UserDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user: currentUser } = useAuth();
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(false);
  const [newStatus, setNewStatus] = useState("");
  const [newRoles, setNewRoles] = useState<string[]>([]);
  const isSuperAdmin = currentUser?.roles?.includes("SuperAdmin") ?? false;

  const fetchUser = () => {
    apiFetch(`/admin/users/${params.id}`)
      .then(setUserData)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchUser(); }, [params.id]);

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

  async function saveUser() {
    setMessage("");
    try {
      const updated = await apiFetch(`/admin/users/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus, roles: newRoles }),
      });
      setUserData(updated);
      setEditing(false);
      setMessage("User updated successfully");
    } catch (err: any) {
      setMessage(err.message || "Failed to update user");
    }
  }

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>;
  if (!userData) return <div className="text-center py-12 text-text-muted">User not found</div>;

  return (
    <div>
      <button onClick={() => router.back()} className="text-sm text-primary hover:underline mb-4 inline-block">&larr; Back to Users</button>
      <h2 className="text-2xl font-bold text-text-primary mb-1">{userData.firstName} {userData.lastName}</h2>
      <p className="text-sm text-text-muted mb-6">{userData.email}</p>

      {message && (
        <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.includes("Failed") ? "bg-red-50 text-error" : "bg-green-50 text-success"}`}>{message}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold">Profile</h3>
            <button
              onClick={() => editing ? saveUser() : setEditing(true)}
              className="px-3 py-1.5 text-sm border border-primary text-primary rounded-lg hover:bg-primary/5 transition-colors"
            >
              {editing ? "Save" : "Edit"}
            </button>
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
                    <p className="text-xs text-warning mb-2">⚠ Only SuperAdmin can modify roles for SuperAdmin users</p>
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
            <div className="grid grid-cols-3 gap-2"><span className="text-text-muted">MFA</span><span>{userData.mfaEnabled ? <span className="text-success">Enabled</span> : "Disabled"}</span></div>
            <div className="grid grid-cols-3 gap-2"><span className="text-text-muted">Joined</span><span>{userData.createdAt ? new Date(userData.createdAt).toLocaleDateString("en-GB") : "—"}</span></div>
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
