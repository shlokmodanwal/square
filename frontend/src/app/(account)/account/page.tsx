"use client";

import { Eye, EyeOff } from "lucide-react";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import {
  useAuthSession,
  useChangePassword,
  useUpdateProfile,
} from "@/hooks/useAuth";
import { resendVerificationApi } from "@/lib/api/auth";
import { useUiStore } from "@/stores/ui-store";

export default function AccountProfilePage() {
  const { user } = useAuthSession();
  const updateProfileMutation = useUpdateProfile();
  const changePasswordMutation = useChangePassword();
  const addToast = useUiStore((s) => s.addToast);

  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordClientError, setPasswordClientError] = useState<string | null>(
    null
  );
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name ?? "");
    setPhone(user.phone ?? "");
  }, [user]);

  if (!user) return null;

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfileMutation.mutate({
      full_name: fullName.trim(),
      phone: phone.trim() ? phone.trim() : null,
    });
  };

  const handlePasswordSave = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordClientError(null);
    if (newPassword !== confirmNewPassword) {
      setPasswordClientError("New passwords do not match.");
      return;
    }
    changePasswordMutation.mutate(
      { current_password: currentPassword, new_password: newPassword },
      {
        onSuccess: () => {
          setCurrentPassword("");
          setNewPassword("");
          setConfirmNewPassword("");
        },
      }
    );
  };

  const handleResendVerification = async () => {
    if (resending) return;
    setResending(true);
    try {
      const msg = await resendVerificationApi();
      addToast({ title: msg, tone: "accent" });
    } catch (err) {
      addToast({
        title: err instanceof Error ? err.message : "Could not send email",
        tone: "error",
      });
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-square-secondary">
          Customer Portal
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
          Profile &amp; Security
        </h1>
      </div>

      {!user.is_verified ? (
        <div className="flex flex-col justify-between gap-4 rounded-[2px] border border-square-primary/20 bg-square-accent/35 p-5 sm:flex-row sm:items-center">
          <div>
            <Badge variant="default">Action Recommended</Badge>
            <p className="mt-1.5 text-sm font-medium">
              Verify your email address ({user.email}) for order &amp; print QA
              alerts.
            </p>
          </div>
          <Button
            variant="default"
            size="sm"
            disabled={resending}
            onClick={handleResendVerification}
            className="self-start sm:self-center"
          >
            {resending ? "Sending..." : "Send Verification Email"}
          </Button>
        </div>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2 lg:gap-8">
        <form
          onSubmit={handleProfileSave}
          className="space-y-4 rounded-[2px] border border-square-primary/12 bg-square-card p-5 sm:p-6"
        >
          <h2 className="font-display text-xl font-bold">Personal Details</h2>

          <div className="space-y-1.5">
            <Label htmlFor="prof-email">Email</Label>
            <Input id="prof-email" value={user.email} disabled />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prof-name">Full Name</Label>
            <Input
              id="prof-name"
              autoComplete="name"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prof-phone">Phone (Optional)</Label>
            <Input
              id="prof-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
            />
          </div>

          {updateProfileMutation.isError ? (
            <p className="text-xs text-red-700" role="alert">
              {updateProfileMutation.error.message}
            </p>
          ) : null}

          <Button
            type="submit"
            variant="default"
            disabled={updateProfileMutation.isPending}
          >
            {updateProfileMutation.isPending ? "Saving..." : "Save Profile"}
          </Button>
        </form>

        <form
          onSubmit={handlePasswordSave}
          className="space-y-4 rounded-[2px] border border-square-primary/12 bg-square-card p-5 sm:p-6"
        >
          <h2 className="font-display text-xl font-bold">Change Password</h2>

          <div className="space-y-1.5">
            <Label htmlFor="curr-pass">Current Password</Label>
            <div className="relative">
              <Input
                id="curr-pass"
                type={showCurrent ? "text" : "password"}
                autoComplete="current-password"
                required
                minLength={8}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="pr-11"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                aria-label={
                  showCurrent ? "Hide current password" : "Show current password"
                }
                className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[2px] text-square-secondary hover:text-square-primary"
              >
                {showCurrent ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-pass">New Password</Label>
            <div className="relative">
              <Input
                id="new-pass"
                type={showNew ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="pr-11"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                aria-label={showNew ? "Hide new password" : "Show new password"}
                className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[2px] text-square-secondary hover:text-square-primary"
              >
                {showNew ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirm-new-pass">Confirm New Password</Label>
            <div className="relative">
              <Input
                id="confirm-new-pass"
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="pr-11"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={
                  showConfirm
                    ? "Hide confirm new password"
                    : "Show confirm new password"
                }
                className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[2px] text-square-secondary hover:text-square-primary"
              >
                {showConfirm ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {passwordClientError || changePasswordMutation.isError ? (
            <p className="text-xs text-red-700" role="alert">
              {passwordClientError ?? changePasswordMutation.error?.message}
            </p>
          ) : null}

          <Button
            type="submit"
            variant="outline"
            disabled={changePasswordMutation.isPending}
          >
            {changePasswordMutation.isPending
              ? "Updating..."
              : "Update Password"}
          </Button>
        </form>
      </div>
    </div>
  );
}
