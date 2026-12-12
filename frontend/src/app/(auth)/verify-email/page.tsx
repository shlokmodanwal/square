"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { resendVerificationApi, verifyEmailApi } from "@/lib/api/auth";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { useUiStore } from "@/stores/ui-store";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const addToast = useUiStore((s) => s.addToast);

  const [status, setStatus] = useState<"verifying" | "verified" | "error">(
    token ? "verifying" : "error"
  );
  const [message, setMessage] = useState(
    token
      ? "Validating your email verification token..."
      : "No verification token found in this link."
  );
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    verifyEmailApi(token)
      .then((msg) => {
        if (!active) return;
        setStatus("verified");
        setMessage(msg);
        if (user) {
          setUser({ ...user, is_verified: true });
        }
      })
      .catch((err: Error) => {
        if (!active) return;
        setStatus("error");
        setMessage(err.message || "Verification link is invalid or expired.");
      });
    return () => {
      active = false;
    };
  }, [token, user, setUser]);

  const handleResend = async () => {
    setResending(true);
    try {
      const msg = await resendVerificationApi();
      addToast({
        title: "Verification email dispatched",
        description: msg,
        tone: "accent",
      });
    } catch (err) {
      addToast({
        title: "Could not resend email",
        description:
          err instanceof Error
            ? err.message
            : "Please sign in and try again.",
        tone: "error",
      });
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="rounded-[2px] border border-square-primary/15 bg-square-card/75 p-6 sm:p-9">
      <Badge variant={status === "verified" ? "accent" : "outline"}>
        {status === "verifying"
          ? "Verifying"
          : status === "verified"
            ? "Email Verified"
            : "Verification Issue"}
      </Badge>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">
        {status === "verifying"
          ? "Confirming your address"
          : status === "verified"
            ? "Your email is verified"
            : "Could not verify email"}
      </h1>
      <p
        role={status === "error" ? "alert" : undefined}
        className="mt-2 text-sm text-square-secondary"
      >
        {message}
      </p>

      <div className="mt-6 flex flex-wrap gap-3">
        {status === "error" && user && !user.is_verified ? (
          <Button
            type="button"
            variant="accent"
            size="md"
            disabled={resending}
            onClick={handleResend}
          >
            {resending ? "Sending Link..." : "Resend Verification Email"}
          </Button>
        ) : null}
        <Link
          href={user ? "/account" : "/login?next=/account"}
          className={cn(buttonVariants({ variant: "default", size: "md" }))}
        >
          {user ? "Go to Account" : "Sign In"}
        </Link>
        <Link
          href="/shop"
          className={cn(buttonVariants({ variant: "outline", size: "md" }))}
        >
          Continue Shopping
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 rounded-[2px]" />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
