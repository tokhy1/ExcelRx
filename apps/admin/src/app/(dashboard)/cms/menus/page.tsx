"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";

interface MenuItem { id: string; label: string; url: string; parentId: string | null; orderIndex: number; }
interface Menu { id: string; identifier: string; name: string; items: MenuItem[]; }

interface ItemFormState { id: string; label: string; url: string; parentId: string | null; orderIndex: number; }

const emptyItemForm = (): ItemFormState => ({ id: "", label: "", url: "", parentId: null, orderIndex: 0 });

export default function CmsMenusPage() {
  const [menus, setMenus] = useState<Menu[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ identifier: "", name: "" });
  const [selectedMenu, setSelectedMenu] = useState<string | null>(null);
  const [itemForm, setItemForm] = useState<ItemFormState>(emptyItemForm());
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadData = () => {
    setLoading(true);
    apiFetch<Menu[]>("/admin/cms/menus").then(setMenus).catch((err) => setError(err.message || "Failed to load menus")).finally(() => setLoading(false));
  };
  useEffect(() => { loadData(); }, []);

  function handleNameChange(name: string) {
    const identifier = name.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_|_$/g, "");
    setForm({ ...form, name, identifier });
  }

  async function createMenu() {
    setError("");
    if (!form.name.trim() || !form.identifier.trim()) { setError("Name and identifier are required"); return; }
    try {
      await apiFetch("/admin/cms/menus", { method: "POST", body: JSON.stringify(form) });
      setShowForm(false);
      setForm({ identifier: "", name: "" });
      setMessage("Menu created successfully");
      loadData();
    } catch (err: unknown) { setError((err as Error).message || "Failed to create menu"); }
  }

  async function deleteMenu(id: string) {
    if (!confirm("Are you sure you want to delete this menu? This action cannot be undone.")) return;
    try {
      await apiFetch(`/admin/cms/menus/${id}`, { method: "DELETE" });
      setMessage("Menu deleted");
      loadData();
    } catch (err: unknown) { setError((err as Error).message || "Failed to delete menu"); }
  }

  async function saveItem(menuId: string) {
    setError("");
    if (!itemForm.label.trim() || !itemForm.url.trim()) { setError("Label and URL are required"); return; }
    try {
      if (itemForm.id) {
        await apiFetch(`/admin/cms/menus/items/${itemForm.id}`, { method: "PATCH", body: JSON.stringify(itemForm) });
      } else {
        await apiFetch(`/admin/cms/menus/${menuId}/items`, { method: "POST", body: JSON.stringify(itemForm) });
      }
      setItemForm(emptyItemForm());
      setMessage("Item saved successfully");
      loadData();
    } catch (err: unknown) { setError((err as Error).message || "Failed to save item"); }
  }

  async function deleteItem(id: string) {
    if (!confirm("Delete this menu item?")) return;
    try {
      await apiFetch(`/admin/cms/menus/items/${id}`, { method: "DELETE" });
      setMessage("Item deleted");
      loadData();
    } catch (err: unknown) { setError((err as Error).message || "Failed to delete item"); }
  }

  function openAddItem(menuId: string, items: MenuItem[]) {
    setSelectedMenu(menuId);
    setItemForm({ ...emptyItemForm(), orderIndex: items.length });
  }

  function openEditItem(menuId: string, item: MenuItem) {
    setSelectedMenu(menuId);
    setItemForm({ id: item.id, label: item.label, url: item.url, parentId: item.parentId, orderIndex: item.orderIndex });
  }

  function closeItemForm() {
    setSelectedMenu(null);
    setItemForm(emptyItemForm());
  }

  const currentMenu = menus.find((m) => m.id === selectedMenu);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Menus</h2>
        <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">{showForm ? "Cancel" : "New Menu"}</button>
      </div>
      {error && <div className="px-4 py-3 rounded-lg text-sm mb-4 bg-red-50 text-error border border-red-200 flex justify-between">{error} <button onClick={() => setError("")} className="hover:underline text-xs">✕</button></div>}
      {message && <div className="px-4 py-3 rounded-lg text-sm mb-4 bg-green-50 text-success border border-green-200 flex justify-between">{message} <button onClick={() => setMessage("")} className="hover:underline text-xs">✕</button></div>}
      
      {showForm && (
        <div className="bg-white rounded-xl shadow-card p-5 mb-6 space-y-3">
          <input placeholder="Name (e.g. Main Navigation)" value={form.name} onChange={(e) => handleNameChange(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" />
          <input placeholder="Identifier (e.g. main_nav)" value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm font-mono" />
          <button onClick={createMenu} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light transition-colors">Create Menu</button>
        </div>
      )}
      <div className="space-y-6">
        {loading ? <p className="text-text-muted">Loading...</p> :
         menus.length === 0 ? <p className="text-text-muted text-center py-8">No menus found</p> :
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
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="px-5 py-2 font-medium">
                      {item.parentId && <span className="text-text-muted text-xs mr-1">↳ </span>}
                      {item.label}
                    </td>
                    <td className="px-5 py-2 text-text-muted text-xs font-mono">{item.url}</td>
                    <td className="px-5 py-2 text-center">{item.orderIndex}</td>
                    <td className="px-5 py-2 text-right space-x-2">
                      <button onClick={() => openEditItem(menu.id, item)} className="text-primary text-xs hover:underline">Edit</button>
                      <button onClick={() => deleteItem(item.id)} className="text-error text-xs hover:underline">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-5 py-3 border-t border-gray-100">
              <button onClick={() => selectedMenu === menu.id ? closeItemForm() : openAddItem(menu.id, menu.items || [])} className="text-xs text-primary hover:underline font-medium">
                {selectedMenu === menu.id ? "Cancel" : "+ Add Item"}
              </button>
              {selectedMenu === menu.id && (
                <div className="mt-3 flex flex-wrap gap-2 items-center">
                  <input placeholder="Label" value={itemForm.label} onChange={(e) => setItemForm({ ...itemForm, label: e.target.value })} className="flex-1 min-w-[120px] px-2 py-1.5 border rounded text-xs" />
                  <input placeholder="/url-path" value={itemForm.url} onChange={(e) => setItemForm({ ...itemForm, url: e.target.value })} className="flex-1 min-w-[120px] px-2 py-1.5 border rounded text-xs font-mono" />
                  <select value={itemForm.parentId || ""} onChange={(e) => setItemForm({ ...itemForm, parentId: e.target.value || null })} className="flex-1 min-w-[120px] px-2 py-1.5 border rounded text-xs">
                    <option value="">No Parent (Top Level)</option>
                    {menu.items
                      .filter((item) => !item.parentId)
                      .filter((item) => item.id !== itemForm.id)
                      .map((item) => (
                        <option key={item.id} value={item.id}>{item.label}</option>
                      ))}
                  </select>
                  <input type="number" placeholder="Order" value={itemForm.orderIndex} onChange={(e) => setItemForm({ ...itemForm, orderIndex: parseInt(e.target.value) || 0 })} className="w-16 px-2 py-1.5 border rounded text-xs" />
                  <button onClick={() => saveItem(menu.id)} className="px-4 py-1.5 bg-primary text-white text-xs rounded hover:bg-primary-light transition-colors">{itemForm.id ? "Save" : "Add"}</button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
