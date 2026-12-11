import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RefreshCw, X } from "lucide-react";

const STATUS_STYLES: Record<string, { label: string; classes: string }> = {
  verified: { label: "Verified", classes: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  approved: { label: "Approved", classes: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  active: { label: "Active", classes: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  available: { label: "Available", classes: "bg-[#E8F1EE] text-[#1F4E46] border-[#1F4E46]/25" },
  pending: { label: "Pending", classes: "bg-amber-50 text-amber-800 border-amber-200" },
  under_review: { label: "Under Review", classes: "bg-amber-50 text-amber-800 border-amber-200" },
  submitted: { label: "Submitted", classes: "bg-[#E8F1EE] text-[#1F4E46] border-[#1F4E46]/25" },
  accepted: { label: "Accepted", classes: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  declined: { label: "Declined", classes: "bg-red-50 text-red-700 border-red-200" },
  rejected: { label: "Rejected", classes: "bg-red-50 text-red-700 border-red-200" },
  expired: { label: "Expired", classes: "bg-red-50 text-red-700 border-red-200" },
  paid: { label: "Paid", classes: "bg-emerald-100 text-emerald-900 border-emerald-300" },
  open: { label: "Open", classes: "bg-amber-50 text-amber-800 border-amber-200" },
  partially_filled: { label: "Partially Fulfilled", classes: "bg-sky-50 text-sky-800 border-sky-200" },
  fulfilled: { label: "Fulfilled", classes: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  completed: { label: "Completed", classes: "bg-emerald-100 text-emerald-900 border-emerald-300" },
  busy: { label: "Deployed", classes: "bg-[#F3E4E8] text-[#5B3758] border-[#5B3758]/25" },
  not_submitted: { label: "Not Submitted", classes: "bg-stone-100 text-stone-700 border-stone-200" },
  disputed: { label: "Disputed", classes: "bg-red-50 text-red-700 border-red-200" },
};

export function PartnerStatusBadge({ status }: { status?: string | null }) {
  const key = String(status || "pending").toLowerCase();
  const cfg = STATUS_STYLES[key] || {
    label: key.replace(/_/g, " "),
    classes: "bg-stone-100 text-stone-700 border-stone-200",
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${cfg.classes}`}
    >
      {cfg.label}
    </span>
  );
}

export function PartnerEmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-3xl bg-[#FAF7F2] border border-dashed border-[#D8CFC4] p-8 text-center space-y-3">
      <div className="size-12 rounded-2xl bg-white border border-[#E8E2D9] text-[#1F4E46] grid place-items-center mx-auto">
        {icon}
      </div>
      <h3 className="font-display text-lg font-semibold text-[#1F2B28]">{title}</h3>
      <p className="text-xs sm:text-sm text-[#5B6864] max-w-md mx-auto leading-relaxed">{description}</p>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  busy = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "brand";
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="bg-white rounded-3xl border border-[#E8E2D9] max-w-md w-full p-6 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`size-9 rounded-2xl grid place-items-center shrink-0 ${
                tone === "danger" ? "bg-red-50 text-red-700" : "bg-[#E8F1EE] text-[#1F4E46]"
              }`}
            >
              <AlertTriangle className="size-4.5" />
            </span>
            <h3 className="font-display text-lg font-semibold text-[#1F2B28]">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="size-8 rounded-full border border-[#E8E2D9] grid place-items-center text-[#5B6864]"
          >
            <X className="size-4" />
          </button>
        </div>
        <p className="text-xs sm:text-sm text-[#5B6864] leading-relaxed">{message}</p>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-full border border-[#D8CFC4] bg-white px-4 py-2 text-xs font-semibold text-[#1F2B28]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`rounded-full px-5 py-2 text-xs font-semibold text-white ${
              tone === "danger" ? "bg-red-700 hover:bg-red-800" : "bg-[#1F4E46] hover:bg-[#173d36]"
            }`}
          >
            {busy ? "Processing..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function PartnerDashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-label="Loading partner workspace">
      <div className="h-36 rounded-3xl bg-[#1F4E46]/15" />
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-24 rounded-2xl bg-white border border-[#E8E2D9]" />
        ))}
      </div>
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 h-64 rounded-3xl bg-white border border-[#E8E2D9]" />
        <div className="lg:col-span-5 h-64 rounded-3xl bg-white border border-[#E8E2D9]" />
      </div>
    </div>
  );
}

export class PartnerErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || "Unexpected application error." };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[LifeSakhi Partner Workspace]", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-6">
          <div className="card-soft max-w-md w-full p-8 text-center space-y-4">
            <div className="size-12 rounded-2xl bg-red-50 text-red-700 grid place-items-center mx-auto">
              <AlertTriangle className="size-6" />
            </div>
            <h1 className="font-display text-2xl font-semibold text-[#1F2B28]">
              Partner Workspace Error
            </h1>
            <p className="text-xs text-[#5B6864]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-full bg-[#1F4E46] text-white px-5 py-2.5 text-xs font-semibold"
            >
              <RefreshCw className="size-4" /> Reload Portal
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
