"use client";

import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@excelrx/ui";
import { MapPin, Plus, Edit2, Trash2, CheckCircle2, AlertCircle, Home } from "lucide-react";

interface Address {
  id: string;
  type: "shipping" | "billing";
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  county: string | null;
  postcode: string;
  country: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function AddressesPage() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    type: "shipping",
    addressLine1: "",
    addressLine2: "",
    city: "",
    county: "",
    postcode: "",
    country: "GB",
    isDefault: false,
  });

  useEffect(() => {
    loadAddresses();
  }, []);

  const loadAddresses = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<Address[]>("/auth/me/addresses");
      setAddresses(data || []);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to load addresses");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const UK_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;
    if (!UK_POSTCODE.test(formData.postcode.trim())) {
      setError("Please enter a valid UK postcode (e.g. CF23 8RS).");
      return;
    }
    try {
      if (editingId) {
        await apiFetch(`/auth/me/addresses/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(formData),
        });
      } else {
        await apiFetch("/auth/me/addresses", {
          method: "POST",
          body: JSON.stringify(formData),
        });
      }
      setShowForm(false);
      setEditingId(null);
      setFormData({
        type: "shipping",
        addressLine1: "",
        addressLine2: "",
        city: "",
        county: "",
        postcode: "",
        country: "GB",
        isDefault: false,
      });
      loadAddresses();
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to save address");
    }
  };

  const handleEdit = (address: Address) => {
    setEditingId(address.id);
    setFormData({
      type: address.type,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2 || "",
      city: address.city,
      county: address.county || "",
      postcode: address.postcode,
      country: address.country,
      isDefault: address.isDefault,
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this address?")) return;
    try {
      await apiFetch(`/auth/me/addresses/${id}`, { method: "DELETE" });
      loadAddresses();
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to delete address");
    }
  };

  const handleSetDefault = async (id: string) => {
    try {
      await apiFetch(`/auth/me/addresses/${id}/default`, { method: "PATCH" });
      loadAddresses();
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to set default address");
    }
  };

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
          <p className="text-sm font-semibold text-ink-muted">Loading delivery addresses...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
              Delivery Locations
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary mt-1">
              Saved Addresses
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              Manage your residential delivery addresses for discreet courier dispatch.
            </p>
          </div>
          {!showForm && (
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => {
                setEditingId(null);
                setShowForm(true);
              }}
              className="self-start sm:self-auto"
            >
              <Plus className="size-4 mr-1.5" />
              <span>Add New Address</span>
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 font-semibold flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showForm ? (
        <form onSubmit={handleSubmit} className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm space-y-5">
          <h2 className="text-lg font-extrabold text-ink-primary pb-4 border-b border-slate-100">
            {editingId ? "Edit Address" : "Add New Address"}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
                Address Type
              </label>
              <select
                value={formData.type}
                onChange={(e) => setFormData((p) => ({ ...p, type: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
              >
                <option value="shipping">Delivery Address</option>
                <option value="billing">Billing Address</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
                Postcode <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.postcode}
                onChange={(e) => setFormData((p) => ({ ...p, postcode: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
                placeholder="CF23 8RS"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
              Address Line 1 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.addressLine1}
              onChange={(e) => setFormData((p) => ({ ...p, addressLine1: e.target.value }))}
              className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
              placeholder="House name / number and street"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
              Address Line 2 (Optional)
            </label>
            <input
              type="text"
              value={formData.addressLine2}
              onChange={(e) => setFormData((p) => ({ ...p, addressLine2: e.target.value }))}
              className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
              placeholder="Apartment, suite, unit, etc."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
                Town / City <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.city}
                onChange={(e) => setFormData((p) => ({ ...p, city: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
                placeholder="Cardiff"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
                County / Region
              </label>
              <input
                type="text"
                value={formData.county}
                onChange={(e) => setFormData((p) => ({ ...p, county: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
                placeholder="South Glamorgan"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-ink-secondary cursor-pointer pt-2">
            <input
              type="checkbox"
              checked={formData.isDefault}
              onChange={(e) => setFormData((p) => ({ ...p, isDefault: e.target.checked }))}
              className="size-4 rounded border-slate-300 text-accent-brand accent-accent-brand"
            />
            <span>Set as default shipping address</span>
          </label>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md">
              Save Address
            </Button>
          </div>
        </form>
      ) : addresses.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-12 text-center space-y-4 shadow-sm">
          <MapPin className="size-12 text-ink-muted mx-auto opacity-40" />
          <h2 className="text-xl font-extrabold text-ink-primary">No addresses saved</h2>
          <p className="text-sm text-ink-secondary max-w-md mx-auto">
            Save your home delivery address for faster checkout on future orders.
          </p>
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => setShowForm(true)}
          >
            <Plus className="size-4 mr-1.5" />
            <span>Add Delivery Address</span>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {addresses.map((addr) => (
            <div
              key={addr.id}
              className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-ink-muted">
                    {addr.type === "shipping" ? "Delivery Address" : "Billing Address"}
                  </span>
                  {addr.isDefault && (
                    <span className="px-2.5 py-0.5 rounded-full bg-accent-brand/10 text-accent-brand text-[10px] font-extrabold">
                      Default
                    </span>
                  )}
                </div>
                <p className="text-sm font-extrabold text-ink-primary">{addr.addressLine1}</p>
                {addr.addressLine2 && (
                  <p className="text-xs text-ink-secondary">{addr.addressLine2}</p>
                )}
                <p className="text-xs text-ink-secondary mt-0.5">
                  {addr.city}, {addr.county ? `${addr.county}, ` : ""}{addr.postcode}
                </p>
                <p className="text-xs text-ink-muted mt-0.5">{addr.country}</p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                <div>
                  {!addr.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(addr.id)}
                      className="text-xs font-bold text-accent-brand hover:underline"
                    >
                      Set as Default
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleEdit(addr)}
                    aria-label="Edit address"
                    className="p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-slate-100 transition-colors"
                  >
                    <Edit2 className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(addr.id)}
                    aria-label="Delete address"
                    className="p-1.5 rounded-lg text-red-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
