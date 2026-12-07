import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Users, FileText, PlusCircle, LogOut, Briefcase, ExternalLink, ShieldCheck, KeyRound } from "lucide-react";
import { supabase, PARTNER_APP_CONFIG } from "../lib/supabase";
import { ChangePasswordModal } from "../components/ChangePasswordModal";

export function filterReferralsForOrganisation<T extends { organisation_id: string }>(
  referrals: T[],
  organisationId: string
): T[] {
  return referrals.filter((r) => r.organisation_id === organisationId);
}

export function PartnerDashboardPage() {
  const navigate = useNavigate();
  const [userId, setUserId] = useState("");
  const [org, setOrg] = useState<any>(null);
  const [referrals, setReferrals] = useState<any[]>([]);
  const [bulkRequests, setBulkRequests] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [tab, setTab] = useState<"referrals" | "bulk" | "documents">("referrals");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [pwModalOpen, setPwModalOpen] = useState(false);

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
    const { data: member } = await client
      .from("organisation_members")
      .select("organisation_id")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (member?.organisation_id) {
      const [{ data: o }, { data: r }, { data: br }, { data: d }] = await Promise.all([
        client.from("organisations").select("*").eq("id", member.organisation_id).maybeSingle(),
        client.from("partner_referrals").select("*").eq("organisation_id", member.organisation_id).order("created_at", { ascending: false }),
        client.from("institutional_requests").select("*").eq("organisation_id", member.organisation_id).order("created_at", { ascending: false }),
        client.from("partner_documents").select("*").eq("organisation_id", member.organisation_id).order("created_at", { ascending: false }),
      ]);
      setOrg(o);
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

  if (loading) return <div className="min-h-screen flex items-center justify-center text-sm text-[#5B6864]">Loading LifeSakhi Partner Portal...</div>;

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F2B28] flex flex-col">
      {/* Branded Institutional Header */}
      <header className="bg-[#1F4E46] text-[#FAF7F2] px-4 sm:px-8 py-4 border-b border-white/10 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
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
                {org?.name || "Partner Organisation"} · Code: {org?.org_code || "—"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <a href={PARTNER_APP_CONFIG.websiteUrl} className="hidden sm:inline-flex items-center gap-1 text-xs text-emerald-100 hover:text-white">
              Visit LifeSakhi <ExternalLink className="size-3.5" />
            </a>
            <button
              type="button"
              onClick={() => setPwModalOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs bg-white/10 hover:bg-white/20 px-3 py-2 rounded-full"
              title="Change Password"
            >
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

      <main className="max-w-6xl w-full mx-auto p-4 sm:p-8 space-y-6">
        {msg && <div className="rounded-xl bg-[#E8F1EE] border border-[#1F4E46]/20 px-4 py-3 text-xs font-medium text-[#1F4E46]">{msg}</div>}

        {/* Institutional Overview Strip */}
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="card-soft p-5">
            <div className="text-xs text-[#5B6864] flex items-center gap-1.5"><Users className="size-4 text-[#1F4E46]" /> Referrals Submitted</div>
            <div className="font-display text-3xl font-semibold mt-1">{referrals.length}</div>
          </div>
          <div className="card-soft p-5">
            <div className="text-xs text-[#5B6864] flex items-center gap-1.5"><Briefcase className="size-4 text-[#C46A4E]" /> Bulk &amp; SHG Requests</div>
            <div className="font-display text-3xl font-semibold mt-1">{bulkRequests.length}</div>
          </div>
          <div className="card-soft p-5">
            <div className="text-xs text-[#5B6864] flex items-center gap-1.5"><ShieldCheck className="size-4 text-[#5B3758]" /> Organisation Isolation</div>
            <div className="text-sm font-bold text-[#1F4E46] mt-2">RLS Active · {org?.city || "South India"}</div>
          </div>
        </div>

        {/* Navigation Pills */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: "referrals", label: "Candidate & Care Referrals", icon: Users },
            { id: "bulk", label: "Bulk & SHG Requests", icon: Briefcase },
            { id: "documents", label: "MoUs & Agreements", icon: FileText },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id as any)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold transition-colors ${
                  active ? "bg-[#1F4E46] text-white" : "bg-white border border-[#E8E2D9] text-[#3F4D49] hover:bg-[#FAF7F2]"
                }`}
              >
                <Icon className="size-3.5" /> {item.label}
              </button>
            );
          })}
        </div>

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
                <p className="text-xs text-[#5B6864]">No referrals submitted yet. Use the form to refer Saha candidates or families.</p>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-[#E8E2D9] text-[#5B6864]"><tr><th className="py-2.5">Code</th><th>Name</th><th>Type</th><th>Status</th></tr></thead>
                  <tbody>{referrals.map((r) => <tr key={r.id} className="border-b border-[#F2ECE4]"><td className="py-3 font-mono text-[#1F4E46]">{r.referral_code}</td><td className="font-medium">{r.candidate_name}</td><td>{r.referral_type}</td><td><span className="px-2 py-0.5 rounded-full bg-[#E8F1EE] text-[#1F4E46] capitalize font-semibold">{r.status}</span></td></tr>)}</tbody>
                </table>
              )}
            </section>
          </div>
        )}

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
              {bulkRequests.length === 0 ? <p className="text-xs text-[#5B6864]">No institutional or SHG requests submitted yet.</p> : (
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-[#E8E2D9] text-[#5B6864]"><tr><th className="py-2.5">Code</th><th>Type</th><th>City</th><th>Headcount</th><th>Status</th></tr></thead>
                  <tbody>{bulkRequests.map((r) => <tr key={r.id} className="border-b border-[#F2ECE4]"><td className="py-3 font-mono text-[#1F4E46]">{r.request_code}</td><td>{r.request_type}</td><td>{r.city}</td><td>{r.headcount}</td><td className="capitalize font-semibold">{r.status}</td></tr>)}</tbody>
                </table>
              )}
            </section>
          </div>
        )}

        {tab === "documents" && (
          <section className="card-soft p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold flex items-center gap-2"><FileText className="size-5 text-[#1F4E46]" /> MoUs &amp; Partnership Agreements ({documents.length})</h2>
            {documents.length === 0 ? <p className="text-xs text-[#5B6864]">No agreements uploaded yet.</p> : (
              <ul className="space-y-2.5 text-xs">
                {documents.map((d) => <li key={d.id} className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EDE0D4] flex justify-between"><span className="font-medium">{d.title}</span><span className="font-semibold text-[#1F4E46]">{d.verification_status}</span></li>)}
              </ul>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
