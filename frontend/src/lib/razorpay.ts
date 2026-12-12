export interface RazorpaySuccessPayload {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface RazorpayFailureEvent {
  error?: {
    code?: string;
    description?: string;
    reason?: string;
  };
}

export interface RazorpayModalOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
  handler: (response: RazorpaySuccessPayload) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

export interface RazorpayInstance {
  open: () => void;
  on?: (
    event: "payment.failed",
    callback: (response: RazorpayFailureEvent) => void
  ) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayModalOptions) => RazorpayInstance;
  }
}

const RAZORPAY_SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

export function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_SCRIPT_SRC}"]`
    );
    if (existing) {
      if (existing.dataset.state === "failed") {
        existing.remove();
      } else if (existing.dataset.state === "loaded") {
        resolve(Boolean(window.Razorpay));
        return;
      } else {
        existing.addEventListener("load", () =>
          resolve(Boolean(window.Razorpay))
        );
        existing.addEventListener("error", () => resolve(false));
        return;
      }
    }

    const script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;
    script.dataset.state = "loading";
    script.onload = () => {
      script.dataset.state = "loaded";
      resolve(Boolean(window.Razorpay));
    };
    script.onerror = () => {
      script.dataset.state = "failed";
      resolve(false);
    };
    document.body.appendChild(script);
  });
}
