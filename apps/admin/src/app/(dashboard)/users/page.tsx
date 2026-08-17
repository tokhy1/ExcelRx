"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { useAuth } from "@/lib/auth-store";
import { Pagination } from "@/components/pagination";
import { useDebounce } from "@/hooks/use-debounce";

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
      .catch((err: unknown) => setCreateMessage((err as Error).message || "Failed to load users"))
      .finally(() => setLoading(false));
  }, [debouncedSearch, statusFilter, page]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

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

  const statusColor = (s: string) => s === "active" ? "bg-green-100 text-green-800" : s === "suspended" ? "bg-red-100 text-red-800" : s === "locked" ? "bg-yellow-100 text-yellow-800" : "bg-gray-100 text-gray-800";

  function getPasswordStrength(password: string) {
    let score = 0;
    if (password.length >= 8) score++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[^a-zA-Z0-9]/.test(password)) score++;
    return score;
  }

  const passwordStrength = getPasswordStrength(createForm.password);
  const strengthLabels = ["", "Weak", "Fair", "Good", "Strong"];
  const strengthColors = ["", "bg-red-500", "bg-yellow-500", "bg-yellow-400", "bg-green-500"];
  const strengthTextColors = ["", "text-red-600", "text-yellow-600", "text-yellow-700", "text-green-600"];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-text-primary">Users</h2>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light"
        >
          {showCreate ? "Cancel" : "New User"}
        </button>
      </div>

      {showCreate && (
        <div className="bg-white rounded-xl shadow-card p-5 mb-6">
          <h3 className="font-semibold mb-4">Create New User</h3>
          {createMessage && (
            <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${createMessage.includes("Failed") || createMessage.includes("required") ? "bg-red-50 text-error" : "bg-green-50 text-success"}`}>
              {createMessage}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              placeholder="Email *"
              value={createForm.email}
              onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
              className="px-3 py-2 border rounded-lg text-sm"
            />
            <div>
              <input
                type="password"
                placeholder="Password * (min 8 chars)"
                value={createForm.password}
                onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                className="px-3 py-2 border rounded-lg text-sm"
              />
              {createForm.password && (
                <div className="mt-2">
                  <div className="flex gap-1 mb-1">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= passwordStrength ? strengthColors[passwordStrength] : "bg-gray-200"}`} />
                    ))}
                  </div>
                  <p className={`text-xs font-medium ${strengthTextColors[passwordStrength]}`}>
                    Password strength: {strengthLabels[passwordStrength]}
                  </p>
                  <ul className="text-xs text-text-muted mt-1 space-y-0.5">
                    <li className={createForm.password.length >= 8 ? "text-green-600" : ""}>{createForm.password.length >= 8 ? "✓" : "○"} At least 8 characters</li>
                    <li className={/[a-z]/.test(createForm.password) && /[A-Z]/.test(createForm.password) ? "text-green-600" : ""}>{/[a-z]/.test(createForm.password) && /[A-Z]/.test(createForm.password) ? "✓" : "○"} Uppercase and lowercase</li>
                    <li className={/\d/.test(createForm.password) ? "text-green-600" : ""}>{/\d/.test(createForm.password) ? "✓" : "○"} Numbers</li>
                    <li className={/[^a-zA-Z0-9]/.test(createForm.password) ? "text-green-600" : ""}>{/[^a-zA-Z0-9]/.test(createForm.password) ? "✓" : "○"} Special characters</li>
                  </ul>
                </div>
              )}
            </div>
            <input
              placeholder="First Name"
              value={createForm.firstName}
              onChange={(e) => setCreateForm({ ...createForm, firstName: e.target.value })}
              className="px-3 py-2 border rounded-lg text-sm"
            />
            <input
              placeholder="Last Name"
              value={createForm.lastName}
              onChange={(e) => setCreateForm({ ...createForm, lastName: e.target.value })}
              className="px-3 py-2 border rounded-lg text-sm"
            />
            <div className="md:col-span-2">
              <label className="text-xs text-text-muted uppercase font-semibold">Roles</label>
              <div className="flex flex-wrap gap-3 mt-2">
                {availableRoles.map((r) => (
                  <label key={r} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={createForm.roles.includes(r)}
                      onChange={() => {
                        const newRoles = createForm.roles.includes(r)
                          ? createForm.roles.filter((x) => x !== r)
                          : [...createForm.roles, r];
                        setCreateForm({ ...createForm, roles: newRoles });
                      }}
                      className="rounded"
                    />
                    {r}
                  </label>
                ))}
              </div>
            </div>
          </div>
          <button onClick={createUser} className="mt-4 px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">
            Create User
          </button>
        </div>
      )}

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
              <tr><td colSpan={8} className="px-5 py-8 text-center text-text-muted">No users found. Create one to get started.</td></tr>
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
        <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
      </div>
    </div>
  );
}
