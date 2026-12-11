import { useMemo, useState } from "react";
import {
  Activity,
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  PlusCircle,
  Send,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { PartnerEmptyState, PartnerStatusBadge } from "./PartnerUi";

export function ServiceRequestsModule({
  orgId,
  userId,
  workforceRequests,
  requestResponses,
  submissions,
  affiliations,
  referrals,
  bulkRequests,
  canRespond,
  onRefresh,
  onMsg,
}: {
  orgId: string;
  userId: string;
  workforceRequests: any[];
  requestResponses: any[];
  submissions: any[];
  affiliations: any[];
  referrals: any[];
  bulkRequests: any[];
  canRespond: boolean;
  onRefresh: () => Promise<void>;
  onMsg: (msg: string) => void;
}) {
  const [subView, setSubView] = useState<"admin_requests" | "institutional" | "referrals">("admin_requests");
  const [reqFilter, setReqFilter] = useState("all");
  const [detailReq, setDetailReq] = useState<any | null>(null);
  const [declineTarget, setDeclineTarget] = useState<any | null>(null);
  const [declineReason, setDeclineReason] = useState("");
  const [nominationByReq, setNominationByReq] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const [bulkForm, setBulkForm] = useState({
    request_type: "hospital_staffing",
    service_category: "Hospital Bedside Assistance",
    city: "Bengaluru",
    headcount: 5,
    start_date: "",
    notes: "",
  });
  const [refForm, setRefForm] = useState({
    referral_type: "saha_candidate",
    candidate_name: "",
    candidate_phone: "",
    city: "Bengaluru",
    notes: "",
  });

  const respByReq = useMemo(
    () => new Map(requestResponses.map((r) => [r.workforce_request_id, r])),
    [requestResponses]
  );

  const filteredRequests = useMemo(() => {
    return workforceRequests.filter((wr) => {
      const resp = respByReq.get(wr.id)?.response_status;
      if (reqFilter === "all") return true;
      if (reqFilter === "awaiting_response") return !resp && wr.status === "open";
      if (reqFilter === "accepted") return resp === "accepted";
      if (reqFilter === "declined") return resp === "declined";
      if (reqFilter === "proposed") return submissions.some((s) => s.workforce_request_id === wr.id);
      return wr.status === reqFilter;
    });
  }, [workforceRequests, respByReq, submissions, reqFilter]);

  async function acceptRequest(reqId: string) {
    if (!supabase || !canRespond) return;
    setBusyId(reqId);
    try {
      const { error } = await supabase.rpc("respond_to_partner_workforce_request", {
        p_request_id: reqId,
        p_decision: "accepted",
        p_reason: null,
      });
      if (error) onMsg(`Accept note: ${error.message}`);
      else {
        onMsg("Workforce request accepted. Propose your eligible verified Sahas next.");
        await onRefresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function submitDecline(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !declineTarget || declineReason.trim().length < 3) return;
    setBusyId(declineTarget.id);
    try {
      const { error } = await supabase.rpc("respond_to_partner_workforce_request", {
        p_request_id: declineTarget.id,
        p_decision: "declined",
        p_reason: declineReason.trim(),
      });
      if (error) onMsg(`Decline note: ${error.message}`);
      else {
        onMsg(`Request ${declineTarget.request_code} declined with recorded reason.`);
        setDeclineTarget(null);
        setDeclineReason("");
        await onRefresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function proposeCandidate(reqId: string) {
    const attendantId = nominationByReq[reqId];
    if (!supabase || !attendantId) {
      onMsg("Select one of your affiliated Sahas first.");
      return;
    }
    setBusyId(reqId);
    try {
      const { error } = await supabase.rpc("propose_partner_workforce_candidate", {
        p_request_id: reqId,
        p_attendant_id: attendantId,
        p_proposed_shift: null,
        p_notes: null,
      });
      if (error) onMsg(`Proposal validation note: ${error.message}`);
      else {
        onMsg(`Candidate ${attendantId} proposed cleanly to LifeSakhi Admin.`);
        await onRefresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleBulkSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !orgId) return;
    const requestCode = `INST-${Date.now().toString(36).toUpperCase()}`;
    const { error } = await supabase.from("institutional_requests").insert({
      request_code: requestCode,
      organisation_id: orgId,
      submitted_by: userId || null,
      request_type: bulkForm.request_type,
      service_category: bulkForm.service_category,
      city: bulkForm.city,
      headcount: Number(bulkForm.headcount) || 1,
      start_date: bulkForm.start_date || null,
      notes: bulkForm.notes || null,
      status: "submitted",
    });
    if (error) onMsg(`Bulk request note: ${error.message}`);
    else {
      onMsg(`Institutional collaboration request ${requestCode} logged.`);
      setBulkForm({ ...bulkForm, start_date: "", notes: "" });
      await onRefresh();
    }
  }

  async function handleReferralSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !orgId) return;
    const referralCode = `LS-REF-${Math.floor(10000 + Math.random() * 90000)}`;
    const { error } = await supabase.from("partner_referrals").insert({
      referral_code: referralCode,
      organisation_id: orgId,
      referred_by: userId || null,
      referral_type: refForm.referral_type,
      candidate_name: refForm.candidate_name,
      candidate_phone: refForm.candidate_phone,
      city: refForm.city,
      notes: refForm.notes,
      status: "submitted",
    });
    if (error) onMsg(`Referral note: ${error.message}`);
    else {
      onMsg(`Referral ${referralCode} submitted to LifeSakhi Desk.`);
      setRefForm({ referral_type: "saha_candidate", candidate_name: "", candidate_phone: "", city: "Bengaluru", notes: "" });
      await onRefresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#5B3758]">
            Collaboration Desk
          </span>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#1F2B28]">
            Service Requests &amp; Institutional Collaboration
          </h2>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          {[
            { id: "admin_requests", label: `Admin Requests (${workforceRequests.length})` },
            { id: "institutional", label: `Institutional Bulk (${bulkRequests.length})` },
            { id: "referrals", label: `Referrals (${referrals.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubView(t.id as any)}
              className={`rounded-full px-4 py-2 font-semibold border ${
                subView === t.id ? "bg-[#1F4E46] text-white border-[#1F4E46]" : "bg-white border-[#D8CFC4]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {subView === "admin_requests" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5 text-xs">
            {[
              { id: "all", label: "All" },
              { id: "awaiting_response", label: "Awaiting Response" },
              { id: "accepted", label: "Accepted" },
              { id: "declined", label: "Declined" },
              { id: "proposed", label: "Workforce Proposed" },
              { id: "partially_filled", label: "Partially Fulfilled" },
              { id: "fulfilled", label: "Fulfilled" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setReqFilter(f.id)}
                className={`rounded-full px-3 py-1.5 font-semibold border ${
                  reqFilter === f.id ? "bg-[#1F4E46] text-white border-[#1F4E46]" : "bg-white border-[#D8CFC4]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredRequests.length === 0 ? (
            <PartnerEmptyState
              icon={<Send className="size-6" />}
              title="No requests matching filter"
              description="Requests shared by LifeSakhi Operations appear here for eligibility verification and candidate nomination."
            />
          ) : (
            <div className="space-y-3 text-xs">
              {filteredRequests.map((wr) => {
                const resp = respByReq.get(wr.id);
                const mySubs = submissions.filter((s) => s.workforce_request_id === wr.id);
                return (
                  <article key={wr.id} className="card-soft p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-[#1F4E46]">{wr.request_code}</span>
                        <PartnerStatusBadge status={resp?.response_status || wr.status} />
                        {wr.requires_clinical_qualification && (
                          <span className="rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-[10px] font-bold">
                            Nursing Credentials Required
                          </span>
                        )}
                      </div>
                      <p className="font-display text-base font-semibold text-[#1F2B28]">
                        {wr.required_headcount} Saha(s) · {wr.city} · {wr.shift_slot} Shift
                      </p>
                      <p className="text-[#5B6864]">
                        Start: {wr.needed_from} {wr.needed_until ? `to ${wr.needed_until}` : ""} · Skill:{" "}
                        {wr.required_skill || wr.service_id || "General Care"} · Proposed: {mySubs.length}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailReq(wr)}
                        className="rounded-full border border-[#D8CFC4] bg-white px-3.5 py-1.5 font-semibold inline-flex items-center gap-1"
                      >
                        <Eye className="size-3.5" /> Details
                      </button>

                      {canRespond && !resp && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === wr.id}
                            onClick={() => acceptRequest(wr.id)}
                            className="rounded-full bg-emerald-700 text-white px-3.5 py-1.5 font-semibold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="size-3.5" /> Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeclineTarget(wr)}
                            className="rounded-full border border-red-200 text-red-700 px-3.5 py-1.5 font-semibold inline-flex items-center gap-1"
                          >
                            <XCircle className="size-3.5" /> Decline
                          </button>
                        </>
                      )}

                      {canRespond && resp?.response_status !== "declined" && (
                        <div className="flex items-center gap-1.5">
                          <select
                            value={nominationByReq[wr.id] || ""}
                            onChange={(e) => setNominationByReq((prev) => ({ ...prev, [wr.id]: e.target.value }))}
                            className="h-9 rounded-full border border-[#D8CFC4] px-3 bg-white"
                          >
                            <option value="">Propose Saha...</option>
                            {affiliations.map((a) => (
                              <option key={a.attendant_id} value={a.attendant_id}>
                                {a.saha_profiles?.full_name} ({a.saha_profiles?.verification_status})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={busyId === wr.id}
                            onClick={() => proposeCandidate(wr.id)}
                            className="rounded-full bg-[#1F4E46] text-white px-4 h-9 font-semibold"
                          >
                            Propose
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subView === "institutional" && (
        <div className="grid lg:grid-cols-12 gap-6 text-xs">
          <form onSubmit={handleBulkSubmit} className="lg:col-span-5 card-soft p-6 space-y-3">
            <h3 className="font-display text-lg font-semibold flex items-center gap-2">
              <Building2 className="size-4 text-[#1F4E46]" /> Submit Institutional Request
            </h3>
            <select value={bulkForm.request_type} onChange={(e) => setBulkForm({ ...bulkForm, request_type: e.target.value })} className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white">
              <option value="hospital_staffing">Hospital Ward Staffing</option>
              <option value="bulk_care">Bulk Care Deployment</option>
              <option value="shg_programme">SHG Training &amp; Livelihood</option>
              <option value="corporate_care">Corporate Employee Care</option>
              <option value="tech_pilot">Assisted Living Tech Pilot</option>
            </select>
            <input required value={bulkForm.service_category} onChange={(e) => setBulkForm({ ...bulkForm, service_category: e.target.value })} placeholder="Service / Programme Scope *" className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3" />
            <div className="grid grid-cols-2 gap-2.5">
              <input required value={bulkForm.city} onChange={(e) => setBulkForm({ ...bulkForm, city: e.target.value })} placeholder="City *" className="h-10 rounded-xl border border-[#D8CFC4] px-3" />
              <input type="number" min={1} value={bulkForm.headcount} onChange={(e) => setBulkForm({ ...bulkForm, headcount: Number(e.target.value) })} placeholder="Headcount" className="h-10 rounded-xl border border-[#D8CFC4] px-3" />
            </div>
            <input type="date" value={bulkForm.start_date} onChange={(e) => setBulkForm({ ...bulkForm, start_date: e.target.value })} className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3" />
            <textarea rows={2} value={bulkForm.notes} onChange={(e) => setBulkForm({ ...bulkForm, notes: e.target.value })} placeholder="Shift details, ward/campus notes..." className="w-full rounded-xl border border-[#D8CFC4] p-3" />
            <button type="submit" className="w-full h-10 rounded-full bg-[#1F4E46] text-white font-semibold">
              Submit Request
            </button>
          </form>
          <section className="lg:col-span-7 card-soft p-6 space-y-3 overflow-x-auto">
            <h3 className="font-display text-lg font-semibold">Submitted Institutional Requests</h3>
            {bulkRequests.length === 0 ? (
              <p className="text-[#5B6864]">No institutional requests submitted yet.</p>
            ) : (
              <table className="w-full text-left">
                <thead className="border-b border-[#E8E2D9] text-[#5B6864]">
                  <tr><th className="py-2">Code</th><th>Type</th><th>City</th><th>Headcount</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {bulkRequests.map((r) => (
                    <tr key={r.id} className="border-b border-[#F2ECE4]">
                      <td className="py-2.5 font-mono text-[#1F4E46]">{r.request_code}</td>
                      <td>{r.request_type}</td>
                      <td>{r.city}</td>
                      <td>{r.headcount}</td>
                      <td><PartnerStatusBadge status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}

      {subView === "referrals" && (
        <div className="grid lg:grid-cols-12 gap-6 text-xs">
          <form onSubmit={handleReferralSubmit} className="lg:col-span-5 card-soft p-6 space-y-3">
            <h3 className="font-display text-lg font-semibold flex items-center gap-2">
              <PlusCircle className="size-4 text-[#C46A4E]" /> Submit Partner Referral
            </h3>
            <select value={refForm.referral_type} onChange={(e) => setRefForm({ ...refForm, referral_type: e.target.value })} className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white">
              <option value="saha_candidate">Saha Caregiver Candidate</option>
              <option value="customer_care">Patient / Family Care Referral</option>
            </select>
            <input required value={refForm.candidate_name} onChange={(e) => setRefForm({ ...refForm, candidate_name: e.target.value })} placeholder="Candidate / Beneficiary Name *" className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3" />
            <input required value={refForm.candidate_phone} onChange={(e) => setRefForm({ ...refForm, candidate_phone: e.target.value })} placeholder="Phone *" className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3" />
            <input required value={refForm.city} onChange={(e) => setRefForm({ ...refForm, city: e.target.value })} placeholder="City *" className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3" />
            <input value={refForm.notes} onChange={(e) => setRefForm({ ...refForm, notes: e.target.value })} placeholder="Notes (Optional)" className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3" />
            <button type="submit" className="w-full h-10 rounded-full bg-[#C46A4E] text-white font-semibold">
              Submit Referral
            </button>
          </form>
          <section className="lg:col-span-7 card-soft p-6 space-y-3 overflow-x-auto">
            <h3 className="font-display text-lg font-semibold">Organisation Referrals ({referrals.length})</h3>
            {referrals.length === 0 ? (
              <p className="text-[#5B6864]">No referrals submitted yet.</p>
            ) : (
              <table className="w-full text-left">
                <thead className="border-b border-[#E8E2D9] text-[#5B6864]">
                  <tr><th className="py-2">Code</th><th>Name</th><th>Type</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {referrals.map((r) => (
                    <tr key={r.id} className="border-b border-[#F2ECE4]">
                      <td className="py-2.5 font-mono text-[#1F4E46]">{r.referral_code}</td>
                      <td className="font-medium">{r.candidate_name}</td>
                      <td>{r.referral_type}</td>
                      <td><PartnerStatusBadge status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}

      {/* Request Details Modal */}
      {detailReq && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-3xl border border-[#E8E2D9] max-w-lg w-full p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex justify-between items-center border-b border-[#F2ECE4] pb-3">
              <h3 className="font-display text-lg font-semibold">{detailReq.request_code}</h3>
              <button type="button" onClick={() => setDetailReq(null)}><X className="size-4" /></button>
            </div>
            <div className="space-y-1.5 text-[#1F2B28]">
              <p><strong>City / Shift:</strong> {detailReq.city} · {detailReq.shift_slot}</p>
              <p><strong>Schedule:</strong> {detailReq.needed_from} {detailReq.needed_until ? `– ${detailReq.needed_until}` : ""}</p>
              <p><strong>Required Headcount:</strong> {detailReq.required_headcount}</p>
              <p><strong>Required Skill / Service:</strong> {detailReq.required_skill || detailReq.service_id || "General"}</p>
              <p><strong>Clinical Credentials Mandatory:</strong> {detailReq.requires_clinical_qualification ? "Yes (GNM / B.Sc Nurse)" : "No"}</p>
              <p><strong>Instructions:</strong> {detailReq.description || "Coordinate with LifeSakhi Operations."}</p>
            </div>
          </div>
        </div>
      )}

      {/* Decline With Mandatory Reason Modal */}
      {declineTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form onSubmit={submitDecline} className="bg-white rounded-3xl border border-[#E8E2D9] max-w-md w-full p-6 space-y-4 shadow-2xl text-xs">
            <h3 className="font-display text-lg font-semibold text-[#1F2B28]">
              Decline {declineTarget.request_code}
            </h3>
            <p className="text-[#5B6864]">Provide a clear operational reason for declining this request:</p>
            <textarea
              required
              minLength={3}
              rows={3}
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
              placeholder="e.g., All qualified GNM nurses committed through next week..."
              className="w-full rounded-xl border border-[#D8CFC4] p-3"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeclineTarget(null)} className="rounded-full border border-[#D8CFC4] px-4 py-2 font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={busyId === declineTarget.id} className="rounded-full bg-red-700 text-white px-5 py-2 font-semibold">
                Confirm Decline
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function ProposalsAndDeploymentsModule({
  view,
  userId,
  profileId,
  submissions,
  deployments,
  requestResponses,
  onRefresh,
  onMsg,
}: {
  view: "proposals" | "deployments" | "activity";
  userId: string;
  profileId: string;
  submissions: any[];
  deployments: any[];
  requestResponses: any[];
  onRefresh: () => Promise<void>;
  onMsg: (msg: string) => void;
}) {
  const [issueDeployment, setIssueDeployment] = useState<any | null>(null);
  const [issueNote, setIssueNote] = useState("");

  async function reportReplacement(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !issueDeployment || !profileId) return;
    const { error } = await supabase.from("support_tickets").insert({
      ticket_code: `REP-${Date.now().toString(36).toUpperCase()}`,
      profile_id: profileId,
      booking_id: issueDeployment.booking_id,
      category: "saha_assignment",
      subject: `Partner Replacement / Unavailability — ${issueDeployment.attendant_id}`,
      description: issueNote.trim(),
    });
    if (error) onMsg(`Note could not be logged: ${error.message}`);
    else {
      onMsg("Unavailability / replacement notice logged with LifeSakhi Admin Desk.");
      setIssueDeployment(null);
      setIssueNote("");
      await onRefresh();
    }
  }

  if (view === "proposals") {
    return (
      <div className="space-y-6">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#5B3758]">Candidate Tracking</span>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#1F2B28]">
            Workforce Proposals ({submissions.length})
          </h2>
        </div>
        {submissions.length === 0 ? (
          <PartnerEmptyState
            icon={<ClipboardList className="size-6" />}
            title="No candidate proposals submitted yet"
            description="Accept an incoming LifeSakhi service request and propose your eligible verified Sahas."
          />
        ) : (
          <div className="card-soft p-5 overflow-x-auto text-xs">
            <table className="w-full text-left">
              <thead className="border-b border-[#E8E2D9] text-[#5B6864]">
                <tr><th className="py-2.5">Saha ID</th><th>Request</th><th>Submitted</th><th>Admin Review Status</th><th>Notes</th></tr>
              </thead>
              <tbody>
                {submissions.map((s) => (
                  <tr key={s.id} className="border-b border-[#F2ECE4]">
                    <td className="py-3 font-mono font-bold text-[#1F4E46]">{s.attendant_id}</td>
                    <td className="font-mono">{String(s.workforce_request_id).slice(0, 8)}</td>
                    <td>{new Date(s.created_at).toLocaleDateString("en-IN")}</td>
                    <td><PartnerStatusBadge status={s.review_status} /></td>
                    <td className="text-[#5B6864]">{s.eligibility_notes || s.notes || "Pending Admin review"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  if (view === "deployments") {
    return (
      <div className="space-y-6">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#5B3758]">Shared Backend Operations</span>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#1F2B28]">
            Deployments &amp; Assignments ({deployments.length})
          </h2>
          <p className="mt-1 text-xs text-[#5B6864]">
            Live assignments confirmed by LifeSakhi Admin. Customer personal &amp; medical contact details remain privacy-protected.
          </p>
        </div>

        {deployments.length === 0 ? (
          <PartnerEmptyState
            icon={<Briefcase className="size-6" />}
            title="No active or historical deployments"
            description="Once LifeSakhi Admin allocates an affiliated Saha to an assignment, live status and attendance counts appear here."
          />
        ) : (
          <div className="space-y-3 text-xs">
            {deployments.map((d) => (
              <div key={d.assignment_id} className="card-soft p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-[#1F4E46]">{d.assignment_id}</span>
                    <PartnerStatusBadge status={d.assignment_status} />
                    <PartnerStatusBadge status={d.booking_status} />
                  </div>
                  <p className="font-display text-base font-semibold text-[#1F2B28]">
                    {d.saha_name} ({d.attendant_id}) — {d.service_category}
                  </p>
                  <p className="text-[#5B6864]">
                    {d.city} · {d.start_date} {d.start_time || ""} · {d.duration || "Scheduled"} · Attendance check-ins:{" "}
                    <strong>{d.attendance_count || 0}</strong>
                  </p>
                </div>

                {!["completed", "cancelled"].includes(d.booking_status) && (
                  <button
                    type="button"
                    onClick={() => setIssueDeployment(d)}
                    className="rounded-full border border-[#D8CFC4] bg-white hover:bg-[#FAF7F2] px-4 py-2 font-semibold text-[#C46A4E] shrink-0"
                  >
                    Report Unavailability / Replacement
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {issueDeployment && (
          <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <form onSubmit={reportReplacement} className="bg-white rounded-3xl border border-[#E8E2D9] max-w-md w-full p-6 space-y-4 shadow-2xl text-xs">
              <h3 className="font-display text-lg font-semibold">
                Request Replacement for {issueDeployment.assignment_id}
              </h3>
              <p className="text-[#5B6864]">
                Partners cannot alter Admin-confirmed customer bookings directly. Notify Operations with an alternative verified Saha recommendation.
              </p>
              <textarea
                required
                rows={3}
                value={issueNote}
                onChange={(e) => setIssueNote(e.target.value)}
                placeholder="Reason and suggested replacement Saha ID..."
                className="w-full rounded-xl border border-[#D8CFC4] p-3"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setIssueDeployment(null)} className="rounded-full border border-[#D8CFC4] px-4 py-2 font-semibold">
                  Cancel
                </button>
                <button type="submit" className="rounded-full bg-[#C46A4E] text-white px-5 py-2 font-semibold">
                  Notify LifeSakhi Admin
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // Activity History view
  const events = [
    ...requestResponses.map((r) => ({
      id: `resp-${r.id}`,
      title: `Workforce Request ${r.response_status}`,
      detail: r.reason || "Organisation response recorded",
      at: r.responded_at,
    })),
    ...submissions.map((s) => ({
      id: `sub-${s.id}`,
      title: `Proposed Saha ${s.attendant_id}`,
      detail: `Review status: ${s.review_status}`,
      at: s.created_at,
    })),
    ...deployments.map((d) => ({
      id: `dep-${d.assignment_id}`,
      title: `Deployment ${d.assignment_id} (${d.saha_name})`,
      detail: `${d.service_category} in ${d.city} · Status: ${d.assignment_status}`,
      at: d.assigned_at,
    })),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-[#5B3758]">Operational Audit Trail</span>
        <h2 className="mt-1 font-display text-2xl font-semibold text-[#1F2B28]">
          Collaboration Activity History ({events.length})
        </h2>
      </div>
      <section className="card-soft p-6">
        {events.length === 0 ? (
          <PartnerEmptyState
            icon={<Activity className="size-6" />}
            title="No collaboration activity yet"
            description="Request responses, candidate nominations, and assignment allocations will appear chronologically here."
          />
        ) : (
          <ul className="space-y-3 text-xs">
            {events.map((ev) => (
              <li key={ev.id} className="border-l-2 border-[#1F4E46] pl-4 py-1 flex justify-between gap-4">
                <div>
                  <p className="font-semibold text-[#1F2B28]">{ev.title}</p>
                  <p className="text-[#5B6864]">{ev.detail}</p>
                </div>
                <span className="text-[11px] text-[#5B6864] shrink-0">
                  {new Date(ev.at).toLocaleString("en-IN")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
