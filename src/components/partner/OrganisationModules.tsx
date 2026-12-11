import { useState } from "react";
import {
  Building2,
  CheckCircle2,
  Download,
  FileText,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Upload,
  UserCog,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import {
  canEditOrganisation,
  type PartnerPermissionRole,
} from "../../lib/partnerPermissions";
import { ConfirmDialog, PartnerEmptyState, PartnerStatusBadge } from "./PartnerUi";

export function OrganisationProfileModule({
  org,
  documents,
  role,
  onRefresh,
  onMsg,
}: {
  org: any;
  documents: any[];
  role: PartnerPermissionRole;
  onRefresh: () => Promise<void>;
  onMsg: (msg: string) => void;
}) {
  const editable = canEditOrganisation(role);
  const [form, setForm] = useState({
    name: org?.name || "",
    phone: org?.phone || "",
    website: org?.website || "",
    address: org?.address || "",
    city: org?.city || "Bengaluru",
    state: org?.state || "Karnataka",
    registration_number: org?.registration_number || "",
    establishment_year: org?.establishment_year ? String(org.establishment_year) : "",
    authorised_signatory: org?.authorised_signatory || "",
    description: org?.description || "",
    operating_cities: Array.isArray(org?.operating_cities) ? org.operating_cities.join(", ") : "",
    service_capabilities: Array.isArray(org?.service_capabilities) ? org.service_capabilities.join(", ") : "",
  });
  const [saving, setSaving] = useState(false);

  async function saveProfile(submitForReview: boolean) {
    if (!supabase || !org?.id || !editable) return;
    setSaving(true);
    try {
      const citiesArr = form.operating_cities
        .split(",")
        .map((s: string) => s.trim())
        .filter(Boolean);
      const capsArr = form.service_capabilities
        .split(",")
        .map((s: string) => s.trim())
        .filter(Boolean);

      const { error } = await supabase.rpc("update_partner_organisation_profile", {
        p_organisation_id: org.id,
        p_name: form.name,
        p_phone: form.phone,
        p_website: form.website,
        p_address: form.address,
        p_city: form.city,
        p_state: form.state,
        p_registration_number: form.registration_number,
        p_establishment_year: form.establishment_year ? Number(form.establishment_year) : null,
        p_authorised_signatory: form.authorised_signatory,
        p_description: form.description,
        p_operating_cities: citiesArr,
        p_service_capabilities: capsArr,
        p_submit_for_review: submitForReview,
      });

      if (error) {
        onMsg(`Profile update note: ${error.message}`);
      } else {
        onMsg(
          submitForReview
            ? "Organisation profile & compliance documents submitted for LifeSakhi Admin verification."
            : "Organisation profile updated successfully."
        );
        await onRefresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const verificationStages = [
    { label: "1. Registration", done: true },
    { label: "2. Profile Completion", done: Boolean(org?.registration_number && org?.address) },
    { label: "3. Compliance Document Submission", done: documents.length > 0 },
    {
      label: "4. Under LifeSakhi Admin Review",
      done: ["under_review", "verified"].includes(org?.verification_status || ""),
    },
    { label: "5. Verified Collaboration Active", done: org?.verification_status === "verified" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#5B3758]">
            Organisation Governance
          </span>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#1F2B28]">
            {org?.name || "Partner Organisation Profile"}
          </h2>
        </div>
        <PartnerStatusBadge status={org?.verification_status || "pending"} />
      </div>

      {/* Verification Lifecycle Bar */}
      <section className="card-soft p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[#1F4E46] flex items-center gap-1.5">
            <ShieldCheck className="size-4" /> Partner Verification Workflow (Admin Approval Controlled)
          </span>
          {org?.submitted_for_review_at && (
            <span className="text-[#5B6864]">
              Submitted: {new Date(org.submitted_for_review_at).toLocaleDateString("en-IN")}
            </span>
          )}
        </div>
        <div className="grid sm:grid-cols-5 gap-2 text-xs">
          {verificationStages.map((st) => (
            <div
              key={st.label}
              className={`rounded-xl border px-3 py-2.5 flex items-center gap-2 ${
                st.done ? "bg-[#E8F1EE] border-[#1F4E46]/30 text-[#1F4E46] font-semibold" : "bg-[#FAF7F2] border-[#E8E2D9] text-[#5B6864]"
              }`}
            >
              <CheckCircle2 className={`size-3.5 shrink-0 ${st.done ? "text-[#1F4E46]" : "text-stone-300"}`} />
              <span>{st.label}</span>
            </div>
          ))}
        </div>
        {org?.verification_notes && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950">
            <strong>Admin Review Note:</strong> {org.verification_notes}
          </div>
        )}
      </section>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveProfile(false);
        }}
        className="card-soft p-6 space-y-4 text-xs"
      >
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="font-semibold text-[#1F2B28]">Registered Organisation Name *</label>
            <input
              required
              disabled={!editable}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white disabled:bg-stone-50"
            />
          </div>
          <div>
            <label className="font-semibold text-[#1F2B28]">Category / Org Code</label>
            <input
              readOnly
              value={`${org?.category || "ngo"} · ${org?.org_code || ""}`}
              className="mt-1 w-full h-10 rounded-xl border border-[#E8E2D9] px-3 bg-[#FAF7F2] text-[#5B6864]"
            />
          </div>
          <div>
            <label className="font-semibold text-[#1F2B28]">Registration Number</label>
            <input
              disabled={!editable}
              value={form.registration_number}
              onChange={(e) => setForm({ ...form, registration_number: e.target.value })}
              placeholder="Trust / Society / CIN Reg No."
              className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white"
            />
          </div>
          <div>
            <label className="font-semibold text-[#1F2B28]">Year Established</label>
            <input
              type="number"
              disabled={!editable}
              value={form.establishment_year}
              onChange={(e) => setForm({ ...form, establishment_year: e.target.value })}
              placeholder="e.g. 2016"
              className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white"
            />
          </div>
          <div>
            <label className="font-semibold text-[#1F2B28]">Authorised Representative</label>
            <input
              disabled={!editable}
              value={form.authorised_signatory}
              onChange={(e) => setForm({ ...form, authorised_signatory: e.target.value })}
              placeholder="Signatory Name"
              className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white"
            />
          </div>
          <div>
            <label className="font-semibold text-[#1F2B28]">Contact Number</label>
            <input
              disabled={!editable}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white"
            />
          </div>
          <div>
            <label className="font-semibold text-[#1F2B28]">Official Website</label>
            <input
              disabled={!editable}
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              placeholder="https://"
              className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white"
            />
          </div>
          <div>
            <label className="font-semibold text-[#1F2B28]">Primary City</label>
            <input
              disabled={!editable}
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white"
            />
          </div>
          <div>
            <label className="font-semibold text-[#1F2B28]">State</label>
            <input
              disabled={!editable}
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="font-semibold text-[#1F2B28]">Operating Cities (comma separated)</label>
            <input
              disabled={!editable}
              value={form.operating_cities}
              onChange={(e) => setForm({ ...form, operating_cities: e.target.value })}
              placeholder="Bengaluru, Mysuru, Coimbatore"
              className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white"
            />
          </div>
          <div>
            <label className="font-semibold text-[#1F2B28]">Service Capabilities (comma separated)</label>
            <input
              disabled={!editable}
              value={form.service_capabilities}
              onChange={(e) => setForm({ ...form, service_capabilities: e.target.value })}
              placeholder="Elderly Care, GDA Training, SHG Workforce"
              className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white"
            />
          </div>
        </div>

        <div>
          <label className="font-semibold text-[#1F2B28]">Registered Office Address</label>
          <input
            disabled={!editable}
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3 bg-white"
          />
        </div>

        <div>
          <label className="font-semibold text-[#1F2B28]">Organisation Mission &amp; Workforce Overview</label>
          <textarea
            rows={3}
            disabled={!editable}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[#D8CFC4] p-3 bg-white"
          />
        </div>

        {editable && (
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-[#1F4E46] hover:bg-[#173d36] text-white px-6 py-2.5 font-semibold"
            >
              {saving ? "Saving..." : "Save Organisation Profile"}
            </button>
            {org?.verification_status !== "verified" && (
              <button
                type="button"
                disabled={saving}
                onClick={() => saveProfile(true)}
                className="rounded-full bg-[#C46A4E] hover:bg-[#ad593f] text-white px-6 py-2.5 font-semibold"
              >
                Submit for Admin Verification
              </button>
            )}
          </div>
        )}
      </form>
    </div>
  );
}

export function BranchesModule({
  orgId,
  branches,
  editable,
  onRefresh,
  onMsg,
}: {
  orgId: string;
  branches: any[];
  editable: boolean;
  onRefresh: () => Promise<void>;
  onMsg: (msg: string) => void;
}) {
  const [form, setForm] = useState({
    branch_name: "",
    city: "Bengaluru",
    state: "Karnataka",
    pincode: "",
    address: "",
    contact_person: "",
    contact_phone: "",
    operating_areas: "",
  });
  const [saving, setSaving] = useState(false);

  async function handleAddBranch(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !orgId) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("organisation_branches").insert({
        organisation_id: orgId,
        branch_name: form.branch_name.trim(),
        city: form.city,
        state: form.state,
        pincode: form.pincode.trim() || null,
        address: form.address.trim() || null,
        contact_person: form.contact_person.trim() || null,
        contact_phone: form.contact_phone.trim() || null,
        operating_areas: form.operating_areas
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      if (error) onMsg(`Branch save note: ${error.message}`);
      else {
        onMsg(`Branch "${form.branch_name}" added.`);
        setForm({ branch_name: "", city: "Bengaluru", state: "Karnataka", pincode: "", address: "", contact_person: "", contact_phone: "", operating_areas: "" });
        await onRefresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-[#5B3758]">Regional Operations</span>
        <h2 className="mt-1 font-display text-2xl font-semibold text-[#1F2B28]">
          Branches &amp; Operating Locations ({branches.length})
        </h2>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {editable && (
          <form onSubmit={handleAddBranch} className="lg:col-span-5 card-soft p-6 space-y-3 text-xs">
            <h3 className="font-display text-lg font-semibold flex items-center gap-2">
              <Plus className="size-4 text-[#C46A4E]" /> Add Partner Branch
            </h3>
            <input
              required
              value={form.branch_name}
              onChange={(e) => setForm({ ...form, branch_name: e.target.value })}
              placeholder="Branch Name (e.g. Indiranagar Training Centre) *"
              className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="City *"
                className="h-10 rounded-xl border border-[#D8CFC4] px-3"
              />
              <input
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                placeholder="PIN Code"
                className="h-10 rounded-xl border border-[#D8CFC4] px-3"
              />
            </div>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Street Address"
              className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                value={form.contact_person}
                onChange={(e) => setForm({ ...form, contact_person: e.target.value })}
                placeholder="Branch Coordinator"
                className="h-10 rounded-xl border border-[#D8CFC4] px-3"
              />
              <input
                value={form.contact_phone}
                onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                placeholder="Coordinator Phone"
                className="h-10 rounded-xl border border-[#D8CFC4] px-3"
              />
            </div>
            <input
              value={form.operating_areas}
              onChange={(e) => setForm({ ...form, operating_areas: e.target.value })}
              placeholder="Covered Zones (comma separated)"
              className="w-full h-10 rounded-xl border border-[#D8CFC4] px-3"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full h-10 rounded-full bg-[#1F4E46] text-white font-semibold"
            >
              {saving ? "Adding..." : "Save Branch"}
            </button>
          </form>
        )}

        <div className={`${editable ? "lg:col-span-7" : "lg:col-span-12"} space-y-3`}>
          {branches.length === 0 ? (
            <PartnerEmptyState
              icon={<MapPin className="size-6" />}
              title="No branches added yet"
              description="Add regional training centres or branch offices so Sahas can be assigned cleanly by operating hub."
            />
          ) : (
            branches.map((br) => (
              <div key={br.id} className="card-soft p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Building2 className="size-4 text-[#1F4E46]" />
                    <span className="font-display text-base font-semibold text-[#1F2B28]">{br.branch_name}</span>
                    <PartnerStatusBadge status={br.is_active ? "active" : "inactive"} />
                  </div>
                  <p className="text-[#5B6864]">
                    {br.city} {br.pincode ? `· ${br.pincode}` : ""} {br.address ? `· ${br.address}` : ""}
                  </p>
                  {br.contact_person && (
                    <p className="text-[#5B6864]">Lead: {br.contact_person} {br.contact_phone ? `(${br.contact_phone})` : ""}</p>
                  )}
                </div>
                {Array.isArray(br.operating_areas) && br.operating_areas.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {br.operating_areas.map((z: string) => (
                      <span key={z} className="rounded-full bg-[#E8F1EE] text-[#1F4E46] px-2.5 py-0.5 text-[10px] font-semibold">
                        {z}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function OrganisationMembersModule({
  members,
  currentRole,
  onRefresh,
  onMsg,
}: {
  members: any[];
  currentRole: PartnerPermissionRole;
  onRefresh: () => Promise<void>;
  onMsg: (msg: string) => void;
}) {
  const canManage = canEditOrganisation(currentRole);
  const [confirmDeactivate, setConfirmDeactivate] = useState<any | null>(null);

  async function updateMember(memberId: string, permissionRole: string, isActive: boolean) {
    if (!supabase || !canManage) return;
    const { error } = await supabase.rpc("manage_partner_member_role", {
      p_member_id: memberId,
      p_permission_role: permissionRole,
      p_is_active: isActive,
    });
    if (error) onMsg(`Member update note: ${error.message}`);
    else {
      onMsg("Organisation member permissions updated.");
      await onRefresh();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-[#5B3758]">Role-Based Access Control</span>
        <h2 className="mt-1 font-display text-2xl font-semibold text-[#1F2B28]">
          Authorised Organisation Members ({members.length})
        </h2>
        <p className="mt-1 text-xs text-[#5B6864]">
          Roles restrict operational, workforce, financial, and read-only views strictly inside your organisation.
        </p>
      </div>

      <section className="card-soft p-6 overflow-x-auto">
        {members.length === 0 ? (
          <PartnerEmptyState
            icon={<UserCog className="size-6" />}
            title="Primary Representative Active"
            description="Additional representatives linked to your organisation will appear here with role-based permissions."
          />
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="border-b border-[#E8E2D9] text-[#5B6864]">
              <tr>
                <th className="py-2.5 pr-4">Representative</th>
                <th className="pr-4">Email</th>
                <th className="pr-4">Permission Role</th>
                <th className="pr-4">Status</th>
                {canManage && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id} className="border-b border-[#F2ECE4]">
                  <td className="py-3 pr-4 font-semibold text-[#1F2B28]">
                    {m.full_name || m.auth_user_id?.slice(0, 8) || "Member"}
                  </td>
                  <td className="pr-4 text-[#5B6864]">{m.email || "Linked via Supabase Auth"}</td>
                  <td className="pr-4">
                    {canManage ? (
                      <select
                        value={m.permission_role || m.member_role || "partner_admin"}
                        onChange={(e) => updateMember(m.id, e.target.value, m.is_active !== false)}
                        aria-label="Member permission role"
                        className="h-8 rounded-lg border border-[#D8CFC4] bg-white px-2"
                      >
                        <option value="owner">Organisation Owner</option>
                        <option value="partner_admin">Organisation Admin</option>
                        <option value="workforce_manager">Workforce Manager</option>
                        <option value="operations_coordinator">Operations Coordinator</option>
                        <option value="finance_manager">Finance Manager</option>
                        <option value="viewer">Read-only Viewer</option>
                      </select>
                    ) : (
                      <span className="capitalize">{(m.permission_role || m.member_role || "viewer").replace(/_/g, " ")}</span>
                    )}
                  </td>
                  <td className="pr-4">
                    <PartnerStatusBadge status={m.is_active === false ? "declined" : "active"} />
                  </td>
                  {canManage && (
                    <td>
                      <button
                        type="button"
                        onClick={() => setConfirmDeactivate(m)}
                        className="text-xs font-semibold text-[#C46A4E] hover:underline"
                      >
                        {m.is_active === false ? "Reactivate" : "Suspend"}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(confirmDeactivate)}
        title={confirmDeactivate?.is_active === false ? "Reactivate Member?" : "Suspend Member Access?"}
        message="Suspended members immediately lose access to your Partner Organisation portal."
        confirmLabel={confirmDeactivate?.is_active === false ? "Reactivate" : "Suspend Access"}
        onCancel={() => setConfirmDeactivate(null)}
        onConfirm={async () => {
          if (confirmDeactivate) {
            await updateMember(
              confirmDeactivate.id,
              confirmDeactivate.permission_role || "viewer",
              confirmDeactivate.is_active === false
            );
            setConfirmDeactivate(null);
          }
        }}
      />
    </div>
  );
}

export function PartnerDocumentsModule({
  orgId,
  userId,
  documents,
  editable,
  onRefresh,
  onMsg,
}: {
  orgId: string;
  userId: string;
  documents: any[];
  editable: boolean;
  onRefresh: () => Promise<void>;
  onMsg: (msg: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [docType, setDocType] = useState("registration");
  const [title, setTitle] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [uploading, setUploading] = useState(false);

  const filtered = documents.filter((d) => {
    const typeOk = typeFilter === "all" || d.document_type === typeFilter;
    const q = search.trim().toLowerCase();
    const qOk = !q || `${d.title} ${d.document_type}`.toLowerCase().includes(q);
    return typeOk && qOk;
  });

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !supabase || !orgId) return;
    setUploading(true);
    try {
      const storagePath = `${orgId}/${docType}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error: stErr } = await supabase.storage.from("partner-documents").upload(storagePath, file);
      if (stErr) {
        onMsg(`Storage upload note: ${stErr.message}`);
        return;
      }
      const { error: dbErr } = await supabase.from("partner_documents").insert({
        organisation_id: orgId,
        document_type: docType,
        title: title.trim() || file.name,
        storage_path: storagePath,
        verification_status: "submitted",
        expires_at: expiresAt || null,
        uploaded_by: userId || null,
      });
      if (dbErr) onMsg(`Document record note: ${dbErr.message}`);
      else {
        setTitle("");
        setExpiresAt("");
        onMsg(`Compliance document "${title || file.name}" uploaded securely.`);
        await onRefresh();
      }
    } finally {
      setUploading(false);
    }
  }

  async function openSigned(storagePath?: string | null) {
    if (!supabase || !storagePath) return;
    const { data, error } = await supabase.storage.from("partner-documents").createSignedUrl(storagePath, 300);
    if (error || !data?.signedUrl) {
      onMsg("Could not generate secure document URL.");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-[#5B3758]">Partner Compliance Vault</span>
        <h2 className="mt-1 font-display text-2xl font-semibold text-[#1F2B28]">
          Verification, Agreements &amp; Documents ({documents.length})
        </h2>
      </div>

      {editable && (
        <div className="card-soft p-5 grid sm:grid-cols-4 gap-3 items-end text-xs">
          <div>
            <label className="font-semibold text-[#1F2B28]">Category</label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] bg-white px-3"
            >
              <option value="registration">Organisation Registration</option>
              <option value="mou_agreement">Partnership Agreement / MoU</option>
              <option value="compliance">Tax / 80G / Regulatory Record</option>
              <option value="saha_verification">Workforce Verification Bundle</option>
            </select>
          </div>
          <div>
            <label className="font-semibold text-[#1F2B28]">Document Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Trust Deed 2026"
              className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] bg-white px-3"
            />
          </div>
          <div>
            <label className="font-semibold text-[#1F2B28]">Expiry Date (Optional)</label>
            <input
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] bg-white px-3"
            />
          </div>
          <label className="h-10 rounded-full bg-[#1F4E46] hover:bg-[#173d36] text-white font-semibold flex items-center justify-center gap-2 cursor-pointer px-4">
            <Upload className="size-3.5" />
            <span>{uploading ? "Uploading..." : "Upload File (PDF/JPG)"}</span>
            <input type="file" accept=".pdf,.jpg,.jpeg,.png" disabled={uploading} onChange={handleUpload} className="sr-only" />
          </label>
        </div>
      )}

      <div className="flex flex-wrap gap-3 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="size-3.5 text-[#5B6864] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search compliance documents..."
            className="w-full h-10 rounded-full border border-[#D8CFC4] bg-white pl-9 pr-4"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-10 rounded-full border border-[#D8CFC4] bg-white px-4"
        >
          <option value="all">All Categories</option>
          <option value="registration">Organisation Registration</option>
          <option value="mou_agreement">Agreements / MoUs</option>
          <option value="compliance">Compliance Records</option>
          <option value="saha_verification">Workforce Records</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <PartnerEmptyState
          icon={<FileText className="size-6" />}
          title="No documents matching filter"
          description="Upload registration certificates, MoU agreements, and verification records cleanly to private storage."
        />
      ) : (
        <div className="space-y-2.5 text-xs">
          {filtered.map((d) => (
            <div key={d.id} className="card-soft p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-sm text-[#1F2B28]">{d.title}</span>
                  <PartnerStatusBadge status={d.verification_status} />
                </div>
                <p className="text-[#5B6864]">
                  Category: {d.document_type.replace(/_/g, " ")} · Uploaded{" "}
                  {new Date(d.created_at).toLocaleDateString("en-IN")}
                  {d.expires_at ? ` · Expires ${d.expires_at}` : ""}
                </p>
              </div>
              {d.storage_path && (
                <button
                  type="button"
                  onClick={() => openSigned(d.storage_path)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1F4E46] text-white px-4 py-1.5 font-semibold shrink-0"
                >
                  <Download className="size-3.5" /> Signed Download
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
