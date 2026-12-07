import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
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
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!supabase) return setError("Supabase not configured.");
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
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-stone-200 p-7 space-y-4">
        <h1 className="text-xl font-bold text-slate-900">Partner Organisation Registration</h1>
        {error && <div className="p-3 rounded-xl bg-red-50 text-xs text-red-700">{error}</div>}
        {done ? (
          <div className="p-4 rounded-xl bg-emerald-50 text-xs text-emerald-800 space-y-2">
            <p>Organisation registration submitted! Verification is required before full partner collaboration access.</p>
            <Link to="/login" className="font-semibold underline">Proceed to Partner Login</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <input required value={form.orgName} onChange={(e) => setForm({ ...form, orgName: e.target.value })} placeholder="Organisation Name *" className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm">
              <option value="ngo">NGO / Community Trust</option>
              <option value="hospital">Hospital / Clinic</option>
              <option value="corporate">Corporate / Employer</option>
              <option value="senior_living">Senior Living</option>
              <option value="college">Nursing / Training Institute</option>
            </select>
            <input required value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} placeholder="Primary Contact Person *" className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
            <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone / WhatsApp *" className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
            <input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="City *" className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
            <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Official Email *" className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
            <PasswordInput required minLength={8} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Password (min 8 chars) *" />
            <button type="submit" className="w-full h-11 rounded-xl bg-sky-700 text-white font-semibold text-sm">Register Organisation</button>
          </form>
        )}
      </div>
    </div>
  );
}
