"use client";

import Link from "next/link";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { forgotPasswordApi } from "@/lib/api/auth";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const msg = await forgotPasswordApi(email);
      setConfirmation(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-[2px] border border-square-primary/15 bg-square-card/75 p-6 sm:p-9">
      <Badge variant="outline">Account Recovery</Badge>
      <h1 className="mt-3 font-display text-3xl font-bold tracking-tight">
        Reset your password
      </h1>
      <p className="mt-1.5 text-sm text-square-secondary">
        Enter your account email and we will send a single-use reset link.
      </p>

      {confirmation ? (
        <div className="mt-6 space-y-4 rounded-[2px] border border-square-primary/15 bg-square-bg p-5">
          <p className="text-sm font-medium">{confirmation}</p>
          <Link
            href="/login"
            className={buttonVariants({ variant: "default", size: "sm" })}
          >
            Return to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="forgot-email">Email</Label>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
            />
          </div>
          {error ? (
            <p
              role="alert"
              className="rounded-[2px] border border-red-300 bg-red-100 px-3.5 py-2.5 text-xs font-medium text-red-900"
            >
              {error}
            </p>
          ) : null}
          <Button
            type="submit"
            variant="default"
            size="lg"
            className="w-full"
            disabled={submitting}
          >
            {submitting ? "Sending..." : "Send Reset Link"}
          </Button>
          <p className="pt-2 text-center text-xs text-square-secondary">
            Remembered your password?{" "}
            <Link
              href="/login"
              className="font-semibold text-square-primary underline decoration-square-accent decoration-2 underline-offset-4"
            >
              Back to Sign In
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}
