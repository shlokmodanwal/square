import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}

export function sanitizeNextPath(
  raw: string | null | undefined,
  fallback = "/account"
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  // Reject control chars, backslashes, or protocol-relative redirects
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(trimmed)
  ) {
    return fallback;
  }
  try {
    const parsed = new URL(trimmed, "https://square.invalid");
    if (parsed.origin !== "https://square.invalid") {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function sanitizeCloudinaryImageUrl(
  raw: string | null | undefined,
  options?: { allowBlob?: boolean }
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (options?.allowBlob && trimmed.startsWith("blob:")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol !== "https:" ||
      parsed.hostname.toLowerCase() !== "res.cloudinary.com" ||
      parsed.pathname.toLowerCase().endsWith(".svg")
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
