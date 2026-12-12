"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useAdminCustomers,
  useUpdateCustomerStatus,
} from "@/hooks/useAdmin";
import { useAuthSession } from "@/hooks/useAuth";
import { formatINR } from "@/lib/utils";
import type { UserRole } from "@/types/common";

const ROLES: UserRole[] = [
  "customer",
  "designer_reviewer",
  "admin",
  "super_admin",
];

export default function AdminCustomersPage() {
  const { user: currentUser } = useAuthSession();
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const {
    data: custRes,
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminCustomers(debouncedQ || undefined, page);
  const updateStatus = useUpdateCustomerStatus();

  const customers = custRes?.data ?? [];
  const pagination = custRes?.meta?.pagination;
  const isSuperAdmin = currentUser?.role === "super_admin";

  const handleToggleAccountStatus = (
    userId: string,
    email: string,
    currentlyActive: boolean
  ) => {
    const action = currentlyActive ? "suspend" : "reactivate";
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Confirm ${action} account ${email}?`)
    ) {
      return;
    }
    updateStatus.mutate({
      userId,
      is_active: !currentlyActive,
    });
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-square-secondary">
          CRM Directory
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
          Customers &amp; Roles
        </h1>
      </div>

      <Input
        aria-label="Search customers by name or email"
        value={searchInput}
        onChange={(e) => setSearchInput(e.target.value)}
        placeholder="Search by name or email..."
        className="w-full sm:max-w-sm"
      />

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : isError ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-center">
          <p className="font-display text-lg font-semibold">
            Could not load customers
          </p>
          <p className="mt-1 text-xs text-square-secondary">
            {error?.message}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => refetch()}
          >
            Retry
          </Button>
        </div>
      ) : customers.length === 0 ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-sm text-square-secondary">
          No customer accounts matched your search.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Mobile Customer Cards */}
          <div className="space-y-3 md:hidden">
            {customers.map((c) => {
              const isSelf = currentUser?.id === c.id;
              return (
                <div
                  key={c.id}
                  className="space-y-3 rounded-[2px] border border-square-primary/12 bg-square-card p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-bold">
                        {c.full_name}
                      </p>
                      <p className="break-all font-mono text-xs text-square-secondary">
                        {c.email}
                      </p>
                    </div>
                    <Button
                      variant={c.is_active ? "outline" : "destructive"}
                      size="sm"
                      disabled={isSelf || updateStatus.isPending}
                      onClick={() =>
                        handleToggleAccountStatus(c.id, c.email, c.is_active)
                      }
                    >
                      {c.is_active ? "Active" : "Suspended"}
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-[2px] bg-square-bg p-2.5 text-xs">
                    <div>
                      <span className="block font-mono text-[10px] uppercase text-square-secondary">
                        Orders
                      </span>
                      <strong className="font-mono tabular-nums">
                        {c.order_count}
                      </strong>
                    </div>
                    <div>
                      <span className="block font-mono text-[10px] uppercase text-square-secondary">
                        Lifetime Spend
                      </span>
                      <strong className="font-mono tabular-nums">
                        {formatINR(c.total_spent_paise)}
                      </strong>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="block font-mono text-[10px] uppercase text-square-secondary">
                      Role
                    </span>
                    <NativeSelect
                      selectSize="sm"
                      aria-label={`Role for ${c.email}`}
                      disabled={
                        !isSuperAdmin || isSelf || updateStatus.isPending
                      }
                      value={c.role}
                      onChange={(e) =>
                        updateStatus.mutate({
                          userId: c.id,
                          role: e.target.value as UserRole,
                        })
                      }
                      className="font-mono text-xs"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Customers Table */}
          <div className="hidden overflow-x-auto rounded-[2px] border border-square-primary/12 bg-square-card p-5 md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-square-primary/12 font-mono text-xs uppercase text-square-secondary">
                <tr>
                  <th className="py-2.5">Customer</th>
                  <th className="py-2.5">Role</th>
                  <th className="py-2.5 text-right">Orders</th>
                  <th className="py-2.5 text-right">Lifetime Spend</th>
                  <th className="py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => {
                  const isSelf = currentUser?.id === c.id;
                  return (
                    <tr
                      key={c.id}
                      className="border-b border-square-primary/10 last:border-0"
                    >
                      <td className="py-3">
                        <p className="font-medium">{c.full_name}</p>
                        <p className="font-mono text-xs text-square-secondary">
                          {c.email}
                        </p>
                      </td>
                      <td className="py-3">
                        <div className="w-44">
                          <NativeSelect
                            selectSize="sm"
                            aria-label={`Role for ${c.email}`}
                            disabled={
                              !isSuperAdmin || isSelf || updateStatus.isPending
                            }
                            value={c.role}
                            onChange={(e) =>
                              updateStatus.mutate({
                                userId: c.id,
                                role: e.target.value as UserRole,
                              })
                            }
                            className="font-mono text-xs"
                          >
                            {ROLES.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </NativeSelect>
                        </div>
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums">
                        {c.order_count}
                      </td>
                      <td className="py-3 text-right font-mono font-semibold tabular-nums">
                        {formatINR(c.total_spent_paise)}
                      </td>
                      <td className="py-3 text-right">
                        <Button
                          variant={c.is_active ? "outline" : "destructive"}
                          size="sm"
                          disabled={isSelf || updateStatus.isPending}
                          onClick={() =>
                            handleToggleAccountStatus(c.id, c.email, c.is_active)
                          }
                        >
                          {c.is_active ? "Active" : "Suspended"}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination && pagination.total_pages > 1 ? (
            <div className="flex items-center justify-between border-t border-square-primary/12 pt-4">
              <span className="font-mono text-xs text-square-secondary">
                Page {pagination.page} of {pagination.total_pages}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= pagination.total_pages}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
