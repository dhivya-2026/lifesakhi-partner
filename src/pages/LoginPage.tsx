import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Building2, LogIn, Loader2 } from "lucide-react";
import { supabase, PARTNER_APP_CONFIG } from "../lib/supabase";

export const ALLOWED_PARTNER_ROLES = ["partner_admin", "partner_member", "super_admin"] as const;

export function isAuthorizedPartnerRole(role?: string | null): boolean {
  if (!role) return false;
  return (ALLOWED_PARTNER_ROLES as readonly string[]).includes(role);
}

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!supabase) return setError("Supabase not configured.");
    setLoading(true);
    try {
      const { data, error: err } = await supabase.auth.signInWithPassword({ email, password });
      if (err) return setError(err.message);
      const role = String(data.user?.app_metadata?.role || "partner_admin");
      if (!isAuthorizedPartnerRole(role)) {
        await supabase.auth.signOut();
        return setError("Access denied: this account does not have Partner Portal permissions.");
      }
      navigate("/dashboard");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-stone-200 p-8 space-y-5">
        <a href={PARTNER_APP_CONFIG.websiteUrl} className="text-xs text-stone-500 hover:underline">&larr; LifeSakhi Main Site</a>
        <div className="flex items-center gap-2 text-sky-700">
          <Building2 className="size-6" />
          <h1 className="text-xl font-bold text-slate-900">LifeSakhi Partner Login</h1>
        </div>
        <p className="text-xs text-slate-500">Organisation-isolated access for verified NGOs, hospitals &amp; institutional partners.</p>
        {error && <div className="p-3 rounded-xl bg-red-50 text-xs text-red-700">{error}</div>}
        <form onSubmit={handleLogin} className="space-y-3">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Partner Email" className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
          <button type="submit" disabled={loading} className="w-full h-11 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-semibold text-sm flex items-center justify-center gap-2">
            {loading ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />} Sign In
          </button>
        </form>
        <p className="text-xs text-center text-slate-500">
          New organisation? <Link to="/register" className="text-sky-700 font-semibold hover:underline">Register Partner</Link>
        </p>
      </div>
    </div>
  );
}
