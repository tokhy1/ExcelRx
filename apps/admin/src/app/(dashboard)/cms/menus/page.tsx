"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";

interface Menu { id: string; identifier: string; name: string; items: Array<{ id: string; label: string; url: string; parentId: string | null; orderIndex: number }>; }

export default function CmsMenusPage() {
  const [menus, setMenus] = useState<Menu[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ identifier: "", name: "" });
  const [selectedMenu, setSelectedMenu] = useState<string | null>(null);
  const [itemForm, setItemForm] = useState({ label: "", url: "", orderIndex: 0 });

  const fetch = () => {
    apiFetch<Menu[]>("/admin/cms/menus").then(setMenus).catch(console.error).finally(() => setLoading(false));
  };
  useEffect(() => { fetch(); }, []);

  async function createMenu() {
    await apiFetch("/admin/cms/menus", { method: "POST", body: JSON.stringify(form) });
    setShowForm(false);
    setForm({ identifier: "", name: "" });
    fetch();
  }

  async function deleteMenu(id: string) {
    if (!confirm("Delete menu?")) return;
    await apiFetch(`/admin/cms/menus/${id}`, { method: "DELETE" });
    fetch();
  }

  async function addItem(menuId: string) {
    await apiFetch(`/admin/cms/menus/${menuId}/items`, { method: "POST", body: JSON.stringify(itemForm) });
    setItemForm({ label: "", url: "", orderIndex: 0 });
    fetch();
  }

  async function deleteItem(id: string) {
    await apiFetch(`/admin/cms/menus/items/${id}`, { method: "DELETE" });
    fetch();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Menus</h2>
        <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">{showForm ? "Cancel" : "New Menu"}</button>
      </div>
      {showForm && (
        <div className="bg-white rounded-xl shadow-card p-5 mb-6 space-y-3">
          <input placeholder="Identifier (e.g. main_nav)" value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
          <input placeholder="Name (e.g. Main Navigation)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
          <button onClick={createMenu} className="px-4 py-2 bg-primary text-white text-sm rounded-lg">Create</button>
        </div>
      )}
      <div className="space-y-6">
        {loading ? <p className="text-text-muted">Loading...</p> :
         menus.map((menu) => (
          <div key={menu.id} className="bg-white rounded-xl shadow-card overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
              <div><h3 className="font-semibold">{menu.name}</h3><p className="text-xs text-text-muted font-mono">{menu.identifier}</p></div>
              <button onClick={() => deleteMenu(menu.id)} className="text-error text-xs hover:underline">Delete Menu</button>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-text-muted text-xs uppercase">
                <tr><th className="text-left px-5 py-2">Label</th><th className="text-left px-5 py-2">URL</th><th className="text-center px-5 py-2">Order</th><th className="text-right px-5 py-2">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {menu.items?.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-2 font-medium">{item.label}</td>
                    <td className="px-5 py-2 text-text-muted text-xs">{item.url}</td>
                    <td className="px-5 py-2 text-center">{item.orderIndex}</td>
                    <td className="px-5 py-2 text-right"><button onClick={() => deleteItem(item.id)} className="text-error text-xs hover:underline">Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-5 py-3 border-t border-gray-100">
              <button onClick={() => setSelectedMenu(selectedMenu === menu.id ? null : menu.id)} className="text-xs text-primary hover:underline font-medium">
                {selectedMenu === menu.id ? "Cancel" : "+ Add Item"}
              </button>
              {selectedMenu === menu.id && (
                <div className="mt-3 flex gap-2">
                  <input placeholder="Label" value={itemForm.label} onChange={(e) => setItemForm({ ...itemForm, label: e.target.value })} className="flex-1 px-2 py-1.5 border rounded text-xs" />
                  <input placeholder="URL" value={itemForm.url} onChange={(e) => setItemForm({ ...itemForm, url: e.target.value })} className="flex-1 px-2 py-1.5 border rounded text-xs" />
                  <input type="number" placeholder="Order" value={itemForm.orderIndex} onChange={(e) => setItemForm({ ...itemForm, orderIndex: parseInt(e.target.value) || 0 })} className="w-16 px-2 py-1.5 border rounded text-xs" />
                  <button onClick={() => addItem(menu.id)} className="px-3 py-1.5 bg-primary text-white text-xs rounded">Add</button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
