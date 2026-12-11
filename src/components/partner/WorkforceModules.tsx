import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  CalendarClock,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  GraduationCap,
  Search,
  ShieldCheck,
  Upload,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { PartnerEmptyState, PartnerStatusBadge } from "./PartnerUi";

export interface BulkSahaRow {
  rowNum: number;
  full_name: string;
  email: string;
  phone: string;
  city: string;
  qualifications: string;
  contract_type: string;
  skills: string;
  languages: string;
  errors: string[];
  isDuplicate: boolean;
}

export function parseAndValidateBulkCsv(
  csvText: string,
  existingEmails: Set<string>,
  existingPhones: Set<string>
): BulkSahaRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length <= 1) return [];

  const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const idx = (name: string) => header.indexOf(name);
  const seenEmails = new Set<string>();

  return lines.slice(1).map((line, i) => {
    const cols = line.split(",").map((c) => c.trim());
    const get = (k: string) => {
      const p = idx(k);
      return p >= 0 ? cols[p] || "" : "";
    };
    const full_name = get("full_name");
    const email = get("email").toLowerCase();
    const phone = get("phone");
    const city = get("city") || "Bengaluru";
    const qualifications = get("qualifications") || "GDA / Caregiver";
    const contract_type = get("contract_type") || "partner_sourced";
    const skills = get("skills");
    const languages = get("languages") || "English";

    const errors: string[] = [];
    if (!full_name) errors.push("Missing full_name");
    if (!email || !email.includes("@")) errors.push("Invalid email");
    if (!phone || phone.replace(/\D/g, "").length < 10) errors.push("Invalid phone (min 10 digits)");
    const cleanPhone = phone.replace(/\D/g, "").slice(-10);
    const isDuplicate =
      existingEmails.has(email) ||
      (cleanPhone.length === 10 && existingPhones.has(cleanPhone)) ||
      seenEmails.has(email);
    if (isDuplicate) errors.push("Duplicate in registry or upload");
    if (email) seenEmails.add(email);

    return {
      rowNum: i + 2,
      full_name,
      email,
      phone,
      city,
      qualifications,
      contract_type,
      skills,
      languages,
      errors,
      isDuplicate,
    };
  });
}

export function SahaDirectoryModule({
  orgId,
  affiliations,
  branches,
  trainingRows,
  availabilityRows,
  deployments,
  canManage,
  onNavigateRegister,
  onRefresh,
  onMsg,
}: {
  orgId: string;
  affiliations: any[];
  branches: any[];
  trainingRows: any[];
  availabilityRows: any[];
  deployments: any[];
  canManage: boolean;
  onNavigateRegister: () => void;
  onRefresh: () => Promise<void>;
  onMsg: (msg: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [cityFilter, setCityFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState("all");
  const [verifyFilter, setVerifyFilter] = useState("all");
  const [availFilter, setAvailFilter] = useState("all");
  const [qualFilter, setQualFilter] = useState("all");
  const [selectedAff, setSelectedAff] = useState<any | null>(null);
  const [docUploadType, setDocUploadType] = useState("identity_proof");
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const branchNameById = useMemo(
    () => new Map(branches.map((b) => [b.id, b.branch_name])),
    [branches]
  );

  const filtered = useMemo(() => {
    return affiliations.filter((a) => {
      const sp = a.saha_profiles || {};
      const q = search.trim().toLowerCase();
      const matchQ =
        !q ||
        `${sp.full_name || ""} ${a.attendant_id} ${sp.city || ""} ${sp.qualifications || ""}`
          .toLowerCase()
          .includes(q);
      const matchCity = cityFilter === "all" || (sp.city || "") === cityFilter;
      const matchBranch = branchFilter === "all" || (a.branch_id || "") === branchFilter;
      const matchVerify =
        verifyFilter === "all" || (sp.verification_status || "pending") === verifyFilter;
      const matchAvail =
        availFilter === "all" || (sp.availability_status || "unknown") === availFilter;
      const quals = String(sp.qualifications || "").toLowerCase();
      const matchQual =
        qualFilter === "all" ||
        (qualFilter === "nurse" ? /(gnm|b\.?sc|nurse|rn|nursing)/.test(quals) : !/(gnm|b\.?sc|nurse|rn|nursing)/.test(quals));
      return matchQ && matchCity && matchBranch && matchVerify && matchAvail && matchQual;
    });
  }, [affiliations, search, cityFilter, branchFilter, verifyFilter, availFilter, qualFilter]);

  async function handleSahaDocUpload(e: React.ChangeEvent<HTMLInputElement>, attendantId: string) {
    const file = e.target.files?.[0];
    if (!file || !supabase) return;
    setUploadingDoc(true);
    try {
      const storagePath = `${orgId}/saha_${attendantId}/${docUploadType}_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error: stErr } = await supabase.storage.from("partner-documents").upload(storagePath, file);
      if (stErr) {
        onMsg(`Upload note: ${stErr.message}`);
        return;
      }
      const { error: dbErr } = await supabase.from("saha_documents").insert({
        document_id: `SDOC-${Date.now().toString(36).toUpperCase()}`,
        attendant_id: attendantId,
        document_type: docUploadType,
        storage_path: storagePath,
        verification_status: "submitted",
      });
      if (dbErr) onMsg(`Could not record document: ${dbErr.message}`);
      else {
        onMsg(`Verification document attached for ${attendantId}. Awaiting LifeSakhi Admin verification.`);
        await onRefresh();
      }
    } finally {
      setUploadingDoc(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#5B3758]">
            Workforce Registry
          </span>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#1F2B28]">
            Affiliated Saha Directory ({filtered.length} / {affiliations.length})
          </h2>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={onNavigateRegister}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#C46A4E] hover:bg-[#ad593f] text-white px-5 py-2.5 text-xs font-semibold"
          >
            <UserPlus className="size-4" /> Register / Bulk Import
          </button>
        )}
      </div>

      {/* Filters Bar */}
      <div className="card-soft p-4 grid sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
        <div className="relative lg:col-span-2">
          <Search className="size-3.5 text-[#5B6864] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ID, qualification..."
            className="w-full h-9 rounded-full border border-[#D8CFC4] pl-8 pr-3 bg-white"
          />
        </div>
        <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)} className="h-9 rounded-full border border-[#D8CFC4] px-3 bg-white">
          <option value="all">All Cities</option>
          <option value="Bengaluru">Bengaluru</option>
          <option value="Chennai">Chennai</option>
          <option value="Hyderabad">Hyderabad</option>
          <option value="Coimbatore">Coimbatore</option>
        </select>
        <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="h-9 rounded-full border border-[#D8CFC4] px-3 bg-white">
          <option value="all">All Branches</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>{b.branch_name}</option>
          ))}
        </select>
        <select value={verifyFilter} onChange={(e) => setVerifyFilter(e.target.value)} className="h-9 rounded-full border border-[#D8CFC4] px-3 bg-white">
          <option value="all">All Verification</option>
          <option value="verified">Verified</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
        </select>
        <select value={availFilter} onChange={(e) => setAvailFilter(e.target.value)} className="h-9 rounded-full border border-[#D8CFC4] px-3 bg-white">
          <option value="all">All Availability</option>
          <option value="available">Available</option>
          <option value="busy">Deployed / Busy</option>
          <option value="pending_confirmation">Pending Confirmation</option>
        </select>
        <select value={qualFilter} onChange={(e) => setQualFilter(e.target.value)} className="h-9 rounded-full border border-[#D8CFC4] px-3 bg-white lg:col-span-2">
          <option value="all">All Scope Qualifications</option>
          <option value="non_clinical">Non-Clinical Saha / GDA / Attendant</option>
          <option value="nurse">GNM / B.Sc Registered Nurse</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <PartnerEmptyState
          icon={<Users className="size-6" />}
          title="No affiliated Sahas matching filter"
          description="Register Sahas individually or bulk-import trained candidates to populate your verified partner workforce."
        />
      ) : (
        <>
          {/* Desktop Data Table */}
          <div className="hidden md:block card-soft p-5 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-[#E8E2D9] text-[#5B6864]">
                <tr>
                  <th className="py-2.5 pr-3">Saha</th>
                  <th className="pr-3">Location / Branch</th>
                  <th className="pr-3">Qualifications &amp; Exp</th>
                  <th className="pr-3">Availability</th>
                  <th className="pr-3">LifeSakhi Verification</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => {
                  const sp = a.saha_profiles || {};
                  return (
                    <tr key={a.id} className="border-b border-[#F2ECE4] hover:bg-[#FAF7F2]/60">
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-[#1F2B28]">{sp.full_name || "—"}</p>
                        <p className="font-mono text-[11px] text-[#1F4E46]">{a.attendant_id}</p>
                      </td>
                      <td className="pr-3 text-[#5B6864]">
                        <p>{sp.city || "—"}</p>
                        {a.branch_id && (
                          <p className="text-[11px]">{branchNameById.get(a.branch_id) || "Branch"}</p>
                        )}
                      </td>
                      <td className="pr-3">
                        <p className="font-medium text-[#1F2B28]">{sp.qualifications || "General Care"}</p>
                        <p className="text-[11px] text-[#5B6864]">{sp.experience || "Experienced"}</p>
                      </td>
                      <td className="pr-3">
                        <PartnerStatusBadge status={sp.availability_status || "unknown"} />
                      </td>
                      <td className="pr-3">
                        <PartnerStatusBadge status={sp.verification_status || "pending"} />
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => setSelectedAff(a)}
                          className="rounded-full border border-[#D8CFC4] bg-white hover:bg-[#E8F1EE] px-3 py-1 font-semibold text-[#1F4E46]"
                        >
                          Manage Profile
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Responsive Cards */}
          <div className="md:hidden space-y-3 text-xs">
            {filtered.map((a) => {
              const sp = a.saha_profiles || {};
              return (
                <div key={a.id} className="card-soft p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm text-[#1F2B28]">{sp.full_name}</p>
                      <p className="font-mono text-[#1F4E46]">{a.attendant_id}</p>
                    </div>
                    <PartnerStatusBadge status={sp.verification_status || "pending"} />
                  </div>
                  <p className="text-[#5B6864]">
                    {sp.city} · {sp.qualifications || "Caregiver"} · {a.contract_type?.replace(/_/g, " ")}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedAff(a)}
                    className="w-full rounded-full bg-[#1F4E46] text-white py-2 font-semibold"
                  >
                    Open Saha Profile
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Comprehensive Saha Profile Modal */}
      {selectedAff && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-3xl border border-[#E8E2D9] max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-5 shadow-2xl text-xs">
            <div className="flex items-start justify-between gap-4 border-b border-[#F2ECE4] pb-4">
              <div>
                <span className="font-mono font-bold text-[#1F4E46]">{selectedAff.attendant_id}</span>
                <h3 className="font-display text-2xl font-semibold text-[#1F2B28]">
                  {selectedAff.saha_profiles?.full_name}
                </h3>
                <p className="text-[#5B6864]">
                  {selectedAff.saha_profiles?.city} · {selectedAff.saha_profiles?.qualifications || "Caregiver"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAff(null)}
                aria-label="Close Saha profile"
                className="size-9 rounded-full border border-[#E8E2D9] grid place-items-center"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Multi-Dimension Verification Breakdown */}
            <div className="rounded-2xl bg-[#FAF7F2] border border-[#E8E2D9] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#1F4E46] flex items-center gap-1.5">
                  <ShieldCheck className="size-4" /> Multi-Dimension Credential Tracking
                </span>
                <PartnerStatusBadge status={selectedAff.saha_profiles?.verification_status || "pending"} />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {["identity", "address", "police", "training", "qualification"].map((dim) => {
                  const status =
                    selectedAff.saha_profiles?.verification_breakdown?.[dim] ||
                    (selectedAff.saha_profiles?.verification_status === "verified" ? "verified" : "not_submitted");
                  return (
                    <div key={dim} className="rounded-xl bg-white border border-[#E8E2D9] p-2.5 text-center space-y-1">
                      <span className="text-[10px] font-bold uppercase text-[#5B6864] block">{dim}</span>
                      <PartnerStatusBadge status={status} />
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#5B6864]">
                Final verification is granted exclusively by LifeSakhi Admin after reviewing attached evidence.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-[#E8E2D9] p-4 space-y-1.5">
                <p className="font-bold uppercase text-[#5B6864]">Skills, Training &amp; Languages</p>
                <p><strong>Skills:</strong> {Array.isArray(selectedAff.saha_profiles?.skills) ? selectedAff.saha_profiles.skills.join(", ") || "General Care" : "General Care"}</p>
                <p><strong>Languages:</strong> {Array.isArray(selectedAff.saha_profiles?.languages) ? selectedAff.saha_profiles.languages.join(", ") || "English" : "English"}</p>
                <p>
                  <strong>Training Records:</strong>{" "}
                  {trainingRows.filter((t) => t.attendant_id === selectedAff.attendant_id).length} module(s)
                </p>
              </div>
              <div className="rounded-2xl border border-[#E8E2D9] p-4 space-y-1.5">
                <p className="font-bold uppercase text-[#5B6864]">Deployments &amp; Availability</p>
                <p><strong>Current Status:</strong> {selectedAff.saha_profiles?.availability_status || "pending"}</p>
                <p>
                  <strong>Availability Entries:</strong>{" "}
                  {availabilityRows.filter((av) => av.attendant_id === selectedAff.attendant_id).length}
                </p>
                <p>
                  <strong>Deployments:</strong>{" "}
                  {deployments.filter((d) => d.attendant_id === selectedAff.attendant_id).length}
                </p>
              </div>
            </div>

            {canManage && (
              <div className="rounded-2xl border border-[#E8E2D9] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <select
                    value={docUploadType}
                    onChange={(e) => setDocUploadType(e.target.value)}
                    className="h-9 rounded-xl border border-[#D8CFC4] px-3 bg-white"
                  >
                    <option value="identity_proof">Identity Document</option>
                    <option value="address_proof">Address Proof</option>
                    <option value="police_verification">Police Verification Certificate</option>
                    <option value="qualification_certificate">Qualification / GNM Certificate</option>
                    <option value="training_certificate">Training Certificate</option>
                  </select>
                </div>
                <label className="rounded-full bg-[#1F4E46] text-white px-4 py-2 font-semibold cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="size-3.5" />
                  <span>{uploadingDoc ? "Uploading..." : "Attach Verification Document"}</span>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    disabled={uploadingDoc}
                    onChange={(e) => handleSahaDocUpload(e, selectedAff.attendant_id)}
                    className="sr-only"
                  />
                </label>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function RegisterSahaModule({
  orgId,
  orgName,
  userId,
  affiliations,
  branches,
  onRefresh,
  onMsg,
}: {
  orgId: string;
  orgName: string;
  userId: string;
  affiliations: any[];
  branches: any[];
  onRefresh: () => Promise<void>;
  onMsg: (msg: string) => void;
}) {
  const [mode, setMode] = useState<"single" | "bulk">("single");
  const [form, setForm] = useState({
    full_name: "",
    date_of_birth: "",
    email: "",
    phone: "",
    emergency_contact: "",
    address: "",
    city: "Bengaluru",
    branch_id: branches[0]?.id || "",
    qualifications: "GDA / Elder Care",
    experience: "2 years",
    skills: "Elderly Companionship, Mobility Assistance",
    languages: "English, Kannada",
    contract_type: "partner_sourced",
    training_module: "",
    training_provider: orgName || "",
  });
  const [submitting, setSubmitting] = useState(false);

  // Bulk CSV onboarding state
  const [csvRows, setCsvRows] = useState<BulkSahaRow[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const isNurseScope = /(gnm|b\.?sc|nurse|rn|nursing)/i.test(form.qualifications);

  async function handleSingleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !orgId) return;
    setSubmitting(true);
    try {
      const attendantId = `SAHA-${Date.now().toString(36).toUpperCase()}`;
      const { error: sErr } = await supabase.from("saha_profiles").insert({
        attendant_id: attendantId,
        full_name: form.full_name.trim(),
        date_of_birth: form.date_of_birth || null,
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        emergency_contact: form.emergency_contact.trim() || null,
        address: form.address.trim() || null,
        city: form.city,
        qualifications: form.qualifications.trim(),
        experience: form.experience.trim(),
        skills: form.skills.split(",").map((s) => s.trim()).filter(Boolean),
        languages: form.languages.split(",").map((s) => s.trim()).filter(Boolean),
        verification_status: "pending",
        availability_status: "pending_confirmation",
      });
      if (sErr) {
        onMsg(`Registration note: ${sErr.message}`);
        return;
      }

      const { error: aErr } = await supabase.from("partner_workforce_affiliations").insert({
        attendant_id: attendantId,
        organisation_id: orgId,
        branch_id: form.branch_id || null,
        affiliation_status: "active",
        contract_type: form.contract_type,
        verification_status: "pending",
        created_by: userId || null,
      });

      if (form.training_module.trim()) {
        await supabase.from("saha_training").insert({
          attendant_id: attendantId,
          module_name: form.training_module.trim(),
          provider_name: form.training_provider.trim() || orgName,
          status: "completed",
          completed_at: new Date().toISOString(),
        });
      }

      if (aErr) {
        onMsg(`Saha created (${attendantId}), affiliation note: ${aErr.message}`);
      } else {
        onMsg(`Saha ${form.full_name} (${attendantId}) onboarded cleanly. Verification remains pending Admin review.`);
        setForm({ ...form, full_name: "", email: "", phone: "", date_of_birth: "", emergency_contact: "", address: "", training_module: "" });
        await onRefresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  function downloadCsvTemplate() {
    const csv = [
      "full_name,email,phone,city,qualifications,contract_type,skills,languages",
      "Lakshmi Devi,lakshmi.saha@example.com,9876543210,Bengaluru,GDA / Elderly Care,partner_sourced,Mobility Assistance|Daily Living,Kannada|English",
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lifesakhi_saha_bulk_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      const existingEmails = new Set(
        affiliations.map((a) => String(a.saha_profiles?.email || "").toLowerCase()).filter(Boolean)
      );
      const existingPhones = new Set(
        affiliations.map((a) => String(a.saha_profiles?.phone || "").replace(/\D/g, "").slice(-10)).filter(Boolean)
      );
      setCsvRows(parseAndValidateBulkCsv(text, existingEmails, existingPhones));
    };
    reader.readAsText(file);
  }

  async function importValidCsvRows() {
    if (!supabase || !orgId) return;
    const valid = csvRows.filter((r) => r.errors.length === 0);
    if (valid.length === 0) return;
    setBulkBusy(true);
    let okCount = 0;
    try {
      for (const row of valid) {
        const attendantId = `SAHA-${Date.now().toString(36).toUpperCase()}-${row.rowNum}`;
        const { error: sErr } = await supabase.from("saha_profiles").insert({
          attendant_id: attendantId,
          full_name: row.full_name,
          email: row.email,
          phone: row.phone,
          city: row.city,
          qualifications: row.qualifications,
          skills: row.skills.split("|").map((s) => s.trim()).filter(Boolean),
          languages: row.languages.split("|").map((s) => s.trim()).filter(Boolean),
          verification_status: "pending",
          availability_status: "pending_confirmation",
        });
        if (!sErr) {
          await supabase.from("partner_workforce_affiliations").insert({
            attendant_id: attendantId,
            organisation_id: orgId,
            affiliation_status: "active",
            contract_type: row.contract_type,
            verification_status: "pending",
            created_by: userId || null,
          });
          okCount++;
        }
      }
      onMsg(`Bulk import complete: ${okCount} of ${valid.length} valid Sahas registered (pending Admin verification).`);
      setCsvRows([]);
      await onRefresh();
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#5B3758]">
            Workforce Onboarding
          </span>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#1F2B28]">
            Register &amp; Bulk Import Sahas
          </h2>
        </div>

        <div className="flex gap-2 text-xs">
          <button
            type="button"
            onClick={() => setMode("single")}
            className={`rounded-full px-4 py-2 font-semibold border ${
              mode === "single" ? "bg-[#1F4E46] text-white border-[#1F4E46]" : "bg-white border-[#D8CFC4]"
            }`}
          >
            Individual Registration
          </button>
          <button
            type="button"
            onClick={() => setMode("bulk")}
            className={`rounded-full px-4 py-2 font-semibold border ${
              mode === "bulk" ? "bg-[#1F4E46] text-white border-[#1F4E46]" : "bg-white border-[#D8CFC4]"
            }`}
          >
            Bulk CSV Onboarding
          </button>
        </div>
      </div>

      {mode === "single" ? (
        <form onSubmit={handleSingleSubmit} className="card-soft p-6 space-y-5 text-xs">
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="font-semibold text-[#1F2B28]">Full Name *</label>
              <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3" />
            </div>
            <div>
              <label className="font-semibold text-[#1F2B28]">Date of Birth</label>
              <input type="date" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3" />
            </div>
            <div>
              <label className="font-semibold text-[#1F2B28]">Email *</label>
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3" />
            </div>
            <div>
              <label className="font-semibold text-[#1F2B28]">Phone / WhatsApp *</label>
              <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3" />
            </div>
            <div>
              <label className="font-semibold text-[#1F2B28]">Emergency Contact</label>
              <input value={form.emergency_contact} onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })} className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3" />
            </div>
            <div>
              <label className="font-semibold text-[#1F2B28]">Primary City *</label>
              <select value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white">
                <option>Bengaluru</option><option>Chennai</option><option>Hyderabad</option><option>Coimbatore</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="font-semibold text-[#1F2B28]">Qualification Category</label>
              <select value={form.qualifications} onChange={(e) => setForm({ ...form, qualifications: e.target.value })} className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white">
                <option value="GDA / Elder Care">GDA / Elderly Care Companion (Non-Clinical)</option>
                <option value="Postnatal & Newborn Attendant">Postnatal &amp; Newborn Care Attendant</option>
                <option value="Hospital Bedside Attendant">Hospital Bedside Attendant</option>
                <option value="GNM Registered Nurse">GNM Registered Nurse (Clinical)</option>
                <option value="B.Sc Nursing">B.Sc Nursing Graduate (Clinical)</option>
              </select>
            </div>
            <div>
              <label className="font-semibold text-[#1F2B28]">Affiliated Branch</label>
              <select value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })} className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white">
                <option value="">Main Organisation Hub</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.branch_name} ({b.city})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold text-[#1F2B28]">Engagement Arrangement</label>
              <select value={form.contract_type} onChange={(e) => setForm({ ...form, contract_type: e.target.value })} className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white">
                <option value="partner_sourced">Partner Sourced</option>
                <option value="shg_member">SHG Member</option>
                <option value="contract_agency">Contract Agency</option>
              </select>
            </div>
          </div>

          {isNurseScope && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-amber-950 flex items-start gap-2">
              <AlertTriangle className="size-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                Clinical Nursing Scope: Ensure valid State Nursing Council registration certificates are attached after registration. LifeSakhi Admin must independently verify nursing credentials before clinical deployment.
              </span>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="font-semibold text-[#1F2B28]">Core Skills (comma separated)</label>
              <input value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3" />
            </div>
            <div>
              <label className="font-semibold text-[#1F2B28]">Spoken Languages (comma separated)</label>
              <input value={form.languages} onChange={(e) => setForm({ ...form, languages: e.target.value })} className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3" />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="font-semibold text-[#1F2B28]">Completed Training Programme (Optional)</label>
              <input value={form.training_module} onChange={(e) => setForm({ ...form, training_module: e.target.value })} placeholder="e.g., GDA Certified Elderly Support" className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3" />
            </div>
            <div>
              <label className="font-semibold text-[#1F2B28]">Training Provider</label>
              <input value={form.training_provider} onChange={(e) => setForm({ ...form, training_provider: e.target.value })} className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3" />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="rounded-full bg-[#1F4E46] hover:bg-[#173d36] text-white px-7 py-2.5 font-semibold"
          >
            {submitting ? "Submitting..." : "Register Saha to Central Network"}
          </button>
        </form>
      ) : (
        <section className="card-soft p-6 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2ECE4] pb-4">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#1F2B28]">Bulk CSV Onboarding &amp; Validation</h3>
              <p className="text-[#5B6864] mt-0.5">
                Validates duplicate email/phone records and rows before submitting. Never auto-verifies credentials.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={downloadCsvTemplate}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CFC4] bg-white px-4 py-2 font-semibold text-[#1F2B28]"
              >
                <Download className="size-3.5" /> Download CSV Template
              </button>
              <label className="inline-flex items-center gap-1.5 rounded-full bg-[#1F4E46] text-white px-4 py-2 font-semibold cursor-pointer">
                <FileSpreadsheet className="size-3.5" /> Upload CSV File
                <input type="file" accept=".csv" onChange={handleCsvFile} className="sr-only" />
              </label>
            </div>
          </div>

          {csvRows.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Parsed <strong>{csvRows.length}</strong> rows ·{" "}
                  <strong className="text-emerald-700">{csvRows.filter((r) => r.errors.length === 0).length} valid</strong> ·{" "}
                  <strong className="text-red-700">{csvRows.filter((r) => r.errors.length > 0).length} with errors</strong>
                </span>
                <button
                  type="button"
                  disabled={bulkBusy || csvRows.every((r) => r.errors.length > 0)}
                  onClick={importValidCsvRows}
                  className="rounded-full bg-[#C46A4E] text-white px-5 py-2 font-semibold disabled:opacity-50"
                >
                  {bulkBusy ? "Importing..." : `Import ${csvRows.filter((r) => r.errors.length === 0).length} Valid Records`}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="border-b border-[#E8E2D9] text-[#5B6864]">
                    <tr><th className="py-2">Row</th><th>Name</th><th>Email</th><th>City</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {csvRows.map((r) => (
                      <tr key={r.rowNum} className="border-b border-[#F2ECE4]">
                        <td className="py-2">{r.rowNum}</td>
                        <td className="font-medium">{r.full_name || "—"}</td>
                        <td>{r.email || "—"}</td>
                        <td>{r.city}</td>
                        <td>
                          {r.errors.length === 0 ? (
                            <span className="text-emerald-700 font-semibold inline-flex items-center gap-1"><CheckCircle2 className="size-3.5" /> Ready</span>
                          ) : (
                            <span className="text-red-700 font-semibold">{r.errors.join("; ")}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export function AvailabilityModule({
  orgId,
  affiliations,
  availabilityRows,
  capacityOffers,
  services,
  skillsCatalog,
  canManage,
  onRefresh,
  onMsg,
}: {
  orgId: string;
  affiliations: any[];
  availabilityRows: any[];
  capacityOffers: any[];
  services: any[];
  skillsCatalog: any[];
  canManage: boolean;
  onRefresh: () => Promise<void>;
  onMsg: (msg: string) => void;
}) {
  const [slotForm, setSlotForm] = useState({
    attendant_id: affiliations[0]?.attendant_id || "",
    available_date: "",
    start_time: "08:00",
    end_time: "18:00",
    availability_status: "available",
    leave_reason: "",
  });
  const [capForm, setCapForm] = useState({
    service_id: "elderly-care",
    skill_code: "elderly-companionship",
    city: "Bengaluru",
    operational_area: "",
    available_date: "",
    shift_slot: "morning",
    eligible_count: 2,
  });

  async function saveAvailabilitySlot(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !slotForm.attendant_id || !slotForm.available_date) return;
    const { error } = await supabase.from("saha_availability").insert({
      availability_id: `AVL-${Date.now().toString(36).toUpperCase()}`,
      attendant_id: slotForm.attendant_id,
      available_date: slotForm.available_date,
      start_time: slotForm.start_time,
      end_time: slotForm.end_time,
      availability_status: slotForm.availability_status,
      leave_reason: slotForm.availability_status === "unavailable" ? slotForm.leave_reason : null,
    });
    if (error) onMsg(`Availability update note: ${error.message}`);
    else {
      onMsg(`Schedule recorded for ${slotForm.attendant_id} on ${slotForm.available_date}.`);
      await onRefresh();
    }
  }

  async function publishCapacityOffer(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !orgId || !capForm.available_date) return;
    const { error } = await supabase.from("partner_capacity_offers").insert({
      organisation_id: orgId,
      ...capForm,
      eligible_count: Number(capForm.eligible_count) || 1,
      status: "active",
    });
    if (error) onMsg(`Capacity note: ${error.message}`);
    else {
      onMsg(`Capacity offer (${capForm.eligible_count} slots in ${capForm.city}) published.`);
      await onRefresh();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-[#5B3758]">Scheduling &amp; Capacity</span>
        <h2 className="mt-1 font-display text-2xl font-semibold text-[#1F2B28]">
          Workforce Availability &amp; Regional Capacity
        </h2>
      </div>

      <div className="grid lg:grid-cols-2 gap-6 text-xs">
        {canManage && (
          <form onSubmit={saveAvailabilitySlot} className="card-soft p-6 space-y-3">
            <h3 className="font-display text-lg font-semibold flex items-center gap-2">
              <CalendarClock className="size-4 text-[#1F4E46]" /> Set Individual Saha Availability / Leave
            </h3>
            <select
              required
              value={slotForm.attendant_id}
              onChange={(e) => setSlotForm({ ...slotForm, attendant_id: e.target.value })}
              className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white"
            >
              <option value="">Select Saha...</option>
              {affiliations.map((a) => (
                <option key={a.attendant_id} value={a.attendant_id}>
                  {a.saha_profiles?.full_name} ({a.attendant_id})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-2">
              <input type="date" required value={slotForm.available_date} onChange={(e) => setSlotForm({ ...slotForm, available_date: e.target.value })} className="h-10 rounded-xl border border-[#D8CFC4] px-2.5" />
              <input type="time" value={slotForm.start_time} onChange={(e) => setSlotForm({ ...slotForm, start_time: e.target.value })} className="h-10 rounded-xl border border-[#D8CFC4] px-2.5" />
              <input type="time" value={slotForm.end_time} onChange={(e) => setSlotForm({ ...slotForm, end_time: e.target.value })} className="h-10 rounded-xl border border-[#D8CFC4] px-2.5" />
            </div>
            <select
              value={slotForm.availability_status}
              onChange={(e) => setSlotForm({ ...slotForm, availability_status: e.target.value })}
              className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white"
            >
              <option value="available">Available for Deployment</option>
              <option value="unavailable">On Leave / Temporary Unavailability</option>
            </select>
            {slotForm.availability_status === "unavailable" && (
              <input
                value={slotForm.leave_reason}
                onChange={(e) => setSlotForm({ ...slotForm, leave_reason: e.target.value })}
                placeholder="Reason for leave / unavailability"
                className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3"
              />
            )}
            <button type="submit" className="rounded-full bg-[#1F4E46] text-white px-5 py-2 font-semibold">
              Save Availability Record
            </button>
          </form>
        )}

        {canManage && (
          <form onSubmit={publishCapacityOffer} className="card-soft p-6 space-y-3">
            <h3 className="font-display text-lg font-semibold flex items-center gap-2">
              <Award className="size-4 text-[#C46A4E]" /> Publish City Capacity Pool
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <select value={capForm.service_id} onChange={(e) => setCapForm({ ...capForm, service_id: e.target.value })} className="h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white">
                {(services.length > 0 ? services : [{ service_id: "elderly-care", title: "Elderly Care" }]).map((s) => (
                  <option key={s.service_id} value={s.service_id}>{s.title}</option>
                ))}
              </select>
              <select value={capForm.skill_code} onChange={(e) => setCapForm({ ...capForm, skill_code: e.target.value })} className="h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white">
                {(skillsCatalog.length > 0 ? skillsCatalog : [{ skill_code: "elderly-companionship", display_name: "Elderly Care" }]).map((sk) => (
                  <option key={sk.skill_code} value={sk.skill_code}>{sk.display_name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select value={capForm.city} onChange={(e) => setCapForm({ ...capForm, city: e.target.value })} className="h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white">
                <option>Bengaluru</option><option>Chennai</option><option>Hyderabad</option><option>Coimbatore</option>
              </select>
              <input type="date" required value={capForm.available_date} onChange={(e) => setCapForm({ ...capForm, available_date: e.target.value })} className="h-10 rounded-xl border border-[#D8CFC4] px-2.5" />
              <input type="number" min={1} value={capForm.eligible_count} onChange={(e) => setCapForm({ ...capForm, eligible_count: Number(e.target.value) })} placeholder="Count" className="h-10 rounded-xl border border-[#D8CFC4] px-2.5" />
            </div>
            <button type="submit" className="rounded-full bg-[#C46A4E] text-white px-5 py-2 font-semibold">
              Publish Pool Capacity
            </button>
          </form>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-6 text-xs">
        <section className="card-soft p-5 space-y-3">
          <h3 className="font-display text-base font-semibold">Saha Date Availability &amp; Leave ({availabilityRows.length})</h3>
          {availabilityRows.length === 0 ? (
            <p className="text-[#5B6864]">No individual date availability rows submitted yet.</p>
          ) : (
            <ul className="space-y-2">
              {availabilityRows.slice(0, 12).map((av) => (
                <li key={av.availability_id} className="rounded-xl bg-[#FAF7F2] p-3 flex justify-between items-center">
                  <div>
                    <span className="font-mono font-bold text-[#1F4E46]">{av.attendant_id}</span> ·{" "}
                    <span>{av.available_date} ({av.start_time || "08:00"}–{av.end_time || "18:00"})</span>
                  </div>
                  <PartnerStatusBadge status={av.availability_status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-soft p-5 space-y-3">
          <h3 className="font-display text-base font-semibold">Active Capacity Offers ({capacityOffers.length})</h3>
          {capacityOffers.length === 0 ? (
            <p className="text-[#5B6864]">No structured capacity offers posted yet.</p>
          ) : (
            <ul className="space-y-2">
              {capacityOffers.slice(0, 12).map((c) => (
                <li key={c.id} className="rounded-xl bg-[#FAF7F2] p-3 flex justify-between items-center">
                  <span>{c.available_date} · {c.city} ({c.shift_slot}) · <strong>{c.eligible_count} slots</strong></span>
                  <PartnerStatusBadge status={c.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export function TrainingModule({
  orgName,
  affiliations,
  trainingRows,
  canManage,
  onRefresh,
  onMsg,
}: {
  orgName: string;
  affiliations: any[];
  trainingRows: any[];
  canManage: boolean;
  onRefresh: () => Promise<void>;
  onMsg: (msg: string) => void;
}) {
  const [form, setForm] = useState({
    attendant_id: affiliations[0]?.attendant_id || "",
    module_name: "Elderly Hygiene & Safe Transfer",
    provider_name: orgName || "",
    status: "completed",
    expires_at: "",
  });

  async function addTraining(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !form.attendant_id) return;
    const { error } = await supabase.from("saha_training").insert({
      attendant_id: form.attendant_id,
      module_name: form.module_name.trim(),
      provider_name: form.provider_name.trim() || orgName,
      status: form.status,
      completed_at: form.status === "completed" ? new Date().toISOString() : null,
      expires_at: form.expires_at || null,
    });
    if (error) onMsg(`Training save note: ${error.message}`);
    else {
      onMsg(`Training record added for ${form.attendant_id}.`);
      await onRefresh();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-[#5B3758]">Skill Development</span>
        <h2 className="mt-1 font-display text-2xl font-semibold text-[#1F2B28]">
          Training &amp; Qualification Programmes ({trainingRows.length})
        </h2>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 text-xs">
        {canManage && (
          <form onSubmit={addTraining} className="lg:col-span-5 card-soft p-6 space-y-3">
            <h3 className="font-display text-lg font-semibold flex items-center gap-2">
              <GraduationCap className="size-4 text-[#1F4E46]" /> Log Training Enrolment / Completion
            </h3>
            <select required value={form.attendant_id} onChange={(e) => setForm({ ...form, attendant_id: e.target.value })} className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white">
              <option value="">Select Saha...</option>
              {affiliations.map((a) => (
                <option key={a.attendant_id} value={a.attendant_id}>{a.saha_profiles?.full_name} ({a.attendant_id})</option>
              ))}
            </select>
            <input required value={form.module_name} onChange={(e) => setForm({ ...form, module_name: e.target.value })} placeholder="Training Module Name *" className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3" />
            <input value={form.provider_name} onChange={(e) => setForm({ ...form, provider_name: e.target.value })} placeholder="Training Provider / Institution" className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3" />
            <div className="grid grid-cols-2 gap-2">
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white">
                <option value="assigned">Enrolled / Assigned</option>
                <option value="completed">Completed</option>
              </select>
              <input type="date" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} aria-label="Certificate expiry date" className="h-10 rounded-xl border border-[#D8CFC4] px-3" />
            </div>
            <button type="submit" className="w-full h-10 rounded-full bg-[#1F4E46] text-white font-semibold">
              Record Training
            </button>
          </form>
        )}

        <section className={`${canManage ? "lg:col-span-7" : "lg:col-span-12"} card-soft p-6 space-y-3`}>
          <h3 className="font-display text-lg font-semibold">Training Records</h3>
          {trainingRows.length === 0 ? (
            <PartnerEmptyState
              icon={<GraduationCap className="size-6" />}
              title="No training records yet"
              description="Track GDA training, postnatal support certification, and refresher courses across your affiliated workforce."
            />
          ) : (
            <div className="space-y-2">
              {trainingRows.map((tr) => (
                <div key={tr.id} className="rounded-2xl border border-[#E8E2D9] bg-[#FAF7F2] p-3.5 flex justify-between items-center gap-2">
                  <div>
                    <p className="font-semibold text-[#1F2B28]">{tr.module_name}</p>
                    <p className="text-[#5B6864]">
                      Saha: <span className="font-mono text-[#1F4E46]">{tr.attendant_id}</span> · Provider:{" "}
                      {tr.provider_name || orgName}
                      {tr.expires_at ? ` · Renew by ${tr.expires_at}` : ""}
                    </p>
                  </div>
                  <PartnerStatusBadge status={tr.status} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
