import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  Users,
  FileText,
  PlusCircle,
  LogOut,
  Briefcase,
  ExternalLink,
  ShieldCheck,
  KeyRound,
  CalendarClock,
  Send,
  BarChart3,
  IndianRupee,
} from "lucide-react";
import { supabase, PARTNER_APP_CONFIG } from "../lib/supabase";
import { ChangePasswordModal } from "../components/ChangePasswordModal";

export function filterReferralsForOrganisation<T extends { organisation_id: string }>(
  referrals: T[],
  organisationId: string
): T[] {
  return referrals.filter((r) => r.organisation_id === organisationId);
}

type PartnerTab = "workforce" | "capacity" | "requests" | "referrals" | "bulk" | "impact" | "documents";

export function PartnerDashboardPage() {
  const navigate = useNavigate();
  const [userId, setUserId] = useState("");
  const [org, setOrg] = useState<any>(null);
  const [affiliations, setAffiliations] = useState<any[]>([]);
  const [capacityOffers, setCapacityOffers] = useState<any[]>([]);
  const [workforceRequests, setWorkforceRequests] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [settlements, setSettlements] = useState<any[]>([]);
  const [referrals, setReferrals] = useState<any[]>([]);
  const [bulkRequests, setBulkRequests] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [skillsCatalog, setSkillsCatalog] = useState<any[]>([]);

  const [tab, setTab] = useState<PartnerTab>("workforce");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [pwModalOpen, setPwModalOpen] = useState(false);

  // Forms
  const [sahaForm, setSahaForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    city: "Bengaluru",
    qualifications: "",
    contract_type: "partner_sourced",
  });
  const [capForm, setCapForm] = useState({
    service_id: "elderly-care",
    skill_code: "elderly-companionship",
    city: "Bengaluru",
    operational_area: "",
    available_date: "",
    shift_slot: "morning",
    eligible_count: 3,
    notes: "",
  });
  const [nominationByReq, setNominationByReq] = useState<Record<string, string>>({});
  const [refForm, setRefForm] = useState({ referral_type: "saha_candidate", candidate_name: "", candidate_phone: "", city: "Bengaluru", notes: "" });
  const [bulkForm, setBulkForm] = useState({ request_type: "hospital_staffing", service_category: "Hospital Bedside Assistance", city: "Bengaluru", headcount: 5, start_date: "", notes: "" });

  async function loadPartnerData() {
    if (!supabase) return;
    const client = supabase;
    const { data: sessionData } = await client.auth.getSession();
    const user = sessionData.session?.user;
    if (!user) {
      navigate("/login");
      return;
    }
    setUserId(user.id);

    const [{ data: svc }, { data: sk }, { data: member }] = await Promise.all([
      client.from("services").select("service_id, title").eq("is_active", true).order("title"),
      client.from("skills_catalogue").select("skill_code, display_name").eq("is_active", true).order("display_name"),
      client.from("organisation_members").select("organisation_id").eq("auth_user_id", user.id).maybeSingle(),
    ]);
    setServices(svc || []);
    setSkillsCatalog(sk || []);

    if (member?.organisation_id) {
      const orgId = member.organisation_id;
      const [
        { data: o },
        { data: aff },
        { data: cap },
        { data: wreq },
        { data: wsub },
        { data: setl },
        { data: r },
        { data: br },
        { data: d },
      ] = await Promise.all([
        client.from("organisations").select("*").eq("id", orgId).maybeSingle(),
        client.from("partner_workforce_affiliations").select("*, saha_profiles(attendant_id, full_name, email, phone, city, qualifications, verification_status, availability_status)").eq("organisation_id", orgId).order("created_at", { ascending: false }),
        client.from("partner_capacity_offers").select("*").eq("organisation_id", orgId).order("available_date", { ascending: true }),
        client.from("partner_workforce_requests").select("*").in("status", ["open", "partially_filled"]).order("created_at", { ascending: false }),
        client.from("partner_workforce_submissions").select("*").eq("organisation_id", orgId).order("created_at", { ascending: false }),
        client.from("partner_settlements").select("*").eq("organisation_id", orgId).order("created_at", { ascending: false }),
        client.from("partner_referrals").select("*").eq("organisation_id", orgId).order("created_at", { ascending: false }),
        client.from("institutional_requests").select("*").eq("organisation_id", orgId).order("created_at", { ascending: false }),
        client.from("partner_documents").select("*").eq("organisation_id", orgId).order("created_at", { ascending: false }),
      ]);
      setOrg(o);
      setAffiliations(aff || []);
      setCapacityOffers(cap || []);
      setWorkforceRequests(wreq || []);
      setSubmissions(wsub || []);
      setSettlements(setl || []);
      setReferrals(r || []);
      setBulkRequests(br || []);
      setDocuments(d || []);
    }
  }

  useEffect(() => {
    (async () => {
      await loadPartnerData();
      setLoading(false);
    })();
  }, [navigate]);

  // Unified Saha Registry: check email first or create central saha_profiles row, then link affiliation
  async function handleOnboardSaha(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !org?.id) return;
    setMsg(null);
    const attendantId = `SAHA-${Date.now().toString(36).toUpperCase()}`;

    const { error: sErr } = await supabase.from("saha_profiles").insert({
      attendant_id: attendantId,
      full_name: sahaForm.full_name,
      email: sahaForm.email.trim().toLowerCase(),
      phone: sahaForm.phone,
      city: sahaForm.city,
      qualifications: sahaForm.qualifications,
      verification_status: "pending", // LifeSakhi Admin always holds final verification authority
      availability_status: "pending_confirmation",
      work_source: "partner",
    });

    if (sErr) {
      setMsg(`Could not add Saha to central registry: ${sErr.message}`);
      return;
    }

    const { error: aErr } = await supabase.from("partner_workforce_affiliations").insert({
      attendant_id: attendantId,
      organisation_id: org.id,
      affiliation_status: "active",
      contract_type: sahaForm.contract_type,
      verification_status: "pending",
      created_by: userId || null,
    });

    if (aErr) {
      setMsg(`Saha created (${attendantId}), affiliation error: ${aErr.message}`);
    } else {
      setMsg(`Saha ${sahaForm.full_name} (${attendantId}) added to central LifeSakhi registry & linked to ${org.name}. Awaiting LifeSakhi verification.`);
      setSahaForm({ full_name: "", email: "", phone: "", city: "Bengaluru", qualifications: "", contract_type: "partner_sourced" });
      await loadPartnerData();
    }
  }

  async function handleSubmitCapacity(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !org?.id) return;
    setMsg(null);
    if (org.verification_status !== "verified") {
      setMsg("Note: Capacity is visible to Admin, and goes live for assignments once organisation verification is complete.");
    }
    const { error } = await supabase.from("partner_capacity_offers").insert({
      organisation_id: org.id,
      service_id: capForm.service_id,
      skill_code: capForm.skill_code,
      city: capForm.city,
      operational_area: capForm.operational_area || null,
      available_date: capForm.available_date,
      shift_slot: capForm.shift_slot,
      eligible_count: Number(capForm.eligible_count) || 1,
      notes: capForm.notes || null,
      status: "active",
    });
    if (error) setMsg(`Error saving capacity: ${error.message}`);
    else {
      setMsg(`Structured capacity (${capForm.eligible_count} slot(s) in ${capForm.city}) submitted to Demand Intelligence.`);
      setCapForm({ service_id: "elderly-care", skill_code: "elderly-companionship", city: "Bengaluru", operational_area: "", available_date: "", shift_slot: "morning", eligible_count: 3, notes: "" });
      await loadPartnerData();
    }
  }

  async function handleNominateForRequest(reqId: string) {
    const attendantId = nominationByReq[reqId];
    if (!supabase || !org?.id || !attendantId) {
      setMsg("Select one of your affiliated Sahas first.");
      return;
    }
    const { error } = await supabase.from("partner_workforce_submissions").insert({
      workforce_request_id: reqId,
      organisation_id: org.id,
      attendant_id: attendantId,
      submitted_by: userId || null,
      review_status: "submitted",
    });
    if (error) setMsg(`Nomination failed: ${error.message}`);
    else {
      setMsg(`Candidate ${attendantId} nominated to LifeSakhi Operations & Recommendation Engine.`);
      await loadPartnerData();
    }
  }

  async function handleReferralSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !org?.id) return;
    setMsg(null);
    const referralCode = `LS-REF-${Math.floor(10000 + Math.random() * 90000)}`;
    const { error } = await supabase.from("partner_referrals").insert({
      referral_code: referralCode,
      organisation_id: org.id,
      referred_by: userId || null,
      referral_type: refForm.referral_type,
      candidate_name: refForm.candidate_name,
      candidate_phone: refForm.candidate_phone,
      city: refForm.city,
      notes: refForm.notes,
      status: "submitted",
    });
    if (!error) {
      setMsg(`Referral ${referralCode} submitted to LifeSakhi Desk.`);
      setRefForm({ referral_type: "saha_candidate", candidate_name: "", candidate_phone: "", city: "Bengaluru", notes: "" });
      await loadPartnerData();
    }
  }

  async function handleBulkSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !org?.id) return;
    setMsg(null);
    const requestCode = `INST-${Date.now().toString(36).toUpperCase()}`;
    const { error } = await supabase.from("institutional_requests").insert({
      request_code: requestCode,
      organisation_id: org.id,
      submitted_by: userId || null,
      request_type: bulkForm.request_type,
      service_category: bulkForm.service_category,
      city: bulkForm.city,
      headcount: Number(bulkForm.headcount) || 1,
      start_date: bulkForm.start_date || null,
      notes: bulkForm.notes || null,
      status: "submitted",
    });
    if (!error) {
      setMsg(`Institutional request ${requestCode} sent to LifeSakhi Operations.`);
      setBulkForm({ request_type: "hospital_staffing", service_category: "Hospital Bedside Assistance", city: "Bengaluru", headcount: 5, start_date: "", notes: "" });
      await loadPartnerData();
    }
  }

  async function handleSignOut() {
    if (supabase) await supabase.auth.signOut();
    navigate("/login");
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center text-sm text-[#5B6864]">Loading LifeSakhi | Partner Network...</div>;

  const verifiedAffiliatedCount = affiliations.filter((a) => a.saha_profiles?.verification_status === "verified").length;
  const activeCapacityTotal = capacityOffers.filter((c) => c.status === "active").reduce((acc, c) => acc + Number(c.eligible_count || 0), 0);
  const totalSettledInr = settlements.filter((s) => s.status === "paid").reduce((acc, s) => acc + Number(s.net_settlement_inr || 0), 0);

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F2B28] flex flex-col">
      <header className="bg-[#1F4E46] text-[#FAF7F2] px-4 sm:px-8 py-4 border-b border-white/10 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-full bg-white/15 border border-white/25 grid place-items-center font-display font-bold text-lg">
              L
            </div>
            <div>
              <div className="flex items-center gap-2">
                <a href={PARTNER_APP_CONFIG.websiteUrl} className="font-display text-lg font-semibold hover:underline">
                  LifeSakhi <span className="text-emerald-200/70 font-normal">|</span> Partner
                </a>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/15 text-emerald-100">
                  {org?.verification_status || "pending"}
                </span>
              </div>
              <p className="text-[11px] text-emerald-100/90">
                {org?.name || "Partner Organisation"} · Organisational Workforce &amp; Collaboration Network
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <a href={PARTNER_APP_CONFIG.websiteUrl} className="hidden sm:inline-flex items-center gap-1 text-xs text-emerald-100 hover:text-white">
              Visit LifeSakhi <ExternalLink className="size-3.5" />
            </a>
            <button type="button" onClick={() => setPwModalOpen(true)} className="inline-flex items-center gap-1.5 text-xs bg-white/10 hover:bg-white/20 px-3 py-2 rounded-full" title="Change Password">
              <KeyRound className="size-3.5" />
              <span className="hidden sm:inline">Password</span>
            </button>
            <button onClick={handleSignOut} className="inline-flex items-center gap-1.5 text-xs bg-white/10 hover:bg-white/20 px-3.5 py-2 rounded-full">
              <LogOut className="size-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <ChangePasswordModal open={pwModalOpen} onClose={() => setPwModalOpen(false)} />

      <main className="max-w-7xl w-full mx-auto p-4 sm:p-8 space-y-6">
        {msg && (
          <div className="rounded-xl bg-[#E8F1EE] border border-[#1F4E46]/20 px-4 py-3 text-xs font-medium text-[#1F4E46] flex justify-between items-center">
            <span>{msg}</span>
            <button onClick={() => setMsg(null)} className="underline text-[11px]">Dismiss</button>
          </div>
        )}

        {/* Overview KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card-soft p-5">
            <div className="text-xs text-[#5B6864] flex items-center gap-1.5"><Users className="size-4 text-[#1F4E46]" /> Affiliated Sahas</div>
            <div className="font-display text-3xl font-semibold mt-1">{verifiedAffiliatedCount} <span className="text-xs font-sans text-[#6B7773]">/ {affiliations.length} verified</span></div>
          </div>
          <div className="card-soft p-5">
            <div className="text-xs text-[#5B6864] flex items-center gap-1.5"><CalendarClock className="size-4 text-[#C46A4E]" /> Active Capacity Slots</div>
            <div className="font-display text-3xl font-semibold mt-1">{activeCapacityTotal}</div>
          </div>
          <div className="card-soft p-5">
            <div className="text-xs text-[#5B6864] flex items-center gap-1.5"><Send className="size-4 text-[#5B3758]" /> Open Admin Requests</div>
            <div className="font-display text-3xl font-semibold mt-1">{workforceRequests.length}</div>
          </div>
          <div className="card-soft p-5">
            <div className="text-xs text-[#5B6864] flex items-center gap-1.5"><IndianRupee className="size-4 text-emerald-700" /> Paid Settlements</div>
            <div className="font-display text-3xl font-semibold mt-1">₹{totalSettledInr.toLocaleString("en-IN")}</div>
          </div>
        </div>

        {/* Navigation Pills */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: "workforce", label: "Workforce Roster", icon: Users },
            { id: "capacity", label: "Capacity Offers", icon: CalendarClock },
            { id: "requests", label: "Workforce Requests", icon: Send },
            { id: "referrals", label: "Referrals", icon: PlusCircle },
            { id: "bulk", label: "Bulk Requests", icon: Briefcase },
            { id: "impact", label: "Settlements & Impact", icon: BarChart3 },
            { id: "documents", label: "MoUs & Documents", icon: FileText },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id as PartnerTab)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold transition-colors ${
                  active ? "bg-[#1F4E46] text-white" : "bg-white border border-[#E8E2D9] text-[#3F4D49] hover:bg-[#FAF7F2]"
                }`}
              >
                <Icon className="size-3.5" /> {item.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: UNIFIED SAHA REGISTRY ONBOARDING & AFFILIATED ROSTER */}
        {tab === "workforce" && (
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="card-soft p-6 space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold">Add Saha to Central Registry</h2>
                <p className="text-[11px] text-[#5B6864] mt-0.5">
                  Enters the unified LifeSakhi Saha registry and links to your organisation. Verification remains controlled by LifeSakhi.
                </p>
              </div>
              <form onSubmit={handleOnboardSaha} className="space-y-3 text-xs">
                <input required value={sahaForm.full_name} onChange={(e) => setSahaForm({ ...sahaForm, full_name: e.target.value })} placeholder="Saha Full Name *" className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3.5" />
                <input type="email" required value={sahaForm.email} onChange={(e) => setSahaForm({ ...sahaForm, email: e.target.value })} placeholder="Email Address *" className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3.5" />
                <input required value={sahaForm.phone} onChange={(e) => setSahaForm({ ...sahaForm, phone: e.target.value })} placeholder="Mobile / WhatsApp *" className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3.5" />
                <div className="grid grid-cols-2 gap-2">
                  <select value={sahaForm.city} onChange={(e) => setSahaForm({ ...sahaForm, city: e.target.value })} className="h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white">
                    <option>Bengaluru</option><option>Chennai</option><option>Hyderabad</option><option>Coimbatore</option>
                  </select>
                  <select value={sahaForm.contract_type} onChange={(e) => setSahaForm({ ...sahaForm, contract_type: e.target.value })} className="h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white">
                    <option value="partner_sourced">Partner Sourced</option>
                    <option value="shg_member">SHG Member</option>
                    <option value="contract_agency">Contract Agency</option>
                  </select>
                </div>
                <input value={sahaForm.qualifications} onChange={(e) => setSahaForm({ ...sahaForm, qualifications: e.target.value })} placeholder="Qualifications (e.g. GDA / GNM / Elderly Care)" className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3.5" />
                <button type="submit" className="w-full h-11 rounded-full bg-[#1F4E46] hover:bg-[#173d36] text-white font-semibold">
                  Onboard to Unified Saha Registry
                </button>
              </form>
            </div>

            <section className="lg:col-span-2 card-soft p-6 space-y-4 overflow-x-auto">
              <h2 className="font-display text-xl font-semibold">Affiliated Workforce Roster ({affiliations.length})</h2>
              {affiliations.length === 0 ? (
                <p className="text-xs text-[#5B6864]">No affiliated Sahas onboarded yet. Add trained caregivers on the left to build eligible capacity.</p>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-[#E8E2D9] text-[#5B6864]">
                    <tr><th className="py-2.5 pr-3">Saha ID</th><th className="pr-3">Name</th><th className="pr-3">City</th><th className="pr-3">Availability</th><th>LifeSakhi Verification</th></tr>
                  </thead>
                  <tbody>
                    {affiliations.map((a) => (
                      <tr key={a.id} className="border-b border-[#F2ECE4]">
                        <td className="py-3 pr-3 font-mono text-[#1F4E46]">{a.attendant_id}</td>
                        <td className="pr-3 font-medium">{a.saha_profiles?.full_name || "—"}</td>
                        <td className="pr-3">{a.saha_profiles?.city || "—"}</td>
                        <td className="pr-3 capitalize">{(a.saha_profiles?.availability_status || "unknown").replace(/_/g, " ")}</td>
                        <td>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            a.saha_profiles?.verification_status === "verified" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                          }`}>
                            {a.saha_profiles?.verification_status || "pending"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: STRUCTURED WORKFORCE CAPACITY OFFERS */}
        {tab === "capacity" && (
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="card-soft p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold">Submit Eligible Capacity</h2>
              <form onSubmit={handleSubmitCapacity} className="space-y-3 text-xs">
                <select value={capForm.service_id} onChange={(e) => setCapForm({ ...capForm, service_id: e.target.value })} className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white">
                  {(services.length > 0 ? services : [{ service_id: "elderly-care", title: "Elderly Companionship" }]).map((s) => (
                    <option key={s.service_id} value={s.service_id}>{s.title}</option>
                  ))}
                </select>
                <select value={capForm.skill_code} onChange={(e) => setCapForm({ ...capForm, skill_code: e.target.value })} className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white">
                  {(skillsCatalog.length > 0 ? skillsCatalog : [{ skill_code: "elderly-companionship", display_name: "Elderly Companionship" }]).map((sk) => (
                    <option key={sk.skill_code} value={sk.skill_code}>{sk.display_name}</option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <select value={capForm.city} onChange={(e) => setCapForm({ ...capForm, city: e.target.value })} className="h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white">
                    <option>Bengaluru</option><option>Chennai</option><option>Hyderabad</option><option>Coimbatore</option>
                  </select>
                  <input value={capForm.operational_area} onChange={(e) => setCapForm({ ...capForm, operational_area: e.target.value })} placeholder="Area (e.g. Adyar)" className="h-10 rounded-xl border border-[#D8CFC4] px-3" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input type="date" required value={capForm.available_date} onChange={(e) => setCapForm({ ...capForm, available_date: e.target.value })} className="h-10 rounded-xl border border-[#D8CFC4] px-3" />
                  <select value={capForm.shift_slot} onChange={(e) => setCapForm({ ...capForm, shift_slot: e.target.value })} className="h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white">
                    <option value="morning">Morning</option>
                    <option value="evening">Evening</option>
                    <option value="night">Night</option>
                    <option value="full_day_24h">24h Live-In</option>
                  </select>
                </div>
                <input type="number" min={1} required value={capForm.eligible_count} onChange={(e) => setCapForm({ ...capForm, eligible_count: Number(e.target.value) })} placeholder="Eligible Sahas Count" className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3.5" />
                <button type="submit" className="w-full h-11 rounded-full bg-[#C46A4E] text-white font-semibold">Publish Capacity Offer</button>
              </form>
            </div>
            <section className="lg:col-span-2 card-soft p-6 space-y-4 overflow-x-auto">
              <h2 className="font-display text-xl font-semibold">Active Capacity Offers ({capacityOffers.length})</h2>
              {capacityOffers.length === 0 ? (
                <p className="text-xs text-[#5B6864]">No structured capacity submitted yet.</p>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-[#E8E2D9] text-[#5B6864]"><tr><th className="py-2">Date</th><th>City / Area</th><th>Service</th><th>Shift</th><th>Eligible Slots</th><th>Status</th></tr></thead>
                  <tbody>
                    {capacityOffers.map((c) => (
                      <tr key={c.id} className="border-b border-[#F2ECE4]">
                        <td className="py-2.5">{c.available_date}</td><td>{c.city} {c.operational_area ? `(${c.operational_area})` : ""}</td><td>{c.service_id}</td><td>{c.shift_slot}</td><td className="font-bold text-[#1F4E46]">{c.eligible_count}</td><td className="capitalize">{c.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        )}

        {/* TAB 3: WORKFORCE REQUESTS FROM ADMIN */}
        {tab === "requests" && (
          <section className="card-soft p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold">LifeSakhi Admin Workforce Requests ({workforceRequests.length})</h2>
            <p className="text-xs text-[#5B6864]">Nominate your verified affiliated Sahas to fill regional shift shortages.</p>
            {workforceRequests.length === 0 ? (
              <p className="text-xs text-[#5B6864]">No open workforce shortage requests right now.</p>
            ) : (
              <div className="space-y-3">
                {workforceRequests.map((wr) => (
                  <div key={wr.id} className="rounded-2xl border border-[#E8E2D9] bg-[#FAF7F2] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#1F4E46]">{wr.request_code}</span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">{wr.city} · {wr.shift_slot}</span>
                        <span className="font-bold">{wr.required_headcount} Saha(s) needed</span>
                      </div>
                      <p className="text-[#5B6864]">From {wr.needed_from} · Skill: {wr.required_skill || wr.service_id || "General Care"} · {wr.description}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={nominationByReq[wr.id] || ""}
                        onChange={(e) => setNominationByReq((prev) => ({ ...prev, [wr.id]: e.target.value }))}
                        className="h-9 rounded-lg border border-[#D8CFC4] px-2 bg-white"
                      >
                        <option value="">Select Affiliated Saha...</option>
                        {affiliations.map((a) => (
                          <option key={a.attendant_id} value={a.attendant_id}>
                            {a.saha_profiles?.full_name} ({a.saha_profiles?.verification_status})
                          </option>
                        ))}
                      </select>
                      <button onClick={() => handleNominateForRequest(wr.id)} className="rounded-full bg-[#1F4E46] text-white px-4 h-9 font-semibold shrink-0">
                        Nominate
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {submissions.length > 0 && (
              <div className="pt-4 border-t border-[#E8E2D9]">
                <h3 className="font-semibold text-sm mb-2">Your Candidate Nominations ({submissions.length})</h3>
                <div className="grid sm:grid-cols-2 gap-2 text-xs">
                  {submissions.map((s) => (
                    <div key={s.id} className="p-3 rounded-xl bg-white border border-[#E8E2D9] flex justify-between">
                      <span className="font-mono text-[#1F4E46]">{s.attendant_id}</span>
                      <span className="capitalize font-semibold">{s.review_status}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 4: REFERRALS */}
        {tab === "referrals" && (
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="card-soft p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold flex items-center gap-2"><PlusCircle className="size-5 text-[#C46A4E]" /> Submit Referral</h2>
              <form onSubmit={handleReferralSubmit} className="space-y-3 text-xs">
                <select value={refForm.referral_type} onChange={(e) => setRefForm({ ...refForm, referral_type: e.target.value })} className="w-full h-11 rounded-xl border border-[#D8CFC4] px-3">
                  <option value="saha_candidate">Saha Caregiver Candidate</option>
                  <option value="customer_care">Patient / Family Care Referral</option>
                </select>
                <input required value={refForm.candidate_name} onChange={(e) => setRefForm({ ...refForm, candidate_name: e.target.value })} placeholder="Candidate / Beneficiary Name *" className="w-full h-11 rounded-xl border border-[#D8CFC4] px-3.5" />
                <input required value={refForm.candidate_phone} onChange={(e) => setRefForm({ ...refForm, candidate_phone: e.target.value })} placeholder="Phone *" className="w-full h-11 rounded-xl border border-[#D8CFC4] px-3.5" />
                <input required value={refForm.city} onChange={(e) => setRefForm({ ...refForm, city: e.target.value })} placeholder="City *" className="w-full h-11 rounded-xl border border-[#D8CFC4] px-3.5" />
                <input value={refForm.notes} onChange={(e) => setRefForm({ ...refForm, notes: e.target.value })} placeholder="Notes (Optional)" className="w-full h-11 rounded-xl border border-[#D8CFC4] px-3.5" />
                <button type="submit" className="w-full h-11 rounded-full bg-[#C46A4E] hover:bg-[#a9553b] text-white font-semibold">Submit Referral</button>
              </form>
            </div>
            <section className="lg:col-span-2 card-soft p-6 space-y-4">
              <h2 className="font-display text-xl font-semibold">Organisation Referrals ({referrals.length})</h2>
              {referrals.length === 0 ? (
                <p className="text-xs text-[#5B6864]">No referrals submitted yet.</p>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-[#E8E2D9] text-[#5B6864]"><tr><th className="py-2.5">Code</th><th>Name</th><th>Type</th><th>Status</th></tr></thead>
                  <tbody>{referrals.map((r) => <tr key={r.id} className="border-b border-[#F2ECE4]"><td className="py-3 font-mono text-[#1F4E46]">{r.referral_code}</td><td className="font-medium">{r.candidate_name}</td><td>{r.referral_type}</td><td><span className="px-2 py-0.5 rounded-full bg-[#E8F1EE] text-[#1F4E46] capitalize font-semibold">{r.status}</span></td></tr>)}</tbody>
                </table>
              )}
            </section>
          </div>
        )}

        {/* TAB 5: BULK REQUESTS */}
        {tab === "bulk" && (
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="card-soft p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold flex items-center gap-2"><Building2 className="size-5 text-[#1F4E46]" /> Institutional / SHG Request</h2>
              <form onSubmit={handleBulkSubmit} className="space-y-3 text-xs">
                <select value={bulkForm.request_type} onChange={(e) => setBulkForm({ ...bulkForm, request_type: e.target.value })} className="w-full h-11 rounded-xl border border-[#D8CFC4] px-3">
                  <option value="hospital_staffing">Hospital Ward Staffing</option>
                  <option value="bulk_care">Bulk Care Deployment</option>
                  <option value="shg_programme">SHG Training &amp; Livelihood</option>
                  <option value="corporate_care">Corporate Employee Care</option>
                  <option value="tech_pilot">Assisted Living Tech Pilot</option>
                </select>
                <input required value={bulkForm.service_category} onChange={(e) => setBulkForm({ ...bulkForm, service_category: e.target.value })} placeholder="Service / Programme Scope *" className="w-full h-11 rounded-xl border border-[#D8CFC4] px-3.5" />
                <div className="grid grid-cols-2 gap-2.5">
                  <input required value={bulkForm.city} onChange={(e) => setBulkForm({ ...bulkForm, city: e.target.value })} placeholder="City *" className="h-11 rounded-xl border border-[#D8CFC4] px-3.5" />
                  <input type="number" min={1} value={bulkForm.headcount} onChange={(e) => setBulkForm({ ...bulkForm, headcount: Number(e.target.value) })} placeholder="Headcount" className="h-11 rounded-xl border border-[#D8CFC4] px-3.5" />
                </div>
                <input type="date" value={bulkForm.start_date} onChange={(e) => setBulkForm({ ...bulkForm, start_date: e.target.value })} className="w-full h-11 rounded-xl border border-[#D8CFC4] px-3.5" />
                <textarea rows={2} value={bulkForm.notes} onChange={(e) => setBulkForm({ ...bulkForm, notes: e.target.value })} placeholder="Shift details, ward/campus notes..." className="w-full rounded-xl border border-[#D8CFC4] p-3" />
                <button type="submit" className="w-full h-11 rounded-full bg-[#1F4E46] hover:bg-[#173d36] text-white font-semibold">Submit Institutional Request</button>
              </form>
            </div>
            <section className="lg:col-span-2 card-soft p-6 space-y-4">
              <h2 className="font-display text-xl font-semibold">Institutional Requests ({bulkRequests.length})</h2>
              {bulkRequests.length === 0 ? <p className="text-xs text-[#5B6864]">No institutional requests submitted yet.</p> : (
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-[#E8E2D9] text-[#5B6864]"><tr><th className="py-2.5">Code</th><th>Type</th><th>City</th><th>Headcount</th><th>Status</th></tr></thead>
                  <tbody>{bulkRequests.map((r) => <tr key={r.id} className="border-b border-[#F2ECE4]"><td className="py-3 font-mono text-[#1F4E46]">{r.request_code}</td><td>{r.request_type}</td><td>{r.city}</td><td>{r.headcount}</td><td className="capitalize font-semibold">{r.status}</td></tr>)}</tbody>
                </table>
              )}
            </section>
          </div>
        )}

        {/* TAB 6: SETTLEMENTS & SOCIAL IMPACT */}
        {tab === "impact" && (
          <div className="space-y-6">
            <section className="grid sm:grid-cols-4 gap-4">
              <div className="card-soft p-5"><div className="text-xs text-[#5B6864]">Women Registered</div><div className="font-display text-2xl font-semibold mt-1">{affiliations.length}</div></div>
              <div className="card-soft p-5"><div className="text-xs text-[#5B6864]">Women Verified</div><div className="font-display text-2xl font-semibold mt-1">{verifiedAffiliatedCount}</div></div>
              <div className="card-soft p-5"><div className="text-xs text-[#5B6864]">Candidate Nominations</div><div className="font-display text-2xl font-semibold mt-1">{submissions.length}</div></div>
              <div className="card-soft p-5"><div className="text-xs text-[#5B6864]">Settlements Paid</div><div className="font-display text-2xl font-semibold mt-1">₹{totalSettledInr.toLocaleString("en-IN")}</div></div>
            </section>
            <section className="card-soft p-6 space-y-3 overflow-x-auto">
              <h2 className="font-display text-xl font-semibold">Partner Financial Settlements ({settlements.length})</h2>
              {settlements.length === 0 ? (
                <p className="text-xs text-[#5B6864]">Settlement statements appear here once partner-supplied assignments are completed.</p>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-[#E8E2D9] text-[#5B6864]"><tr><th className="py-2">Code</th><th>Period</th><th>Assignments</th><th>Net Settlement</th><th>Status</th></tr></thead>
                  <tbody>
                    {settlements.map((s) => (
                      <tr key={s.id} className="border-b border-[#F2ECE4]">
                        <td className="py-2.5 font-mono text-[#1F4E46]">{s.settlement_code}</td><td>{s.period_label}</td><td>{s.total_assignments}</td><td>₹{s.net_settlement_inr}</td><td className="capitalize font-semibold">{s.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        )}

        {/* TAB 7: MOUS & DOCUMENTS */}
        {tab === "documents" && (
          <section className="card-soft p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold">Organisation Agreements &amp; Compliance Documents ({documents.length})</h2>
            <p className="text-xs text-[#5B6864]">Uploaded MoUs, registration certificates, and verification records are stored in the private LifeSakhi partner vault.</p>
            {documents.length === 0 ? <p className="text-xs text-[#5B6864]">No documents uploaded yet. Send MoU drafts to poojasri@trustgrid.ai or contact your coordinator.</p> : (
              <ul className="space-y-2 text-xs">{documents.map((d) => <li key={d.id} className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EDE0D4] flex justify-between"><span>{d.title} ({d.document_type})</span><span className="capitalize font-bold text-[#1F4E46]">{d.verification_status}</span></li>)}</ul>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
