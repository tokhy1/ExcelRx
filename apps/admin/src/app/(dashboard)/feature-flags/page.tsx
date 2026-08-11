"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";

interface Flag { id: string; key: string; enabled: boolean; description: string | null; }

export default function FeatureFlagsPage() {
  const [flags, setFlags] = useState<Flag[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = () => {
    apiFetch<Flag[]>("/admin/feature-flags")
      .then(setFlags)
      .catch(console.error).finally(() => setLoading(false));
  };
  useEffect(() => { fetch(); }, []);

  async function toggle(id: string, enabled: boolean) {
    await apiFetch(`/admin/feature-flags/${id}`, { method: "PATCH", body: JSON.stringify({ enabled }) });
    fetch();
  }

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Feature Flags</h2>
      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-text-muted text-xs uppercase">
            <tr>
              <th className="text-left px-5 py-3">Key</th>
              <th className="text-left px-5 py-3">Description</th>
              <th className="text-center px-5 py-3">Status</th>
              <th className="text-right px-5 py-3">Toggle</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={4} className="px-5 py-8 text-center">Loading...</td></tr> :
             flags.map((f) => (
              <tr key={f.id}>
                <td className="px-5 py-3 font-mono text-xs font-medium">{f.key}</td>
                <td className="px-5 py-3 text-text-secondary text-sm">{f.description || "—"}</td>
                <td className="px-5 py-3 text-center"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${f.enabled ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}>{f.enabled ? "ON" : "OFF"}</span></td>
                <td className="px-5 py-3 text-right">
                  <button
                    onClick={() => toggle(f.id, !f.enabled)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${f.enabled ? "bg-primary" : "bg-gray-300"}`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${f.enabled ? "translate-x-6" : "translate-x-1"}`} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
