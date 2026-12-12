"use client";

import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useLogin } from "@/hooks/useAuth";
import { sanitizeNextPath } from "@/lib/utils";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = sanitizeNextPath(searchParams.get("next"), "/account");

  const loginMutation = useLogin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginMutation.mutate(
      { email, password },
      {
        onSuccess: () => router.replace(nextUrl),
      }
    );
  };

  return (
    <div className="rounded-[2px] border border-square-primary/15 bg-square-card/75 p-6 sm:p-9">
      <Badge variant="accent">Member Access</Badge>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">
        Sign in to SQUARE
      </h1>
      <p className="mt-1.5 text-sm text-square-secondary">
        Access your orders, saved custom designs, and campus drops.
      </p>

      <form onSubmit={handleSubmit} className="mt-7 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="login-email">Email</Label>
          <Input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@college.edu"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="login-password">Password</Label>
            <Link
              href="/forgot-password"
              className="font-mono text-[11px] uppercase tracking-wider text-square-secondary hover:text-square-primary hover:underline"
            >
              Forgot?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="pr-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[2px] text-square-secondary hover:text-square-primary"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {loginMutation.isError ? (
          <p
            role="alert"
            className="rounded-[2px] border border-red-300 bg-red-100 px-3.5 py-2.5 text-xs font-medium text-red-900"
          >
            {loginMutation.error.message}
          </p>
        ) : null}

        <Button
          type="submit"
          variant="default"
          size="lg"
          className="w-full"
          disabled={loginMutation.isPending}
        >
          {loginMutation.isPending ? "Signing In..." : "Sign In"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-square-secondary">
        New to SQUARE?{" "}
        <Link
          href={`/register${nextUrl !== "/account" ? `?next=${encodeURIComponent(nextUrl)}` : ""}`}
          className="font-semibold text-square-primary underline decoration-square-accent decoration-2 underline-offset-4"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-[2px]" />}>
      <LoginForm />
    </Suspense>
  );
}
