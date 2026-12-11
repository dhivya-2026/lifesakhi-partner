import { useMemo, useState } from "react";
import {
  Award,
  BarChart3,
  Bell,
  CheckCheck,
  Download,
  IndianRupee,
  KeyRound,
  LifeBuoy,
  ShieldCheck,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { PartnerEmptyState, PartnerStatusBadge } from "./PartnerUi";

export function AnalyticsAndReportsModule({
  affiliations,
  trainingRows,
  workforceRequests,
  requestResponses,
  deployments,
  settlements,
}: {
  affiliations: any[];
  trainingRows: any[];
  workforceRequests: any[];
  requestResponses: any[];
  deployments: any[];
  settlements: any[];
}) {
  const [daysFilter, setDaysFilter] = useState<"all" | "30" | "90">("all");

  const inRange = (iso?: string) => {
    if (daysFilter === "all" || !iso) return true;
    const ms = Date.now() - new Date(iso).getTime();
    return ms <= Number(daysFilter) * 24 * 60 * 60 * 1000;
  };

  const filteredDeployments = deployments.filter((d) => inRange(d.assigned_at));
  const verifiedCount = affiliations.filter((a) => a.saha_profiles?.verification_status === "verified").length;
  const availableCount = affiliations.filter((a) => a.saha_profiles?.availability_status === "available").length;
  const trainedCount = new Set(trainingRows.filter((t) => t.status === "completed").map((t) => t.attendant_id)).size;
  const completedDeployments = filteredDeployments.filter((d) => d.booking_status === "completed").length;
  const acceptedReqs = requestResponses.filter((r) => r.response_status === "accepted").length;
  const declinedReqs = requestResponses.filter((r) => r.response_status === "declined").length;
  const totalWithAttendance = filteredDeployments.filter((d) => Number(d.attendance_count || 0) > 0).length;
  const attendanceCompliancePct =
    filteredDeployments.length > 0 ? Math.round((totalWithAttendance / filteredDeployments.length) * 100) : 0;

  function downloadCsv(filename: string, headers: string[], rows: string[][]) {
    const content = [headers.join(","), ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\n");
    const blob = new Blob([content], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#5B3758]">Business Intelligence</span>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#1F2B28]">
            Analytics, Social Impact &amp; Privacy-Safe Reports
          </h2>
        </div>

        <select
          value={daysFilter}
          onChange={(e) => setDaysFilter(e.target.value as any)}
          className="h-10 rounded-full border border-[#D8CFC4] bg-white px-4 text-xs font-semibold"
        >
          <option value="all">All Time</option>
          <option value="30">Last 30 Days</option>
          <option value="90">Last 90 Days</option>
        </select>
      </div>

      {/* Workforce & Impact KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="card-soft p-5">
          <span className="text-[#5B6864] block">Women Onboarded</span>
          <span className="font-display text-2xl font-bold text-[#1F2B28] mt-1 block">{affiliations.length}</span>
          <span className="text-[11px] text-[#5B6864]">{verifiedCount} verified · {availableCount} available</span>
        </div>
        <div className="card-soft p-5">
          <span className="text-[#5B6864] block">Professionals Trained</span>
          <span className="font-display text-2xl font-bold text-[#1F4E46] mt-1 block">{trainedCount}</span>
          <span className="text-[11px] text-[#5B6864]">Distinct completed modules</span>
        </div>
        <div className="card-soft p-5">
          <span className="text-[#5B6864] block">Completed Deployments</span>
          <span className="font-display text-2xl font-bold text-[#5B3758] mt-1 block">{completedDeployments}</span>
          <span className="text-[11px] text-[#5B6864]">Of {filteredDeployments.length} assignments</span>
        </div>
        <div className="card-soft p-5">
          <span className="text-[#5B6864] block">Attendance Compliance</span>
          <span className="font-display text-2xl font-bold text-emerald-800 mt-1 block">{attendanceCompliancePct}%</span>
          <span className="text-[11px] text-[#5B6864]">Accepted: {acceptedReqs} · Declined: {declinedReqs}</span>
        </div>
      </div>

      {/* Authorised Report Exports */}
      <section className="card-soft p-6 space-y-4 text-xs">
        <div className="flex items-center gap-2 font-display text-lg font-semibold text-[#1F2B28]">
          <BarChart3 className="size-4.5 text-[#1F4E46]" /> Export Privacy-Protected CSV Statements
        </div>
        <p className="text-[#5B6864]">
          Exports include operational metrics only and automatically redact personal phone numbers and identity numbers.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                "lifesakhi_partner_workforce.csv",
                ["Saha ID", "Name", "City", "Qualifications", "Verification", "Availability"],
                affiliations.map((a) => [
                  a.attendant_id,
                  a.saha_profiles?.full_name || "",
                  a.saha_profiles?.city || "",
                  a.saha_profiles?.qualifications || "",
                  a.saha_profiles?.verification_status || "pending",
                  a.saha_profiles?.availability_status || "unknown",
                ])
              )
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-[#1F4E46] text-white px-4 py-2 font-semibold"
          >
            <Download className="size-3.5" /> Workforce Directory CSV
          </button>

          <button
            type="button"
            onClick={() =>
              downloadCsv(
                "lifesakhi_partner_deployments.csv",
                ["Assignment ID", "Booking ID", "Saha Name", "Service", "City", "Start Date", "Status"],
                filteredDeployments.map((d) => [
                  d.assignment_id,
                  d.booking_id,
                  d.saha_name,
                  d.service_category,
                  d.city,
                  d.start_date,
                  d.assignment_status,
                ])
              )
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CFC4] bg-white px-4 py-2 font-semibold text-[#1F2B28]"
          >
            <Download className="size-3.5" /> Deployments CSV
          </button>

          <button
            type="button"
            onClick={() =>
              downloadCsv(
                "lifesakhi_partner_settlements.csv",
                ["Settlement Code", "Period", "Assignments", "Gross INR", "Net INR", "Status"],
                settlements.map((s) => [
                  s.settlement_code,
                  s.period_label,
                  s.total_assignments,
                  s.gross_payable_inr,
                  s.net_settlement_inr,
                  s.status,
                ])
              )
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CFC4] bg-white px-4 py-2 font-semibold text-[#1F2B28]"
          >
            <Download className="size-3.5" /> Financial Settlements CSV
          </button>
        </div>
      </section>
    </div>
  );
}

export function SettlementsModule({ settlements }: { settlements: any[] }) {
  const [statusFilter, setStatusFilter] = useState("all");
  const filtered = settlements.filter((s) => statusFilter === "all" || s.status === statusFilter);

  const sumBy = (status: string) =>
    settlements
      .filter((s) => s.status === status)
      .reduce((acc, s) => acc + Number(s.net_settlement_inr || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#5B3758]">Partner Finance</span>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#1F2B28]">
            Earnings &amp; Settlement Statements
          </h2>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-full border border-[#D8CFC4] bg-white px-4 text-xs font-semibold"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending / Estimated</option>
          <option value="approved">Approved</option>
          <option value="paid">Paid</option>
          <option value="disputed">Disputed</option>
        </select>
      </div>

      <div className="grid sm:grid-cols-4 gap-4 text-xs">
        <div className="card-soft p-4">
          <span className="text-[#5B6864] block">Pending Verification</span>
          <span className="font-display text-xl font-bold mt-1 block">₹{sumBy("pending").toLocaleString("en-IN")}</span>
        </div>
        <div className="card-soft p-4">
          <span className="text-[#1F4E46] block">Approved Payable</span>
          <span className="font-display text-xl font-bold text-[#1F4E46] mt-1 block">₹{sumBy("approved").toLocaleString("en-IN")}</span>
        </div>
        <div className="card-soft p-4 bg-emerald-50 border-emerald-200">
          <span className="text-emerald-800 block">Settled / Paid</span>
          <span className="font-display text-xl font-bold text-emerald-900 mt-1 block">₹{sumBy("paid").toLocaleString("en-IN")}</span>
        </div>
        <div className="card-soft p-4">
          <span className="text-red-700 block">Disputed</span>
          <span className="font-display text-xl font-bold text-red-700 mt-1 block">₹{sumBy("disputed").toLocaleString("en-IN")}</span>
        </div>
      </div>

      <section className="card-soft p-6 overflow-x-auto text-xs">
        {filtered.length === 0 ? (
          <PartnerEmptyState
            icon={<IndianRupee className="size-6" />}
            title="No settlements matching filter"
            description="Partner settlement statements appear cleanly as partner-supplied assignments complete and reconcile."
          />
        ) : (
          <table className="w-full text-left">
            <thead className="border-b border-[#E8E2D9] text-[#5B6864]">
              <tr><th className="py-2.5">Code</th><th>Period</th><th>Assignments</th><th>Gross</th><th>Net Payable</th><th>Status</th><th>Ref</th></tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} className="border-b border-[#F2ECE4]">
                  <td className="py-3 font-mono font-bold text-[#1F4E46]">{s.settlement_code}</td>
                  <td>{s.period_label}</td>
                  <td>{s.total_assignments}</td>
                  <td>₹{Number(s.gross_payable_inr || 0).toLocaleString("en-IN")}</td>
                  <td className="font-bold">₹{Number(s.net_settlement_inr || 0).toLocaleString("en-IN")}</td>
                  <td><PartnerStatusBadge status={s.status} /></td>
                  <td className="font-mono text-[#5B6864]">{s.reference_number || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

export function PartnerNotificationsModule({
  profileId,
  notifications,
  onRefresh,
  onMsg,
}: {
  profileId: string;
  notifications: any[];
  onRefresh: () => Promise<void>;
  onMsg: (msg: string) => void;
}) {
  async function markAllRead() {
    if (!supabase || !profileId) return;
    await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("recipient_profile_id", profileId)
      .is("read_at", null);
    onMsg("All partner notifications marked read.");
    await onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#5B3758]">Operational Alerts</span>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#1F2B28]">
            Partner Notification Centre ({notifications.length})
          </h2>
        </div>
        {notifications.some((n) => !n.read_at) && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CFC4] bg-white px-4 py-2 text-xs font-semibold text-[#1F4E46]"
          >
            <CheckCheck className="size-4" /> Mark All Read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <PartnerEmptyState
          icon={<Bell className="size-6" />}
          title="All caught up"
          description="Alerts for Organisation Verification, Saha Credential Approvals, Service Requests, Deployments, and Settlements appear here."
        />
      ) : (
        <div className="space-y-2.5 text-xs">
          {notifications.map((n) => (
            <div key={n.id} className="card-soft p-4 flex justify-between items-start gap-3">
              <div>
                <p className="font-semibold text-sm text-[#1F2B28]">{n.title}</p>
                <p className="text-[#5B6864] mt-0.5">{n.body}</p>
              </div>
              <span className="text-[11px] text-[#5B6864] shrink-0">
                {new Date(n.created_at).toLocaleDateString("en-IN")}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PartnerSupportAndSettingsModule({
  view,
  profileId,
  userEmail,
  tickets,
  onOpenPasswordModal,
  onRefresh,
  onMsg,
}: {
  view: "support" | "settings";
  profileId: string;
  userEmail: string;
  tickets: any[];
  onOpenPasswordModal: () => void;
  onRefresh: () => Promise<void>;
  onMsg: (msg: string) => void;
}) {
  const [form, setForm] = useState({ category: "organisation_verification", subject: "", description: "" });
  const [submitting, setSubmitting] = useState(false);

  async function submitTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !profileId) return;
    setSubmitting(true);
    try {
      const code = `PTK-${Date.now().toString(36).toUpperCase()}`;
      const { error } = await supabase.from("support_tickets").insert({
        ticket_code: code,
        profile_id: profileId,
        subject: `[${form.category}] ${form.subject.trim()}`,
        description: form.description.trim(),
      });
      if (error) onMsg(`Support note: ${error.message}`);
      else {
        onMsg(`Partner support ticket ${code} logged with LifeSakhi Partner Desk.`);
        setForm({ category: "organisation_verification", subject: "", description: "" });
        await onRefresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (view === "settings") {
    return (
      <div className="space-y-6 max-w-xl">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#5B3758]">Account Security</span>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#1F2B28]">Partner Account Settings</h2>
        </div>
        <section className="card-soft p-6 space-y-4 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#1F4E46]">
            <ShieldCheck className="size-4.5" /> Signed in as {userEmail}
          </div>
          <p className="text-[#5B6864]">
            Password changes take effect immediately across your representative session without altering organisation data.
          </p>
          <button
            type="button"
            onClick={onOpenPasswordModal}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#1F4E46] text-white px-5 py-2.5 font-semibold"
          >
            <KeyRound className="size-4" /> Change Password
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-[#5B3758]">Partner Operations Help Desk</span>
        <h2 className="mt-1 font-display text-2xl font-semibold text-[#1F2B28]">Partner Support &amp; Announcements</h2>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 text-xs">
        <form onSubmit={submitTicket} className="lg:col-span-5 card-soft p-6 space-y-3">
          <h3 className="font-display text-lg font-semibold flex items-center gap-2">
            <LifeBuoy className="size-4 text-[#C46A4E]" /> Raise Support Request
          </h3>
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white">
            <option value="organisation_verification">Organisation Verification</option>
            <option value="saha_registration">Saha Registration</option>
            <option value="document_verification">Document Verification</option>
            <option value="service_request">Service Request</option>
            <option value="workforce_deployment">Workforce Deployment</option>
            <option value="payments">Payments &amp; Settlements</option>
            <option value="general">General Collaboration</option>
          </select>
          <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Subject *" className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3" />
          <textarea required rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Describe request, Saha ID, or settlement code..." className="w-full rounded-xl border border-[#D8CFC4] p-3" />
          <button type="submit" disabled={submitting} className="w-full h-10 rounded-full bg-[#1F4E46] text-white font-semibold">
            {submitting ? "Submitting..." : "Submit Support Ticket"}
          </button>
        </form>

        <section className="lg:col-span-7 card-soft p-6 space-y-3">
          <h3 className="font-display text-lg font-semibold">Your Support History ({tickets.length})</h3>
          {tickets.length === 0 ? (
            <PartnerEmptyState
              icon={<Award className="size-6" />}
              title="No support tickets logged"
              description="Need verification expedition, settlement clarification, or replacement coordination? Log a ticket on the left."
            />
          ) : (
            <div className="space-y-2.5">
              {tickets.map((t) => (
                <div key={t.id} className="rounded-2xl border border-[#E8E2D9] bg-[#FAF7F2] p-4 flex justify-between items-start gap-3">
                  <div>
                    <p className="font-mono font-bold text-[#1F4E46]">{t.ticket_code}</p>
                    <p className="font-semibold text-[#1F2B28] mt-0.5">{t.subject}</p>
                    <p className="text-[#5B6864] mt-0.5">{t.description}</p>
                  </div>
                  <PartnerStatusBadge status={t.status} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
