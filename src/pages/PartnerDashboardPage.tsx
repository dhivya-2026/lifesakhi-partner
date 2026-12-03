import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Users, FileText, PlusCircle, LogOut } from "lucide-react";
import { supabase } from "../lib/supabase";

export function filterReferralsForOrganisation<T extends { organisation_id: string }>(
  referrals: T[],
  organisationId: string
): T[] {
  return referrals.filter((r) => r.organisation_id === organisationId);
}

export function PartnerDashboardPage() {
  const navigate = useNavigate();
  const [org, setOrg] = useState<any>(null);
  const [referrals, setReferrals] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refForm, setRefForm] = useState({
    referral_type: "saha_candidate",
    candidate_name: "",
    candidate_phone: "",
    city: "Bengaluru",
    notes: "",
  });

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    const client = supabase;
    (async () => {
      const { data: sessionData } = await client.auth.getSession();
      const user = sessionData.session?.user;
      if (!user) {
        navigate("/login");
        return;
      }
      const { data: member } = await client
        .from("organisation_members")
        .select("organisation_id")
        .eq("auth_user_id", user.id)
        .maybeSingle();

      if (member?.organisation_id) {
        const [{ data: o }, { data: r }, { data: d }] = await Promise.all([
          client.from("organisations").select("*").eq("id", member.organisation_id).maybeSingle(),
          client.from("partner_referrals").select("*").eq("organisation_id", member.organisation_id).order("created_at", { ascending: false }),
          client.from("partner_documents").select("*").eq("organisation_id", member.organisation_id).order("created_at", { ascending: false }),
        ]);
        setOrg(o);
        setReferrals(r || []);
        setDocuments(d || []);
      }
      setLoading(false);
    })();
  }, [navigate]);

  async function handleReferralSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !org?.id) return;
    const referralCode = `LS-REF-${Math.floor(10000 + Math.random() * 90000)}`;
    const { data } = await supabase
      .from("partner_referrals")
      .insert({
        referral_code: referralCode,
        organisation_id: org.id,
        referral_type: refForm.referral_type,
        candidate_name: refForm.candidate_name,
        candidate_phone: refForm.candidate_phone,
        city: refForm.city,
        notes: refForm.notes,
        status: "submitted",
      })
      .select("*")
      .single();
    if (data) {
      setReferrals((prev) => [data, ...prev]);
      setRefForm({ referral_type: "saha_candidate", candidate_name: "", candidate_phone: "", city: "Bengaluru", notes: "" });
    }
  }

  async function handleSignOut() {
    if (supabase) await supabase.auth.signOut();
    navigate("/login");
  }

  if (loading) return <div className="p-8 text-center text-sm text-slate-500">Loading Partner Portal...</div>;

  return (
    <div className="min-h-screen">
      <header className="bg-sky-900 text-white px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Building2 className="size-5 text-sky-300" />
          <div>
            <div className="text-[10px] uppercase tracking-wider text-sky-200">LifeSakhi Partner Portal</div>
            <h1 className="text-base font-bold">{org?.name || "Partner Organisation"}</h1>
          </div>
        </div>
        <button onClick={handleSignOut} className="inline-flex items-center gap-1.5 text-xs bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg">
          <LogOut className="size-3.5" /> Sign Out
        </button>
      </header>

      <main className="max-w-6xl mx-auto p-6 grid lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
          <h2 className="text-sm font-bold flex items-center gap-1.5"><PlusCircle className="size-4 text-sky-700" /> Submit Referral</h2>
          <form onSubmit={handleReferralSubmit} className="space-y-3 text-xs">
            <select value={refForm.referral_type} onChange={(e) => setRefForm({ ...refForm, referral_type: e.target.value })} className="w-full h-10 rounded-xl border border-stone-300 px-3">
              <option value="saha_candidate">Saha Caregiver Candidate</option>
              <option value="customer_care">Patient / Family Care Referral</option>
            </select>
            <input required value={refForm.candidate_name} onChange={(e) => setRefForm({ ...refForm, candidate_name: e.target.value })} placeholder="Candidate / Beneficiary Name *" className="w-full h-10 rounded-xl border border-stone-300 px-3" />
            <input required value={refForm.candidate_phone} onChange={(e) => setRefForm({ ...refForm, candidate_phone: e.target.value })} placeholder="Phone *" className="w-full h-10 rounded-xl border border-stone-300 px-3" />
            <input required value={refForm.city} onChange={(e) => setRefForm({ ...refForm, city: e.target.value })} placeholder="City *" className="w-full h-10 rounded-xl border border-stone-300 px-3" />
            <input value={refForm.notes} onChange={(e) => setRefForm({ ...refForm, notes: e.target.value })} placeholder="Notes (Optional)" className="w-full h-10 rounded-xl border border-stone-300 px-3" />
            <button type="submit" className="w-full h-10 rounded-xl bg-sky-700 text-white font-semibold">Submit Referral</button>
          </form>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <section className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-1.5"><Users className="size-4 text-sky-700" /> Organisation Referrals ({referrals.length})</h2>
            {referrals.length === 0 ? <p className="text-xs text-slate-500">No referrals yet.</p> : (
              <table className="w-full text-xs text-left">
                <thead className="border-b text-slate-500"><tr><th className="py-2">Code</th><th>Name</th><th>Type</th><th>Status</th></tr></thead>
                <tbody>{referrals.map((r) => <tr key={r.id} className="border-b border-stone-100"><td className="py-2 font-mono">{r.referral_code}</td><td>{r.candidate_name}</td><td>{r.referral_type}</td><td>{r.status}</td></tr>)}</tbody>
              </table>
            )}
          </section>

          <section className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-1.5"><FileText className="size-4 text-sky-700" /> MoUs &amp; Documents ({documents.length})</h2>
            {documents.length === 0 ? <p className="text-xs text-slate-500">No documents uploaded yet.</p> : (
              <ul className="space-y-2 text-xs">
                {documents.map((d) => <li key={d.id} className="p-3 rounded-xl bg-stone-50 flex justify-between"><span>{d.title}</span><span className="font-semibold text-emerald-700">{d.verification_status}</span></li>)}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
