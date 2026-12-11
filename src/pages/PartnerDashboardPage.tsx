import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CalendarClock,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  FileText,
  GraduationCap,
  IndianRupee,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Send,
  Settings,
  ShieldCheck,
  UserCog,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { PARTNER_APP_CONFIG, supabase } from "../lib/supabase";
import {
  canAccessPartnerModule,
  canEditOrganisation,
  canManageWorkforce,
  canRespondRequests,
  resolveEffectiveRole,
  type PartnerNavId,
  type PartnerPermissionRole,
} from "../lib/partnerPermissions";
import { ChangePasswordModal } from "../components/ChangePasswordModal";
import { PartnerDashboardSkeleton, PartnerStatusBadge } from "../components/partner/PartnerUi";
import { PartnerOverviewSection } from "../components/partner/PartnerOverviewSection";
import {
  BranchesModule,
  OrganisationMembersModule,
  OrganisationProfileModule,
  PartnerDocumentsModule,
} from "../components/partner/OrganisationModules";
import {
  AvailabilityModule,
  RegisterSahaModule,
  SahaDirectoryModule,
  TrainingModule,
} from "../components/partner/WorkforceModules";
import {
  ProposalsAndDeploymentsModule,
  ServiceRequestsModule,
} from "../components/partner/CollaborationModules";
import {
  AnalyticsAndReportsModule,
  PartnerNotificationsModule,
  PartnerSupportAndSettingsModule,
  SettlementsModule,
} from "../components/partner/InsightsAndAccountModules";

export function filterReferralsForOrganisation<T extends { organisation_id: string }>(
  referrals: T[],
  organisationId: string
): T[] {
  return referrals.filter((r) => r.organisation_id === organisationId);
}

export function PartnerDashboardPage() {
  const navigate = useNavigate();
  const [userId, setUserId] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [repName, setRepName] = useState("Representative");
  const [profileId, setProfileId] = useState("");
  const [effectiveRole, setEffectiveRole] = useState<PartnerPermissionRole>("partner_admin");

  const [org, setOrg] = useState<any>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [affiliations, setAffiliations] = useState<any[]>([]);
  const [capacityOffers, setCapacityOffers] = useState<any[]>([]);
  const [workforceRequests, setWorkforceRequests] = useState<any[]>([]);
  const [requestResponses, setRequestResponses] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [deployments, setDeployments] = useState<any[]>([]);
  const [trainingRows, setTrainingRows] = useState<any[]>([]);
  const [availabilityRows, setAvailabilityRows] = useState<any[]>([]);
  const [settlements, setSettlements] = useState<any[]>([]);
  const [referrals, setReferrals] = useState<any[]>([]);
  const [bulkRequests, setBulkRequests] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [skillsCatalog, setSkillsCatalog] = useState<any[]>([]);

  const [tab, setTab] = useState<PartnerNavId>("dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [pwModalOpen, setPwModalOpen] = useState(false);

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
    setUserEmail(user.email || "");

    const [{ data: prof }, { data: svc }, { data: sk }, { data: member }] = await Promise.all([
      client.from("profiles").select("id, full_name").eq("auth_user_id", user.id).maybeSingle(),
      client.from("services").select("service_id, title").eq("is_active", true).order("title"),
      client.from("skills_catalogue").select("skill_code, display_name").eq("is_active", true).order("display_name"),
      client.from("organisation_members").select("*").eq("auth_user_id", user.id).maybeSingle(),
    ]);

    setProfileId(prof?.id || "");
    setRepName(prof?.full_name || user.user_metadata?.full_name || user.email?.split("@")[0] || "Representative");
    setServices(svc || []);
    setSkillsCatalog(sk || []);
    setEffectiveRole(resolveEffectiveRole(member));

    if (member?.organisation_id) {
      const orgId = member.organisation_id;
      const [
        { data: o },
        { data: mems },
        { data: aff },
        { data: cap },
        { data: wreq },
        { data: wsub },
        { data: setl },
        { data: r },
        { data: br },
        { data: d },
        { data: notifs },
        { data: tkts },
      ] = await Promise.all([
        client.from("organisations").select("*").eq("id", orgId).maybeSingle(),
        client.from("organisation_members").select("*").eq("organisation_id", orgId).order("created_at", { ascending: true }),
        client
          .from("partner_workforce_affiliations")
          .select(
            "*, saha_profiles(attendant_id, full_name, email, phone, city, qualifications, experience, skills, languages, verification_status, availability_status)"
          )
          .eq("organisation_id", orgId)
          .order("created_at", { ascending: false }),
        client.from("partner_capacity_offers").select("*").eq("organisation_id", orgId).order("available_date", { ascending: true }),
        client.from("partner_workforce_requests").select("*").order("created_at", { ascending: false }),
        client.from("partner_workforce_submissions").select("*").eq("organisation_id", orgId).order("created_at", { ascending: false }),
        client.from("partner_settlements").select("*").eq("organisation_id", orgId).order("created_at", { ascending: false }),
        client.from("partner_referrals").select("*").eq("organisation_id", orgId).order("created_at", { ascending: false }),
        client.from("institutional_requests").select("*").eq("organisation_id", orgId).order("created_at", { ascending: false }),
        client.from("partner_documents").select("*").eq("organisation_id", orgId).order("created_at", { ascending: false }),
        prof?.id
          ? client.from("notifications").select("*").eq("recipient_profile_id", prof.id).order("created_at", { ascending: false }).limit(40)
          : Promise.resolve({ data: [] as any[] }),
        prof?.id
          ? client.from("support_tickets").select("*").eq("profile_id", prof.id).order("created_at", { ascending: false })
          : Promise.resolve({ data: [] as any[] }),
      ]);

      setOrg(o);
      setMembers(mems || []);
      const safeAff = aff || [];
      setAffiliations(safeAff);
      setCapacityOffers(cap || []);
      setWorkforceRequests(wreq || []);
      setSubmissions(wsub || []);
      setSettlements(setl || []);
      setReferrals(r || []);
      setBulkRequests(br || []);
      setDocuments(d || []);
      setNotifications(notifs || []);
      setTickets(tkts || []);

      // Migration 008 optional queries (graceful if not yet run)
      const [{ data: branchData }, { data: respData }, { data: depData }] = await Promise.all([
        client.from("organisation_branches").select("*").eq("organisation_id", orgId).order("created_at", { ascending: true }),
        client.from("partner_workforce_request_responses").select("*").eq("organisation_id", orgId),
        client.rpc("get_partner_deployments"),
      ]);
      setBranches(branchData || []);
      setRequestResponses(respData || []);
      setDeployments(Array.isArray(depData) ? depData : []);

      const attendantIds = safeAff.map((a: any) => a.attendant_id).filter(Boolean);
      if (attendantIds.length > 0) {
        const [{ data: trData }, { data: avData }] = await Promise.all([
          client.from("saha_training").select("*").in("attendant_id", attendantIds),
          client.from("saha_availability").select("*").in("attendant_id", attendantIds).limit(50),
        ]);
        setTrainingRows(trData || []);
        setAvailabilityRows(avData || []);
      } else {
        setTrainingRows([]);
        setAvailabilityRows([]);
      }
    }
  }

  useEffect(() => {
    (async () => {
      await loadPartnerData();
      setLoading(false);
    })();
  }, [navigate]);

  async function handleSignOut() {
    if (supabase) await supabase.auth.signOut();
    navigate("/login");
  }

  const unreadNotifs = notifications.filter((n) => !n.read_at).length;

  const navGroups: Array<{
    label: string;
    items: Array<{ id: PartnerNavId; label: string; icon: React.ElementType; badge?: number }>;
  }> = [
    {
      label: "OVERVIEW",
      items: [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard }],
    },
    {
      label: "ORGANISATION",
      items: [
        { id: "org_profile", label: "Organisation Profile", icon: Building2 },
        { id: "branches", label: "Branches & Locations", icon: MapPin, badge: branches.length },
        { id: "verification", label: "Verification & Documents", icon: FileText, badge: documents.length },
        { id: "members", label: "Organisation Members", icon: UserCog, badge: members.length },
      ],
    },
    {
      label: "WORKFORCE",
      items: [
        { id: "saha_directory", label: "Saha Directory", icon: Users, badge: affiliations.length },
        { id: "register_saha", label: "Register Saha", icon: UserPlus },
        { id: "availability", label: "Availability & Scheduling", icon: CalendarClock },
        { id: "training", label: "Training & Qualifications", icon: GraduationCap, badge: trainingRows.length },
      ],
    },
    {
      label: "COLLABORATION",
      items: [
        { id: "requests", label: "Service Requests", icon: Send, badge: workforceRequests.length },
        { id: "proposals", label: "Workforce Proposals", icon: ClipboardList, badge: submissions.length },
        { id: "deployments", label: "Deployments & Assignments", icon: Briefcase, badge: deployments.length },
        { id: "activity", label: "Activity History", icon: Activity },
      ],
    },
    {
      label: "BUSINESS & INSIGHTS",
      items: [
        { id: "analytics", label: "Analytics & Reports", icon: BarChart3 },
        { id: "settlements", label: "Earnings & Settlements", icon: IndianRupee, badge: settlements.length },
      ],
    },
    {
      label: "ACCOUNT",
      items: [
        { id: "notifications", label: "Notifications", icon: Bell, badge: unreadNotifs },
        { id: "support", label: "Partner Support", icon: LifeBuoy, badge: tickets.length },
        { id: "settings", label: "Settings", icon: Settings },
      ],
    },
  ];

  function selectTab(next: PartnerNavId) {
    setTab(next);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F2B28] flex flex-col pb-16 md:pb-0">
      {/* Header */}
      <header className="bg-[#1F4E46] text-[#FAF7F2] px-4 sm:px-6 py-3.5 border-b border-white/10 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Open partner navigation"
              className="md:hidden size-9 rounded-xl bg-white/10 grid place-items-center text-white shrink-0"
            >
              {mobileMenuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
            </button>
            <div className="size-9 rounded-full bg-white/15 border border-white/25 grid place-items-center font-display font-bold text-base shrink-0">
              L
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <a href={PARTNER_APP_CONFIG.websiteUrl} className="font-display text-lg font-semibold hover:underline">
                  LifeSakhi <span className="text-emerald-200/70 font-normal">|</span> Partner
                </a>
                <PartnerStatusBadge status={org?.verification_status || "pending"} />
              </div>
              <p className="text-[11px] text-emerald-100/90 truncate">
                {org?.name || "Partner Organisation"} · Workforce &amp; Collaboration Platform
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 relative shrink-0">
            <a
              href={PARTNER_APP_CONFIG.websiteUrl}
              className="hidden lg:inline-flex items-center gap-1 text-xs text-emerald-100 hover:text-white mr-1"
            >
              Visit LifeSakhi <ExternalLink className="size-3.5" />
            </a>

            <button
              type="button"
              onClick={() => selectTab("notifications")}
              aria-label={`Notifications (${unreadNotifs} unread)`}
              className="relative size-9 rounded-full bg-white/10 hover:bg-white/20 grid place-items-center text-white"
            >
              <Bell className="size-4" />
              {unreadNotifs > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-[#C46A4E] text-white text-[10px] font-bold grid place-items-center px-1">
                  {unreadNotifs}
                </span>
              )}
            </button>

            {/* Partner Profile Menu */}
            <div className="relative">
              <button
                type="button"
                aria-label="Open partner profile menu"
                aria-expanded={profileMenuOpen}
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="inline-flex items-center gap-2 rounded-full bg-white/10 hover:bg-white/20 pl-2 pr-3 py-1.5 text-xs font-semibold text-white"
              >
                <span className="size-6 rounded-full bg-[#C46A4E] grid place-items-center text-[10px] font-bold">
                  {repName.slice(0, 2).toUpperCase()}
                </span>
                <span className="hidden sm:inline max-w-[110px] truncate">{repName}</span>
                <ChevronDown className="size-3.5" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-[#E8E2D9] bg-white text-[#1F2B28] shadow-xl py-2 z-40 text-xs">
                  <div className="px-4 py-2 border-b border-[#F2ECE4]">
                    <p className="font-semibold truncate">{repName}</p>
                    <p className="text-[11px] text-[#5B6864] capitalize">
                      Role: {effectiveRole.replace(/_/g, " ")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectTab("org_profile")}
                    className="w-full px-4 py-2.5 text-left hover:bg-[#FAF7F2] flex items-center gap-2"
                  >
                    <Building2 className="size-4 text-[#1F4E46]" /> Organisation Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => selectTab("settings")}
                    className="w-full px-4 py-2.5 text-left hover:bg-[#FAF7F2] flex items-center gap-2"
                  >
                    <Settings className="size-4 text-[#1F4E46]" /> Account Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setPwModalOpen(true);
                    }}
                    className="w-full px-4 py-2.5 text-left hover:bg-[#FAF7F2] flex items-center gap-2"
                  >
                    <KeyRound className="size-4 text-[#1F4E46]" /> Change Password
                  </button>
                  <button
                    type="button"
                    onClick={() => selectTab("support")}
                    className="w-full px-4 py-2.5 text-left hover:bg-[#FAF7F2] flex items-center gap-2"
                  >
                    <LifeBuoy className="size-4 text-[#C46A4E]" /> Partner Support
                  </button>
                  <div className="border-t border-[#F2ECE4] mt-1 pt-1">
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full px-4 py-2.5 text-left hover:bg-red-50 text-red-700 font-semibold flex items-center gap-2"
                    >
                      <LogOut className="size-4" /> Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <ChangePasswordModal open={pwModalOpen} onClose={() => setPwModalOpen(false)} />

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-black/40" onClick={() => setMobileMenuOpen(false)}>
          <div
            className="w-72 max-w-[85vw] h-full bg-white border-r border-[#E8E2D9] p-4 overflow-y-auto space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#F2ECE4] pb-3">
              <span className="font-display text-lg font-semibold text-[#1F4E46]">Partner Modules</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="text-xs text-[#5B6864]">
                Close
              </button>
            </div>
            {navGroups.map((grp) => {
              const allowed = grp.items.filter((i) => canAccessPartnerModule(effectiveRole, i.id));
              if (allowed.length === 0) return null;
              return (
                <div key={grp.label} className="space-y-1">
                  <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-[#5B3758]">{grp.label}</p>
                  {allowed.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectTab(item.id)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold ${
                          tab === item.id ? "bg-[#1F4E46] text-white" : "text-[#1F2B28] hover:bg-[#FAF7F2]"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="size-4" /> {item.label}
                        </span>
                        {typeof item.badge === "number" && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EDE0D4] text-[#1F2B28]">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Workspace Body */}
      <div
        className={`max-w-7xl w-full mx-auto flex-1 px-4 sm:px-6 py-6 grid gap-6 ${
          sidebarCollapsed ? "md:grid-cols-[76px_1fr]" : "md:grid-cols-[252px_1fr]"
        }`}
      >
        {/* Collapsible Permission-Aware Sidebar */}
        <aside className="hidden md:block space-y-4">
          <div className="card-soft p-2.5 space-y-4">
            <div className="flex items-center justify-between px-2 pt-1">
              {!sidebarCollapsed && (
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#5B6864]">
                  Partner Navigation
                </span>
              )}
              <button
                type="button"
                onClick={() => setSidebarCollapsed((c) => !c)}
                aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="size-7 rounded-lg hover:bg-[#FAF7F2] grid place-items-center text-[#5B6864] ml-auto"
              >
                {sidebarCollapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
              </button>
            </div>

            <nav aria-label="Partner workspace navigation" className="space-y-4">
              {navGroups.map((grp) => {
                const allowed = grp.items.filter((i) => canAccessPartnerModule(effectiveRole, i.id));
                if (allowed.length === 0) return null;
                return (
                  <div key={grp.label} className="space-y-1">
                    {!sidebarCollapsed && (
                      <p className="px-2.5 text-[10px] font-bold uppercase tracking-widest text-[#5B3758]">
                        {grp.label}
                      </p>
                    )}
                    {allowed.map((item) => {
                      const Icon = item.icon;
                      const active = tab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectTab(item.id)}
                          title={sidebarCollapsed ? item.label : undefined}
                          className={`w-full flex items-center ${
                            sidebarCollapsed ? "justify-center" : "justify-between"
                          } gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                            active ? "bg-[#1F4E46] text-white" : "text-[#1F2B28] hover:bg-[#FAF7F2]"
                          }`}
                        >
                          <span className="flex items-center gap-2.5 truncate">
                            <Icon className="size-4 shrink-0" />
                            {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                          </span>
                          {!sidebarCollapsed && typeof item.badge === "number" && (
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full shrink-0 ${
                                active ? "bg-white/20 text-white" : "bg-[#EDE0D4] text-[#1F2B28]"
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </nav>
          </div>

          {!sidebarCollapsed && (
            <div className="card-soft p-3.5 bg-[#E8F1EE]/70 border-[#1F4E46]/20 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1F4E46]">
                <ShieldCheck className="size-4 shrink-0" /> Verification Governance
              </div>
              <p className="text-[11px] text-[#5B6864] leading-snug">
                Partners contribute workforce &amp; training evidence; LifeSakhi Admin holds exclusive approval &amp; booking allocation authority.
              </p>
            </div>
          )}
        </aside>

        <main className="space-y-6 min-w-0">
          {msg && (
            <div className="rounded-2xl bg-[#E8F1EE] border border-[#1F4E46]/25 px-4 py-3 text-xs font-medium text-[#1F4E46] flex justify-between items-center">
              <span>{msg}</span>
              <button type="button" onClick={() => setMsg(null)} className="underline text-[11px]">
                Dismiss
              </button>
            </div>
          )}

          {loading ? (
            <PartnerDashboardSkeleton />
          ) : (
            <>
              {tab === "dashboard" && (
                <PartnerOverviewSection
                  org={org}
                  repName={repName}
                  affiliations={affiliations}
                  branches={branches}
                  documents={documents}
                  trainingRows={trainingRows}
                  workforceRequests={workforceRequests}
                  requestResponses={requestResponses}
                  submissions={submissions}
                  deployments={deployments}
                  settlements={settlements}
                  onNavigate={selectTab}
                />
              )}

              {tab === "org_profile" && (
                <OrganisationProfileModule
                  org={org}
                  documents={documents}
                  role={effectiveRole}
                  onRefresh={loadPartnerData}
                  onMsg={setMsg}
                />
              )}

              {tab === "branches" && (
                <BranchesModule
                  orgId={org?.id || ""}
                  branches={branches}
                  editable={canEditOrganisation(effectiveRole)}
                  onRefresh={loadPartnerData}
                  onMsg={setMsg}
                />
              )}

              {tab === "verification" && (
                <PartnerDocumentsModule
                  orgId={org?.id || ""}
                  userId={userId}
                  documents={documents}
                  editable={canEditOrganisation(effectiveRole) || canManageWorkforce(effectiveRole)}
                  onRefresh={loadPartnerData}
                  onMsg={setMsg}
                />
              )}

              {tab === "members" && (
                <OrganisationMembersModule
                  members={members}
                  currentRole={effectiveRole}
                  onRefresh={loadPartnerData}
                  onMsg={setMsg}
                />
              )}

              {tab === "saha_directory" && (
                <SahaDirectoryModule
                  orgId={org?.id || ""}
                  affiliations={affiliations}
                  branches={branches}
                  trainingRows={trainingRows}
                  availabilityRows={availabilityRows}
                  deployments={deployments}
                  canManage={canManageWorkforce(effectiveRole)}
                  onNavigateRegister={() => selectTab("register_saha")}
                  onRefresh={loadPartnerData}
                  onMsg={setMsg}
                />
              )}

              {tab === "register_saha" && (
                <RegisterSahaModule
                  orgId={org?.id || ""}
                  orgName={org?.name || "Partner"}
                  userId={userId}
                  affiliations={affiliations}
                  branches={branches}
                  onRefresh={loadPartnerData}
                  onMsg={setMsg}
                />
              )}

              {tab === "availability" && (
                <AvailabilityModule
                  orgId={org?.id || ""}
                  affiliations={affiliations}
                  availabilityRows={availabilityRows}
                  capacityOffers={capacityOffers}
                  services={services}
                  skillsCatalog={skillsCatalog}
                  canManage={canManageWorkforce(effectiveRole)}
                  onRefresh={loadPartnerData}
                  onMsg={setMsg}
                />
              )}

              {tab === "training" && (
                <TrainingModule
                  orgName={org?.name || "Partner"}
                  affiliations={affiliations}
                  trainingRows={trainingRows}
                  canManage={canManageWorkforce(effectiveRole)}
                  onRefresh={loadPartnerData}
                  onMsg={setMsg}
                />
              )}

              {tab === "requests" && (
                <ServiceRequestsModule
                  orgId={org?.id || ""}
                  userId={userId}
                  workforceRequests={workforceRequests}
                  requestResponses={requestResponses}
                  submissions={submissions}
                  affiliations={affiliations}
                  referrals={referrals}
                  bulkRequests={bulkRequests}
                  canRespond={canRespondRequests(effectiveRole)}
                  onRefresh={loadPartnerData}
                  onMsg={setMsg}
                />
              )}

              {(tab === "proposals" || tab === "deployments" || tab === "activity") && (
                <ProposalsAndDeploymentsModule
                  view={tab}
                  userId={userId}
                  profileId={profileId}
                  submissions={submissions}
                  deployments={deployments}
                  requestResponses={requestResponses}
                  onRefresh={loadPartnerData}
                  onMsg={setMsg}
                />
              )}

              {tab === "analytics" && (
                <AnalyticsAndReportsModule
                  affiliations={affiliations}
                  trainingRows={trainingRows}
                  workforceRequests={workforceRequests}
                  requestResponses={requestResponses}
                  deployments={deployments}
                  settlements={settlements}
                />
              )}

              {tab === "settlements" && <SettlementsModule settlements={settlements} />}

              {tab === "notifications" && (
                <PartnerNotificationsModule
                  profileId={profileId}
                  notifications={notifications}
                  onRefresh={loadPartnerData}
                  onMsg={setMsg}
                />
              )}

              {(tab === "support" || tab === "settings") && (
                <PartnerSupportAndSettingsModule
                  view={tab}
                  profileId={profileId}
                  userEmail={userEmail}
                  tickets={tickets}
                  onOpenPasswordModal={() => setPwModalOpen(true)}
                  onRefresh={loadPartnerData}
                  onMsg={setMsg}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile partner navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-[#E8E2D9] px-2 py-1.5 grid grid-cols-5 gap-1 text-[10px] font-semibold"
      >
        <button type="button" onClick={() => selectTab("dashboard")} className={`flex flex-col items-center py-1 ${tab === "dashboard" ? "text-[#1F4E46]" : "text-[#5B6864]"}`}>
          <LayoutDashboard className="size-4 mb-0.5" /> Home
        </button>
        <button type="button" onClick={() => selectTab("saha_directory")} className={`flex flex-col items-center py-1 ${tab === "saha_directory" ? "text-[#1F4E46]" : "text-[#5B6864]"}`}>
          <Users className="size-4 mb-0.5" /> Sahas
        </button>
        <button type="button" onClick={() => selectTab("requests")} className="flex flex-col items-center justify-center rounded-xl bg-[#C46A4E] text-white py-1 shadow-xs">
          <Send className="size-4 mb-0.5" /> Requests
        </button>
        <button type="button" onClick={() => selectTab("deployments")} className={`flex flex-col items-center py-1 ${tab === "deployments" ? "text-[#1F4E46]" : "text-[#5B6864]"}`}>
          <Briefcase className="size-4 mb-0.5" /> Deploy
        </button>
        <button type="button" onClick={() => selectTab("org_profile")} className={`flex flex-col items-center py-1 ${tab === "org_profile" ? "text-[#1F4E46]" : "text-[#5B6864]"}`}>
          <Building2 className="size-4 mb-0.5" /> Org
        </button>
      </nav>
    </div>
  );
}
