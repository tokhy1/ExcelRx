"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";

interface Order {
  id: string; orderNumber: string; userEmail: string; status: string; total: string; createdAt: string;
}

export default function PharmacyPage() {
  const [items, setItems] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = () => {
    setLoading(true);
    apiFetch<{ items: Order[] }>("/admin/orders?status=processing&limit=50")
      .then((d) => setItems(d.items))
      .catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { fetch(); }, []);

  async function updateStatus(id: string, newStatus: string) {
    try {
      await apiFetch(`/orders/${id}/status`, { method: "PATCH", body: JSON.stringify({ status: newStatus }) });
      fetch();
    } catch (err: any) { alert(err.message); }
  }

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Pharmacy Dispensing Queue</h2>
      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-text-muted text-xs uppercase">
            <tr>
              <th className="text-left px-5 py-3">Order #</th>
              <th className="text-left px-5 py-3">Customer</th>
              <th className="text-left px-5 py-3">Total</th>
              <th className="text-left px-5 py-3">Date</th>
              <th className="text-right px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={5} className="px-5 py-8 text-center text-text-muted">Loading...</td></tr> :
             items.length === 0 ? <tr><td colSpan={5} className="px-5 py-8 text-center text-text-muted">No orders awaiting dispensing</td></tr> :
             items.map((o) => (
              <tr key={o.id}>
                <td className="px-5 py-3"><Link href={`/orders/${o.id}`} className="text-primary hover:underline font-mono text-xs">{o.orderNumber}</Link></td>
                <td className="px-5 py-3 text-text-secondary">{o.userEmail}</td>
                <td className="px-5 py-3 font-medium">£{parseFloat(o.total).toFixed(2)}</td>
                <td className="px-5 py-3 text-text-muted text-xs">{new Date(o.createdAt).toLocaleDateString("en-GB")}</td>
                <td className="px-5 py-3 text-right space-x-2">
                  <button onClick={() => updateStatus(o.id, "dispensed")} className="text-primary text-xs font-medium hover:underline">Mark Dispensed</button>
                  <button onClick={() => updateStatus(o.id, "shipped")} className="text-success text-xs hover:underline">Mark Shipped</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
