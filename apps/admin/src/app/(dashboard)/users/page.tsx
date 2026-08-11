"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";

interface UserItem {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  emailVerified: boolean;
  mfaEnabled: boolean;
  status: string;
  createdAt: string;
  roles: string[];
}

export default function UsersPage() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(0);
  const limit = 20;

  const fetchUsers = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (statusFilter) params.set("status", statusFilter);
    params.set("limit", limit.toString());
    params.set("offset", (page * limit).toString());

    apiFetch<{ items: UserItem[]; total: number }>(`/admin/users?${params}`)
      .then((data) => {
        setUsers(data.items);
        setTotal(data.total);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchUsers(); }, [page, statusFilter]);

  const statusColor = (s: string) => s === "active" ? "bg-green-100 text-green-800" : s === "suspended" ? "bg-red-100 text-red-800" : s === "locked" ? "bg-yellow-100 text-yellow-800" : "bg-gray-100 text-gray-800";

  return (
    <div>
      <h2 className="text-2xl font-bold text-text-primary mb-6">Users</h2>

      <div className="bg-white rounded-xl shadow-card p-4 mb-6">
        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            placeholder="Search name or email..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            onKeyDown={(e) => e.key === "Enter" && fetchUsers()}
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm w-64 focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="locked">Locked</option>
          </select>
          <button onClick={fetchUsers} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">Search</button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-text-muted text-xs uppercase">
            <tr>
              <th className="text-left px-5 py-3">User</th>
              <th className="text-left px-5 py-3">Email</th>
              <th className="text-left px-5 py-3">Roles</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-left px-5 py-3">Verified</th>
              <th className="text-left px-5 py-3">MFA</th>
              <th className="text-left px-5 py-3">Joined</th>
              <th className="text-right px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? (
              <tr><td colSpan={8} className="px-5 py-8 text-center text-text-muted">Loading...</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={8} className="px-5 py-8 text-center text-text-muted">No users found</td></tr>
            ) : users.map((u) => (
              <tr key={u.id} className="hover:bg-gray-50">
                <td className="px-5 py-3 font-medium">{u.firstName} {u.lastName}</td>
                <td className="px-5 py-3 text-text-secondary">{u.email}</td>
                <td className="px-5 py-3">
                  <div className="flex flex-wrap gap-1">
                    {u.roles.map((r) => (
                      <span key={r} className="px-1.5 py-0.5 text-xs rounded-full bg-primary/10 text-primary font-medium">{r}</span>
                    ))}
                  </div>
                </td>
                <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(u.status)}`}>{u.status}</span></td>
                <td className="px-5 py-3">{u.emailVerified ? <span className="text-success">✓</span> : <span className="text-text-muted">—</span>}</td>
                <td className="px-5 py-3">{u.mfaEnabled ? <span className="text-success">✓</span> : <span className="text-text-muted">—</span>}</td>
                <td className="px-5 py-3 text-text-muted text-xs">{new Date(u.createdAt).toLocaleDateString("en-GB")}</td>
                <td className="px-5 py-3 text-right">
                  <Link href={`/users/${u.id}`} className="text-primary text-xs hover:underline font-medium">View</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {total > limit && (
          <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between text-sm">
            <span className="text-text-muted">Showing {page * limit + 1}-{Math.min((page + 1) * limit, total)} of {total}</span>
            <div className="flex gap-2">
              <button disabled={page === 0} onClick={() => setPage(page - 1)} className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs disabled:opacity-50">Previous</button>
              <button disabled={(page + 1) * limit >= total} onClick={() => setPage(page + 1)} className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs disabled:opacity-50">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
