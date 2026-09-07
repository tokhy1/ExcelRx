"use client";

import { useState, useEffect, useRef } from "react";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@excelrx/ui";
import { MapPin, Plus, Edit2, Trash2, CheckCircle2, AlertCircle, Loader2, Search } from "lucide-react";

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

// London & Greater London postcode prefixes (client-side fast check)
const LONDON_PREFIXES = [
  "EC","WC","E","N","NW","SE","SW","W",
  "BR","CR","DA","EN","HA","IG","KT","RM","SM","TW","UB","WD",
];

function isLondonPostcode(raw: string): boolean {
  const clean = raw.trim().toUpperCase().replace(/\s+/g, "");
  return LONDON_PREFIXES.some((p) => clean.startsWith(p));
}

function formatPostcode(raw: string): string {
  const clean = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (clean.length > 3) {
    return `${clean.slice(0, -3)} ${clean.slice(-3)}`;
  }
  return clean;
}

const UK_POSTCODE_REGEX = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;

type PostcodeLookupState = "idle" | "loading" | "ok" | "not-london" | "invalid";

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

  // Postcode lookup state
  const [postcodeState, setPostcodeState] = useState<PostcodeLookupState>("idle");
  const [postcodeHint, setPostcodeHint] = useState("");
  // Whether city/county were auto-filled from postcode lookup (locks the fields)
  const [cityAutoFilled, setCityAutoFilled] = useState(false);
  const [line1Hint, setLine1Hint] = useState("");
  const lookupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const handlePostcodeChange = (raw: string) => {
    setFormData((p) => ({ ...p, postcode: raw }));

    if (lookupTimerRef.current) clearTimeout(lookupTimerRef.current);

    const clean = raw.trim().replace(/\s+/g, "");

    if (!clean) {
      setPostcodeState("idle");
      setPostcodeHint("");
      // Clear auto-fill lock when postcode is erased
      setCityAutoFilled(false);
      setFormData((p) => ({ ...p, postcode: raw, city: "", county: "" }));
      return;
    }

    // Trigger lookup once the postcode is long enough to be meaningful (≥ 5 chars)
    if (clean.length >= 5) {
      lookupTimerRef.current = setTimeout(() => lookupPostcode(raw), 600);
    } else {
      setPostcodeState("idle");
      setPostcodeHint("");
    }
  };

  const lookupPostcode = async (raw: string) => {
    setPostcodeState("loading");
    setPostcodeHint("");

    const formatted = formatPostcode(raw);

    if (!isLondonPostcode(formatted)) {
      setPostcodeState("not-london");
      setPostcodeHint(`"${formatted}" is outside the London delivery zone. ExcelRx currently delivers to London & Greater London only.`);
      return;
    }

    try {
      const clean = formatted.replace(/\s/g, "");
      const res = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(clean)}`);
      if (res.ok) {
        const data = await res.json();
        const r = data.result;
        const city = r.admin_district || "London";
        const county = r.admin_county || "Greater London";
        // Always overwrite city/county from the authoritative lookup result
        setFormData((p) => ({
          ...p,
          postcode: formatted,
          city,
          county,
        }));
        setCityAutoFilled(true);
        setPostcodeState("ok");
        setPostcodeHint(`✓ ${city}, ${county} — London delivery zone`);
      } else {
        // Postcode format valid & prefix is London — fill with sensible defaults
        setFormData((p) => ({ ...p, postcode: formatted, city: "London", county: "Greater London" }));
        setCityAutoFilled(true);
        setPostcodeState("ok");
        setPostcodeHint(`✓ ${formatted} — London delivery zone`);
      }
    } catch {
      setFormData((p) => ({ ...p, postcode: formatted, city: "London", county: "Greater London" }));
      setCityAutoFilled(true);
      setPostcodeState("ok");
      setPostcodeHint(`✓ ${formatted} — London delivery zone`);
    }
  };

  const handleLine1Change = (val: string) => {
    setFormData((p) => ({ ...p, addressLine1: val }));
    // Soft hint: address line 1 should start with a number or flat/floor keyword
    const startsCorrectly = /^(\d|flat|floor|unit|apt|apartment|house|no\.?\s)/i.test(val.trim());
    if (val.trim() && !startsCorrectly) {
      setLine1Hint("Address line 1 should start with a house number or flat/unit (e.g. \"42 High Street\" or \"Flat 3B\").");
    } else {
      setLine1Hint("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!UK_POSTCODE_REGEX.test(formData.postcode.trim())) {
      setError("Please enter a valid UK postcode (e.g. E1 6AN).");
      return;
    }
    if (!isLondonPostcode(formData.postcode)) {
      setError("ExcelRx delivers to London & Greater London only. Please use a London postcode.");
      return;
    }
    if (postcodeState !== "ok") {
      setError("Please wait for your postcode to be verified before saving.");
      return;
    }
    const startsCorrectly = /^(\d|flat|floor|unit|apt|apartment|house|no\.?\s)/i.test(formData.addressLine1.trim());
    if (!startsCorrectly) {
      setError("Address line 1 must start with a house number or flat/unit (e.g. \"42 High Street\").");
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
      setPostcodeState("idle");
      setPostcodeHint("");
      setCityAutoFilled(false);
      setLine1Hint("");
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
    // When editing, treat existing city/county as auto-filled so they re-sync on postcode change
    setCityAutoFilled(true);
    setPostcodeState("ok");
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
          <div className="flex items-start justify-between pb-4 border-b border-slate-100">
            <h2 className="text-lg font-extrabold text-ink-primary">
              {editingId ? "Edit Address" : "Add New Address"}
            </h2>
            <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-accent-brand bg-accent-brand/10 px-2.5 py-1 rounded-full">
              <MapPin className="size-3" /> London Delivery Only
            </span>
          </div>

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
              <div className="relative">
                <input
                  type="text"
                  required
                  value={formData.postcode}
                  onChange={(e) => handlePostcodeChange(e.target.value)}
                  className={`w-full rounded-2xl border px-4 py-3 pr-10 text-sm text-ink-primary focus:outline-none bg-surface-brand transition-colors ${
                    postcodeState === "ok"
                      ? "border-emerald-400 focus:border-emerald-500"
                      : postcodeState === "not-london"
                      ? "border-red-400 focus:border-red-500"
                      : "border-slate-200 focus:border-accent-brand"
                  }`}
                  placeholder="E1 6AN"
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  {postcodeState === "loading" && <Loader2 className="size-4 text-accent-brand animate-spin" />}
                  {postcodeState === "ok" && <CheckCircle2 className="size-4 text-emerald-500" />}
                  {postcodeState === "not-london" && <AlertCircle className="size-4 text-red-500" />}
                  {postcodeState === "idle" && <Search className="size-4 text-ink-muted" />}
                </div>
              </div>
              {postcodeHint && (
                <p className={`text-[11px] mt-1.5 font-semibold ${
                  postcodeState === "ok" ? "text-emerald-600" : "text-red-600"
                }`}>
                  {postcodeHint}
                </p>
              )}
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
              onChange={(e) => handleLine1Change(e.target.value)}
              className={`w-full rounded-2xl border bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:outline-none transition-colors ${
                line1Hint ? "border-amber-400 focus:border-amber-500" : "border-slate-200 focus:border-accent-brand"
              }`}
              placeholder="42 High Street"
              autoComplete="address-line1"
            />
            {line1Hint && (
              <p className="text-[11px] mt-1.5 font-semibold text-amber-600">{line1Hint}</p>
            )}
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
              <div className="relative">
                <input
                  type="text"
                  required
                  readOnly={cityAutoFilled}
                  value={formData.city}
                  onChange={(e) => !cityAutoFilled && setFormData((p) => ({ ...p, city: e.target.value }))}
                  className={`w-full rounded-2xl border px-4 py-3 text-sm text-ink-primary focus:outline-none transition-colors ${
                    cityAutoFilled
                      ? "border-emerald-300 bg-emerald-50/50 text-ink-primary cursor-default"
                      : "border-slate-200 bg-surface-brand focus:border-accent-brand"
                  }`}
                  placeholder="Auto-filled from postcode"
                />
                {cityAutoFilled && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-extrabold uppercase tracking-wider text-emerald-600 bg-emerald-100 px-1.5 py-0.5 rounded-full">
                    Auto
                  </span>
                )}
              </div>
              {cityAutoFilled && (
                <p className="text-[11px] mt-1 text-ink-muted">Auto-filled from your postcode</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
                County / Region
              </label>
              <div className="relative">
                <input
                  type="text"
                  readOnly={cityAutoFilled}
                  value={formData.county}
                  onChange={(e) => !cityAutoFilled && setFormData((p) => ({ ...p, county: e.target.value }))}
                  className={`w-full rounded-2xl border px-4 py-3 text-sm text-ink-primary focus:outline-none transition-colors ${
                    cityAutoFilled
                      ? "border-emerald-300 bg-emerald-50/50 text-ink-primary cursor-default"
                      : "border-slate-200 bg-surface-brand focus:border-accent-brand"
                  }`}
                  placeholder="Auto-filled from postcode"
                />
                {cityAutoFilled && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-extrabold uppercase tracking-wider text-emerald-600 bg-emerald-100 px-1.5 py-0.5 rounded-full">
                    Auto
                  </span>
                )}
              </div>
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
                <p className="text-xs text-ink-muted mt-0.5">{["GB", "UK", "United Kingdom"].includes(addr.country) ? "United Kingdom" : addr.country}</p>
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
