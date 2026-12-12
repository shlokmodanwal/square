"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useAddresses,
  useCreateAddress,
  useDeleteAddress,
  useUpdateAddress,
} from "@/hooks/useAuth";
import type { Address } from "@/lib/api/auth";

const EMPTY_FORM = {
  label: "Hostel",
  recipient_name: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postal_code: "",
  country: "IN",
  is_default: false,
};

export default function AccountAddressesPage() {
  const { data: addresses, isLoading, isError, refetch } = useAddresses();
  const createMutation = useCreateAddress();
  const updateMutation = useUpdateAddress();
  const deleteMutation = useDeleteAddress();

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM, is_default: true });

  const openCreateForm = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      label: addresses && addresses.length > 0 ? "Home" : "Hostel",
      is_default: !addresses || addresses.length === 0,
    });
    setShowForm(true);
  };

  const openEditForm = (addr: Address) => {
    setEditingId(addr.id);
    setForm({
      label: addr.label,
      recipient_name: addr.recipient_name,
      phone: addr.phone,
      line1: addr.line1,
      line2: addr.line2 ?? "",
      city: addr.city,
      state: addr.state,
      postal_code: addr.postal_code,
      country: addr.country,
      is_default: addr.is_default,
    });
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...form,
      line2: form.line2.trim() || null,
    };

    if (editingId) {
      updateMutation.mutate(
        { id: editingId, payload },
        {
          onSuccess: () => {
            setShowForm(false);
            setEditingId(null);
          },
        }
      );
      return;
    }

    createMutation.mutate(payload, {
      onSuccess: () => {
        setShowForm(false);
        setForm({ ...EMPTY_FORM });
      },
    });
  };

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-square-secondary">
            Delivery Book
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
            Saved Addresses
          </h1>
        </div>
        <Button
          variant="default"
          size="sm"
          onClick={() => (showForm ? setShowForm(false) : openCreateForm())}
        >
          <Plus className="h-4 w-4" />
          {showForm ? "Close Form" : "Add Address"}
        </Button>
      </div>

      {showForm ? (
        <form
          onSubmit={handleSubmit}
          className="grid gap-4 rounded-[2px] border border-square-primary/15 bg-square-card p-5 sm:grid-cols-2 sm:p-6"
        >
          <h2 className="font-display text-lg font-bold sm:col-span-2">
            {editingId ? "Edit Shipping Address" : "New Shipping Address"}
          </h2>
          <div className="space-y-1.5">
            <Label htmlFor="addr-label">Label (e.g. Hostel, Home)</Label>
            <Input
              id="addr-label"
              required
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="addr-rec">Recipient Name</Label>
            <Input
              id="addr-rec"
              autoComplete="name"
              required
              value={form.recipient_name}
              onChange={(e) =>
                setForm({ ...form, recipient_name: e.target.value })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="addr-phone">Phone</Label>
            <Input
              id="addr-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="addr-pin">PIN / Postal Code</Label>
            <Input
              id="addr-pin"
              inputMode="numeric"
              maxLength={6}
              autoComplete="postal-code"
              required
              value={form.postal_code}
              onChange={(e) =>
                setForm({ ...form, postal_code: e.target.value })
              }
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="addr-line1">Address Line 1</Label>
            <Input
              id="addr-line1"
              autoComplete="street-address"
              required
              value={form.line1}
              onChange={(e) => setForm({ ...form, line1: e.target.value })}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="addr-line2">Address Line 2 (Optional)</Label>
            <Input
              id="addr-line2"
              autoComplete="address-line2"
              value={form.line2}
              onChange={(e) => setForm({ ...form, line2: e.target.value })}
              placeholder="Hostel block, room number, or landmark"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="addr-city">City</Label>
            <Input
              id="addr-city"
              autoComplete="address-level2"
              required
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="addr-state">State</Label>
            <Input
              id="addr-state"
              autoComplete="address-level1"
              required
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
            />
          </div>
          <label className="flex min-h-[40px] items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={form.is_default}
              onChange={(e) =>
                setForm({ ...form, is_default: e.target.checked })
              }
              className="h-4 w-4 accent-square-primary"
            />
            <span>Set as default shipping address</span>
          </label>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" variant="accent" disabled={saving}>
              {saving
                ? "Saving..."
                : editingId
                  ? "Update Address"
                  : "Save Address"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : isError ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-sm text-square-secondary">
          <p>Could not load saved addresses.</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => refetch()}
          >
            Retry
          </Button>
        </div>
      ) : !addresses || addresses.length === 0 ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-sm text-square-secondary">
          No saved shipping addresses yet.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {addresses.map((addr) => (
            <div
              key={addr.id}
              className="flex flex-col justify-between rounded-[2px] border border-square-primary/12 bg-square-card/70 p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={addr.is_default ? "accent" : "outline"}>
                    {addr.label}
                  </Badge>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={saving || deleteMutation.isPending}
                      onClick={() => openEditForm(addr)}
                      aria-label={`Edit ${addr.label} address`}
                      className="flex h-9 w-9 items-center justify-center rounded-[2px] border border-square-primary/15 bg-square-bg text-square-secondary transition-colors hover:border-square-primary hover:text-square-primary disabled:opacity-40"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {confirmDeleteId === addr.id ? (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={deleteMutation.isPending || saving}
                          onClick={() =>
                            deleteMutation.mutate(addr.id, {
                              onSettled: () => setConfirmDeleteId(null),
                            })
                          }
                        >
                          Delete
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={deleteMutation.isPending || saving}
                        onClick={() => setConfirmDeleteId(addr.id)}
                        aria-label={`Delete ${addr.label} address`}
                        className="flex h-9 w-9 items-center justify-center rounded-[2px] border border-square-primary/15 bg-square-bg text-square-secondary transition-colors hover:border-red-600 hover:text-red-600 disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-3 font-display text-base font-semibold">
                  {addr.recipient_name}
                </p>
                <p className="mt-1 text-sm text-square-secondary">
                  {addr.line1}
                  {addr.line2 ? `, ${addr.line2}` : ""}
                  <br />
                  {addr.city}, {addr.state} — {addr.postal_code}
                </p>
                <p className="mt-1 font-mono text-xs text-square-secondary">
                  {addr.phone}
                </p>
              </div>

              {!addr.is_default ? (
                <div className="mt-4">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={updateMutation.isPending}
                    onClick={() =>
                      updateMutation.mutate({
                        id: addr.id,
                        payload: { is_default: true },
                      })
                    }
                  >
                    Make Default
                  </Button>
                </div>
              ) : (
                <span className="mt-4 font-mono text-[11px] uppercase tracking-wider text-square-secondary">
                  Default Shipping Address
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
