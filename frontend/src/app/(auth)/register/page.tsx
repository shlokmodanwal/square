"use client";

import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useRegister } from "@/hooks/useAuth";
import { sanitizeNextPath } from "@/lib/utils";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = sanitizeNextPath(searchParams.get("next"), "/account");

  const registerMutation = useRegister();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setClientError(null);
    if (password !== confirmPassword) {
      setClientError("Passwords do not match.");
      return;
    }

    registerMutation.mutate(
      {
        full_name: fullName,
        email,
        phone: phone.trim() || undefined,
        password,
      },
      {
        onSuccess: () => router.replace(nextUrl),
      }
    );
  };

  return (
    <div className="rounded-[2px] border border-square-primary/15 bg-square-card/75 p-6 sm:p-9">
      <Badge variant="accent">Join SQUARE</Badge>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">
        Create your account
      </h1>
      <p className="mt-1.5 text-sm text-square-secondary">
        Save custom print studio designs, track drops, and check out faster.
      </p>

      <form onSubmit={handleSubmit} className="mt-7 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="reg-name">Full Name</Label>
          <Input
            id="reg-name"
            required
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Aarav Mehta"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reg-email">Email</Label>
          <Input
            id="reg-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@college.edu"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reg-phone">Phone (Optional)</Label>
          <Input
            id="reg-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reg-password">Password</Label>
          <div className="relative">
            <Input
              id="reg-password"
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 8 characters"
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

        <div className="space-y-1.5">
          <Label htmlFor="reg-confirm">Confirm Password</Label>
          <div className="relative">
            <Input
              id="reg-confirm"
              type={showConfirmPassword ? "text" : "password"}
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              className="pr-11"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((v) => !v)}
              aria-label={
                showConfirmPassword
                  ? "Hide confirm password"
                  : "Show confirm password"
              }
              className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[2px] text-square-secondary hover:text-square-primary"
            >
              {showConfirmPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {clientError || registerMutation.isError ? (
          <p
            role="alert"
            className="rounded-[2px] border border-red-300 bg-red-100 px-3.5 py-2.5 text-xs font-medium text-red-900"
          >
            {clientError ?? registerMutation.error?.message}
          </p>
        ) : null}

        <Button
          type="submit"
          variant="default"
          size="lg"
          className="w-full"
          disabled={registerMutation.isPending}
        >
          {registerMutation.isPending ? "Creating Account..." : "Create Account"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-square-secondary">
        Already have an account?{" "}
        <Link
          href={`/login${nextUrl !== "/account" ? `?next=${encodeURIComponent(nextUrl)}` : ""}`}
          className="font-semibold text-square-primary underline decoration-square-accent decoration-2 underline-offset-4"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-[2px]" />}>
      <RegisterForm />
    </Suspense>
  );
}
