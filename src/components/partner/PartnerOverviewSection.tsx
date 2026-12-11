import {
  Activity,
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  FileWarning,
  IndianRupee,
  MapPin,
  Send,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";
import type { PartnerNavId } from "../../lib/partnerPermissions";
import { PartnerEmptyState, PartnerStatusBadge } from "./PartnerUi";

export function PartnerOverviewSection({
  org,
  repName,
  affiliations,
  branches,
  documents,
  trainingRows,
  workforceRequests,
  requestResponses,
  submissions,
  deployments,
  settlements,
  onNavigate,
}: {
  org: any;
  repName: string;
  affiliations: any[];
  branches: any[];
  documents: any[];
  trainingRows: any[];
  workforceRequests: any[];
  requestResponses: any[];
  submissions: any[];
  deployments: any[];
  settlements: any[];
  onNavigate: (tab: PartnerNavId) => void;
}) {
  const registeredCount = affiliations.length;
  const verifiedSahas = affiliations.filter((a) => a.saha_profiles?.verification_status === "verified");
  const availableSahas = verifiedSahas.filter((a) => a.saha_profiles?.availability_status === "available");
  const deployedSahas = affiliations.filter((a) => a.saha_profiles?.availability_status === "busy");
  const pendingVerifySahas = affiliations.filter(
    (a) => (a.saha_profiles?.verification_status || "pending") === "pending"
  );

  const respondedReqIds = new Set(requestResponses.map((r) => r.workforce_request_id));
  const awaitingReqCount = workforceRequests.filter((w) => !respondedReqIds.has(w.id)).length;
  const acceptedReqCount = requestResponses.filter((r) => r.response_status === "accepted").length;

  const activeDeployments = deployments.filter((d) =>
    ["offered", "accepted", "assigned", "saha_accepted", "in_progress"].includes(
      String(d.assignment_status || d.booking_status || "").toLowerCase()
    )
  );
  const completedDeployments = deployments.filter(
    (d) => String(d.booking_status || "").toLowerCase() === "completed"
  );

  const paidSettlementsInr = settlements
    .filter((s) => s.status === "paid")
    .reduce((acc, s) => acc + Number(s.net_settlement_inr || 0), 0);

  // City breakdown across registered Sahas
  const cityCounts = affiliations.reduce<Record<string, number>>((acc, a) => {
    const city = a.saha_profiles?.city || "Unspecified";
    acc[city] = (acc[city] || 0) + 1;
    return acc;
  }, {});
  const cityEntries = Object.entries(cityCounts).sort((a, b) => b[1] - a[1]);

  // Compliance checks -> actionable pending actions
  const pendingDocs = documents.filter((d) => d.verification_status === "pending");
  const expiringDocs = documents.filter((d) => {
    if (!d.expires_at) return false;
    const daysLeft = (new Date(d.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return daysLeft >= 0 && daysLeft <= 30;
  });

  const trainedSahaCount = new Set(
    trainingRows.filter((t) => t.status === "completed").map((t) => t.attendant_id)
  ).size;

  const pendingActions: Array<{ title: string; detail: string; tab: PartnerNavId; urgent?: boolean }> = [];
  if (!org?.registration_number || !org?.address) {
    pendingActions.push({
      title: "Complete Organisation Profile",
      detail: "Add registration number, authorised signatory, and HQ address before verification.",
      tab: "org_profile",
      urgent: true,
    });
  }
  if (org?.verification_status !== "verified" && documents.length === 0) {
    pendingActions.push({
      title: "Upload Organisation Verification Documents",
      detail: "Submit registration certificate and MoU documents for LifeSakhi Admin review.",
      tab: "verification",
      urgent: true,
    });
  }
  if (awaitingReqCount > 0) {
    pendingActions.push({
      title: `${awaitingReqCount} Service Request${awaitingReqCount > 1 ? "s" : ""} Awaiting Response`,
      detail: "Review schedule criteria and accept, decline with reason, or propose verified Sahas.",
      tab: "requests",
      urgent: true,
    });
  }
  if (pendingVerifySahas.length > 0) {
    pendingActions.push({
      title: `${pendingVerifySahas.length} Affiliated Saha Profile${pendingVerifySahas.length > 1 ? "s" : ""} Pending Verification`,
      detail: "Ensure identity, address, and qualification documents are attached for Admin approval.",
      tab: "saha_directory",
    });
  }
  if (expiringDocs.length > 0) {
    pendingActions.push({
      title: `${expiringDocs.length} Compliance Document${expiringDocs.length > 1 ? "s" : ""} Expiring Within 30 Days`,
      detail: "Upload renewed document versions to keep workforce eligibility uninterrupted.",
      tab: "verification",
    });
  }

  const profileStepsDone = [
    Boolean(org?.name && org?.email),
    Boolean(org?.registration_number && org?.address),
    documents.length > 0,
    org?.verification_status === "verified",
  ].filter(Boolean).length;

  return (
    <div className="space-y-6">
      {/* 1. Dynamic Organisation Welcome Banner */}
      <section className="rounded-3xl bg-[#1F4E46] text-[#FAF7F2] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-sm">
        <div className="space-y-2.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-[#D9A94D]">
            <Sparkles className="size-3.5" /> LifeSakhi Partner Operations
            <PartnerStatusBadge status={org?.verification_status || "pending"} />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">
            Namaste, {org?.name || "Partner Organisation"}
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
            Representative: <strong className="text-white">{repName}</strong> ·{" "}
            {branches.length > 0
              ? `${branches.length} branch${branches.length > 1 ? "es" : ""} active`
              : org?.city || "South India Network"}{" "}
            · Onboarding Checklist {profileStepsDone}/4 complete.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate("register_saha")}
            className="inline-flex items-center gap-2 rounded-full bg-[#C46A4E] hover:bg-[#ad593f] text-white px-5 py-2.5 text-xs font-semibold shadow-sm"
          >
            <UserPlus className="size-4" /> Register a Saha
          </button>
          <button
            type="button"
            onClick={() => onNavigate("requests")}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 hover:bg-white/20 text-white px-4 py-2.5 text-xs font-semibold"
          >
            <Send className="size-4" /> View Service Requests
          </button>
          <button
            type="button"
            onClick={() => onNavigate("saha_directory")}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 hover:bg-white/20 text-white px-4 py-2.5 text-xs font-semibold"
          >
            <Users className="size-4" /> Manage Workforce
          </button>
        </div>
      </section>

      {/* 2. Prioritised 5-Metric Executive KPI Strip (Click-to-drill-down) */}
      <section aria-label="Organisation KPIs" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <button
          type="button"
          onClick={() => onNavigate("saha_directory")}
          className="card-soft p-4 text-left hover:border-[#1F4E46]/45 transition-colors"
        >
          <div className="text-[11px] font-semibold text-[#5B6864] flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-[#1F4E46]" /> Verified Sahas
          </div>
          <div className="font-display text-2xl font-bold text-[#1F2B28] mt-1">
            {verifiedSahas.length}{" "}
            <span className="text-xs font-sans font-normal text-[#5B6864]">/ {registeredCount} reg.</span>
          </div>
          <span className="text-[10px] text-[#5B6864]">Admin-verified only</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("availability")}
          className="card-soft p-4 text-left hover:border-[#1F4E46]/45 transition-colors"
        >
          <div className="text-[11px] font-semibold text-[#5B6864] flex items-center gap-1.5">
            <CalendarClock className="size-3.5 text-[#C46A4E]" /> Available Sahas
          </div>
          <div className="font-display text-2xl font-bold text-[#1F2B28] mt-1">{availableSahas.length}</div>
          <span className="text-[10px] text-[#5B6864]">Ready for deployment</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("requests")}
          className="card-soft p-4 text-left border-[#C46A4E]/40 hover:border-[#C46A4E] transition-colors"
        >
          <div className="text-[11px] font-semibold text-[#C46A4E] flex items-center gap-1.5">
            <Send className="size-3.5" /> Requests Awaiting Response
          </div>
          <div className="font-display text-2xl font-bold text-[#1F2B28] mt-1">{awaitingReqCount}</div>
          <span className="text-[10px] text-[#5B6864]">{workforceRequests.length} open shared requests</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("deployments")}
          className="card-soft p-4 text-left hover:border-[#1F4E46]/45 transition-colors"
        >
          <div className="text-[11px] font-semibold text-[#5B6864] flex items-center gap-1.5">
            <Briefcase className="size-3.5 text-[#5B3758]" /> Active Deployments
          </div>
          <div className="font-display text-2xl font-bold text-[#1F2B28] mt-1">{activeDeployments.length}</div>
          <span className="text-[10px] text-[#5B6864]">{completedDeployments.length} completed</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("settlements")}
          className="card-soft p-4 text-left col-span-2 sm:col-span-1 hover:border-[#1F4E46]/45 transition-colors"
        >
          <div className="text-[11px] font-semibold text-[#5B6864] flex items-center gap-1.5">
            <IndianRupee className="size-3.5 text-emerald-700" /> Paid Settlements
          </div>
          <div className="font-display text-2xl font-bold text-[#1F2B28] mt-1">
            ₹{paidSettlementsInr.toLocaleString("en-IN")}
          </div>
          <span className="text-[10px] text-[#5B6864]">{settlements.length} statement(s)</span>
        </button>
      </section>

      {/* 3. Pending Actions + Incoming Service Requests */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 card-soft p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1F2B28] flex items-center gap-2">
              <AlertCircle className="size-4.5 text-[#C46A4E]" /> Action Queue ({pendingActions.length})
            </h2>
          </div>
          {pendingActions.length === 0 ? (
            <div className="rounded-2xl bg-[#E8F1EE] p-4 text-xs text-[#1F4E46] flex items-start gap-2">
              <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
              <span>Your organisation profile, compliance docs, and requests are up to date.</span>
            </div>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {pendingActions.map((act, i) => (
                <li
                  key={i}
                  className={`rounded-2xl border p-3.5 flex items-start justify-between gap-3 ${
                    act.urgent ? "border-[#C46A4E]/35 bg-[#FAF7F2]" : "border-[#E8E2D9] bg-white"
                  }`}
                >
                  <div className="space-y-1">
                    <p className="font-semibold text-[#1F2B28]">{act.title}</p>
                    <p className="text-[#5B6864] leading-snug">{act.detail}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(act.tab)}
                    className="rounded-full bg-[#1F4E46] text-white px-3 py-1.5 font-semibold shrink-0 inline-flex items-center gap-1"
                  >
                    Resolve <ArrowRight className="size-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-7 card-soft p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1F2B28]">
              Recent Service Requests Shared With You
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("requests")}
              className="text-xs font-semibold text-[#1F4E46] hover:underline"
            >
              View All ({workforceRequests.length}) &rarr;
            </button>
          </div>
          {workforceRequests.length === 0 ? (
            <PartnerEmptyState
              icon={<Send className="size-6" />}
              title="No open requests right now"
              description="When LifeSakhi Operations requests verified Sahas in your city clusters, they will appear here for response and workforce proposal."
            />
          ) : (
            <div className="space-y-2.5 text-xs">
              {workforceRequests.slice(0, 4).map((req) => {
                const resp = requestResponses.find((r) => r.workforce_request_id === req.id);
                return (
                  <div
                    key={req.id}
                    className="rounded-2xl border border-[#E8E2D9] bg-[#FAF7F2] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-[#1F4E46]">{req.request_code}</span>
                        <PartnerStatusBadge status={resp?.response_status || req.status} />
                        <span className="font-semibold text-[#1F2B28]">{req.required_headcount} Saha(s)</span>
                      </div>
                      <p className="text-[#5B6864] flex flex-wrap gap-x-3">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3" /> {req.city}
                        </span>
                        <span>Start: {req.needed_from}</span>
                        <span>Shift: {req.shift_slot}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate("requests")}
                      className="rounded-full bg-[#1F4E46] text-white px-4 py-1.5 font-semibold shrink-0"
                    >
                      Respond / Propose
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* 4. Workforce Availability Breakdown + Organisation Contribution / Impact */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 card-soft p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1F2B28] flex items-center gap-2">
              <BarChart3 className="size-4.5 text-[#1F4E46]" /> Workforce Availability Breakdown
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("saha_directory")}
              className="text-xs font-semibold text-[#1F4E46] hover:underline"
            >
              Directory &rarr;
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl bg-[#FAF7F2] border border-[#E8E2D9] p-3">
              <span className="text-[#5B6864] block">Registered</span>
              <span className="font-display text-lg font-bold">{registeredCount}</span>
            </div>
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
              <span className="text-emerald-800 block">Verified</span>
              <span className="font-display text-lg font-bold text-emerald-900">{verifiedSahas.length}</span>
            </div>
            <div className="rounded-xl bg-[#E8F1EE] p-3">
              <span className="text-[#1F4E46] block">Available Now</span>
              <span className="font-display text-lg font-bold text-[#1F4E46]">{availableSahas.length}</span>
            </div>
            <div className="rounded-xl bg-[#F3E4E8] p-3">
              <span className="text-[#5B3758] block">Currently Deployed</span>
              <span className="font-display text-lg font-bold text-[#5B3758]">{deployedSahas.length}</span>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
              <span className="text-amber-800 block">Awaiting Verify</span>
              <span className="font-display text-lg font-bold text-amber-900">{pendingVerifySahas.length}</span>
            </div>
            <div className="rounded-xl bg-stone-50 border border-stone-200 p-3">
              <span className="text-stone-700 block">Docs Pending</span>
              <span className="font-display text-lg font-bold">{pendingDocs.length}</span>
            </div>
          </div>

          {cityEntries.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[#F2ECE4]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#5B6864]">Workforce by City</p>
              <div className="space-y-1.5 text-xs">
                {cityEntries.map(([city, count]) => (
                  <div key={city} className="flex items-center justify-between">
                    <span className="font-medium text-[#1F2B28]">{city}</span>
                    <span className="font-bold text-[#1F4E46]">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="lg:col-span-6 card-soft p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1F2B28] flex items-center gap-2">
              <Award className="size-4.5 text-[#5B3758]" /> Social Impact &amp; Performance
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("analytics")}
              className="text-xs font-semibold text-[#1F4E46] hover:underline"
            >
              Full Analytics &rarr;
            </button>
          </div>
          <p className="text-xs text-[#5B6864]">
            Verified metrics distinctly separate registration, training, credential approval, and actual assignment completion.
          </p>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-2xl bg-[#FAF7F2] p-3.5 border border-[#E8E2D9]">
              <span className="text-[#5B6864] flex items-center gap-1"><Users className="size-3.5" /> Women Onboarded</span>
              <span className="font-display text-xl font-bold mt-1 block">{registeredCount}</span>
            </div>
            <div className="rounded-2xl bg-[#FAF7F2] p-3.5 border border-[#E8E2D9]">
              <span className="text-[#5B6864] flex items-center gap-1"><Activity className="size-3.5" /> Professionals Trained</span>
              <span className="font-display text-xl font-bold mt-1 block">{trainedSahaCount}</span>
            </div>
            <div className="rounded-2xl bg-[#FAF7F2] p-3.5 border border-[#E8E2D9]">
              <span className="text-[#5B6864] flex items-center gap-1"><Send className="size-3.5" /> Workforce Proposals</span>
              <span className="font-display text-xl font-bold mt-1 block">{submissions.length}</span>
            </div>
            <div className="rounded-2xl bg-[#FAF7F2] p-3.5 border border-[#E8E2D9]">
              <span className="text-[#5B6864] flex items-center gap-1"><FileWarning className="size-3.5" /> Requests Accepted</span>
              <span className="font-display text-xl font-bold mt-1 block">{acceptedReqCount}</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
