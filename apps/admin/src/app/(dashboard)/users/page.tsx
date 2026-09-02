"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-store";
import { AuthGuard } from "@/components/auth-guard";
import { Pagination } from "@/components/pagination";
import { useDebounce } from "@/hooks/use-debounce";
import { formatDate } from "@/lib/format";
import {
  Users,
  Search,
  Plus,
  Filter,
  CheckCircle2,
  AlertCircle,
  Shield,
  KeyRound,
  MailCheck,
  Lock,
} from "lucide-react";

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
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(0);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    email: "",
    password: "",
    firstName: "",
    lastName: "",
    roles: ["User"] as string[],
  });
  const [createMessage, setCreateMessage] = useState("");
  const limit = 20;
  const isSuperAdmin = currentUser?.roles?.includes("SuperAdmin") ?? false;
  const availableRoles = isSuperAdmin
    ? ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support", "User"]
    : ["Admin", "Doctor", "Pharmacist", "Support", "User"];

  const debouncedSearch = useDebounce(search, 500);

  const fetchUsers = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (statusFilter) params.set("status", statusFilter);
    params.set("limit", limit.toString());
    params.set("offset", (page * limit).toString());

    apiFetch<{ items: UserItem[]; total: number }>(`/admin/users?${params}`)
      .then((data) => {
        setUsers(data.items);
        setTotal(data.total);
      })
      .catch((err: unknown) =>
        setCreateMessage((err as Error).message || "Failed to load users")
      )
      .finally(() => setLoading(false));
  }, [debouncedSearch, statusFilter, page]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  async function createUser() {
    setCreateMessage("");
    if (!createForm.email || !createForm.password) {
      setCreateMessage("Email and password are required");
      return;
    }
    if (createForm.password.length < 8) {
      setCreateMessage("Password must be at least 8 characters");
      return;
    }
    try {
      await apiFetch("/admin/users", {
        method: "POST",
        body: JSON.stringify(createForm),
      });
      setShowCreate(false);
      setCreateForm({ email: "", password: "", firstName: "", lastName: "", roles: ["User"] });
      fetchUsers();
    } catch (err: unknown) {
      setCreateMessage((err as Error).message || "Failed to create user");
    }
  }

  const getStatusBadge = (s: string) => {
    switch (s) {
      case "active":
        return "bg-emerald-50 text-emerald-700 border-emerald-200/60";
      case "suspended":
        return "bg-rose-50 text-rose-700 border-rose-200/60";
      case "locked":
        return "bg-amber-50 text-amber-700 border-amber-200/60";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "SuperAdmin":
        return "bg-primary-brand text-surface-brand";
      case "Admin":
        return "bg-cyan-100 text-cyan-800";
      case "Doctor":
        return "bg-indigo-100 text-indigo-800";
      case "Pharmacist":
        return "bg-emerald-100 text-emerald-800";
      case "Support":
        return "bg-amber-100 text-amber-800";
      default:
        return "bg-slate-100 text-slate-700";
    }
  };

  return (
    <AuthGuard requiredRoles={["SuperAdmin", "Admin"]}>
      <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">User Directory</h2>
          <p className="text-xs text-ink-muted mt-0.5">Manage patient accounts, staff credentials, and RBAC permissions</p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all shadow-xs"
        >
          <Plus className="size-4" /> Add User / Staff
        </button>
      </div>

      {/* Alert message */}
      {createMessage && (
        <div className="flex items-center gap-2.5 p-4 rounded-2xl text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200">
          <AlertCircle className="size-4 text-rose-600 shrink-0" />
          <span>{createMessage}</span>
        </div>
      )}

      {/* Main Card Container */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs space-y-6">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
            <input
              type="search"
              placeholder="Search by name or email address..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary placeholder:text-ink-muted focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all"
            />
          </div>

          <div className="relative w-full sm:w-56">
            <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
              className="w-full pl-10 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all appearance-none cursor-pointer"
            >
              <option value="">All Account Statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="locked">Locked</option>
            </select>
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-ink-muted uppercase tracking-wider">
                <th className="py-3.5 px-3">User</th>
                <th className="py-3.5 px-3">Roles & Access</th>
                <th className="py-3.5 px-3">Security Status</th>
                <th className="py-3.5 px-3">Account Status</th>
                <th className="py-3.5 px-3 text-right">Registered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center">
                    <div className="size-8 rounded-full border-2 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center text-xs text-ink-muted">
                    No user accounts match your search filters.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const fullName = `${u.firstName || ""} ${u.lastName || ""}`.trim() || "User";
                  return (
                    <tr key={u.id} className="group hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-3">
                        <Link
                          href={`/users/${u.id}`}
                          className="font-bold text-xs text-ink-primary hover:text-accent-brand transition-colors flex items-center gap-2"
                        >
                          <div className="flex size-7 items-center justify-center rounded-xl bg-slate-100 text-ink-primary font-bold text-[11px]">
                            {u.firstName?.[0] || "U"}
                          </div>
                          <span>{fullName}</span>
                        </Link>
                        <div className="text-[11px] text-ink-muted pl-9">{u.email}</div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex flex-wrap gap-1">
                          {u.roles?.map((r) => (
                            <span
                              key={r}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${getRoleBadge(
                                r
                              )}`}
                            >
                              <Shield className="size-2.5" />
                              {r}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-2 text-[11px]">
                          {u.emailVerified ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                              <MailCheck className="size-3.5" /> Verified
                            </span>
                          ) : (
                            <span className="text-amber-600 font-medium">Unverified</span>
                          )}
                          {u.mfaEnabled && (
                            <span className="inline-flex items-center gap-1 text-accent-brand font-semibold">
                              <KeyRound className="size-3.5" /> MFA
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border capitalize ${getStatusBadge(
                            u.status
                          )}`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right text-xs font-medium text-ink-muted">
                        {formatDate(u.createdAt)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {total > limit && (
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-ink-muted font-medium">
              Showing {users.length} of {total} user accounts
            </span>
            <Pagination page={page} limit={limit} total={total} onPageChange={(p) => setPage(p)} />
          </div>
        )}
      </div>

      {/* Create User Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-ink-primary/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-extrabold text-ink-primary">Add New Account</h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="text-ink-muted hover:text-ink-primary p-1 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                    First Name
                  </label>
                  <input
                    type="text"
                    value={createForm.firstName}
                    onChange={(e) => setCreateForm({ ...createForm, firstName: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={createForm.lastName}
                    onChange={(e) => setCreateForm({ ...createForm, lastName: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                  Temporary Password (min 8 chars) *
                </label>
                <input
                  type="password"
                  value={createForm.password}
                  onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-2">
                  Assigned Roles
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {availableRoles.map((r) => (
                    <label
                      key={r}
                      className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-ink-primary cursor-pointer hover:bg-slate-100"
                    >
                      <input
                        type="checkbox"
                        checked={createForm.roles.includes(r)}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...createForm.roles, r]
                            : createForm.roles.filter((x) => x !== r);
                          setCreateForm({ ...createForm, roles: next });
                        }}
                        className="rounded border-slate-300 text-accent-brand focus:ring-accent-brand"
                      />
                      <span>{r}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-ink-secondary text-xs font-bold hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={createUser}
                className="px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary"
              >
                Create Account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </AuthGuard>
  );
}
