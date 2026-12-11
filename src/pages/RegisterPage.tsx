import { useState } from "react";
import { Link } from "react-router-dom";
import { Building2, CheckCircle2, Loader2 } from "lucide-react";
import { PARTNER_APP_CONFIG, supabase } from "../lib/supabase";
import { PasswordInput } from "../components/PasswordInput";

export function RegisterPage() {
  const [form, setForm] = useState({
    orgName: "",
    category: "ngo",
    contactName: "",
    phone: "",
    city: "Bengaluru",
    email: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!supabase) return setError("Partner registration service unavailable.");
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          data: {
            org_name: form.orgName,
            category: form.category,
            full_name: form.contactName,
            phone: form.phone,
            city: form.city,
          },
        },
      });
      if (err) return setError(err.message);
      setDone(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#E8E2D9] p-8 space-y-5 shadow-sm">
        <a href={PARTNER_APP_CONFIG.websiteUrl} className="text-xs text-[#5B6864] hover:underline">
          &larr; Visit LifeSakhi
        </a>
        <div className="flex items-center gap-2 text-[#1F4E46]">
          <Building2 className="size-6" />
          <h1 className="font-display text-xl font-bold text-[#1F2B28]">
            LifeSakhi | Partner Registration
          </h1>
        </div>
        <p className="text-xs text-[#5B6864]">
          Register your NGO, SHG, hospital, caregiving organisation, or nursing/training institution. Verification by LifeSakhi Admin activates full collaboration privileges.
        </p>

        {error && <div className="p-3 rounded-xl bg-red-50 text-xs text-red-700">{error}</div>}
        {done ? (
          <div className="p-5 rounded-2xl bg-[#E8F1EE] text-xs text-[#1F4E46] space-y-3">
            <div className="flex items-center gap-2 font-bold text-sm">
              <CheckCircle2 className="size-5" /> Organisation Registration Submitted
            </div>
            <p className="leading-relaxed">
              Check your email to confirm your representative account, then sign in to complete your organisation profile and upload compliance documents for verification.
            </p>
            <Link to="/login" className="inline-block font-semibold text-[#C46A4E] underline">
              Proceed to Partner Sign In &rarr;
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <input
              required
              value={form.orgName}
              onChange={(e) => setForm({ ...form, orgName: e.target.value })}
              placeholder="Registered Organisation Name *"
              className="w-full h-11 rounded-xl border border-[#D8CFC4] px-3.5 text-sm"
            />
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full h-11 rounded-xl border border-[#D8CFC4] px-3 text-sm bg-white"
            >
              <option value="ngo">NGO / Social Development Organisation</option>
              <option value="shg">Women Empowerment / Self-Help Group (SHG)</option>
              <option value="hospital">Hospital / Healthcare Organisation</option>
              <option value="care_agency">Caregiving Workforce Organisation</option>
              <option value="college">Nursing / Training Institution</option>
              <option value="corporate">Corporate / Institutional Partner</option>
            </select>
            <input
              required
              value={form.contactName}
              onChange={(e) => setForm({ ...form, contactName: e.target.value })}
              placeholder="Authorised Representative Name *"
              className="w-full h-11 rounded-xl border border-[#D8CFC4] px-3.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="Mobile / WhatsApp *"
                className="h-11 rounded-xl border border-[#D8CFC4] px-3.5 text-sm"
              />
              <select
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="h-11 rounded-xl border border-[#D8CFC4] px-3 text-sm bg-white"
              >
                <option value="Bengaluru">Bengaluru</option>
                <option value="Chennai">Chennai</option>
                <option value="Hyderabad">Hyderabad</option>
                <option value="Coimbatore">Coimbatore</option>
              </select>
            </div>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="Official Organisation Email *"
              className="w-full h-11 rounded-xl border border-[#D8CFC4] px-3.5 text-sm"
            />
            <PasswordInput
              required
              minLength={8}
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Password (min 8 characters) *"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-full bg-[#1F4E46] hover:bg-[#173d36] text-white font-semibold text-sm flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="size-4 animate-spin" /> : null} Register Partner Organisation
            </button>
          </form>
        )}

        <div className="text-xs text-center pt-2 border-t border-[#EDE0D4]">
          Already registered?{" "}
          <Link to="/login" className="font-semibold text-[#1F4E46] hover:underline">
            Sign In to Partner Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
