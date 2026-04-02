import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  LayoutDashboard,
  Sparkles,
  Target,
  Users,
  Workflow
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { cn } from '../lib/utils';

type TeamSize = 'solo' | 'small' | 'growing';
type TeamFocus = 'sales' | 'customer_success' | 'operations';
type FollowUpCadence = 'same_day' | 'within_24h' | 'within_48h';
type ImportMode = 'starter' | 'blank';

type CrmLead = {
  id: string;
  name: string;
  company: string;
  stage: string;
  source: string;
  owner: string;
  value: string;
  lastTouch: string;
  note: string;
};

type CrmFormState = {
  workspaceName: string;
  teamSize: TeamSize;
  focus: TeamFocus;
  pipelineTemplate: string;
  leadSources: string[];
  followUpCadence: FollowUpCadence;
  importMode: ImportMode;
};

type CrmTemplate = {
  id: string;
  name: string;
  description: string;
  stages: string[];
};

const steps = ['Workspace', 'Pipeline', 'Launch'];

const crmTemplates: CrmTemplate[] = [
  {
    id: 'sales-pipeline',
    name: 'Sales Pipeline',
    description: 'Track new leads, proposals, and closes.',
    stages: ['New Lead', 'Qualified', 'Proposal Sent', 'Won']
  },
  {
    id: 'demo-funnel',
    name: 'Demo Funnel',
    description: 'Best for demo bookings and follow-up motion.',
    stages: ['Inbound', 'Demo Scheduled', 'Follow-up', 'Converted']
  },
  {
    id: 'account-growth',
    name: 'Account Growth',
    description: 'Useful for renewals, expansions, and relationship tracking.',
    stages: ['Account Review', 'Expansion Fit', 'Negotiation', 'Expanded']
  }
];

const teamSizeOptions: Array<{ value: TeamSize; label: string; description: string }> = [
  { value: 'solo', label: 'Solo operator', description: 'One owner handles the pipeline.' },
  { value: 'small', label: 'Small team', description: 'A compact team shares follow-up.' },
  { value: 'growing', label: 'Growing team', description: 'Multiple reps need clear routing.' }
];

const focusOptions: Array<{ value: TeamFocus; label: string; description: string }> = [
  { value: 'sales', label: 'Sales', description: 'Capture demand and move deals forward.' },
  { value: 'customer_success', label: 'Customer success', description: 'Track onboarding and retention.' },
  { value: 'operations', label: 'Operations', description: 'Manage intake and service visibility.' }
];

const cadenceOptions: Array<{ value: FollowUpCadence; label: string; description: string }> = [
  { value: 'same_day', label: 'Same day', description: 'Push for a fast first response.' },
  { value: 'within_24h', label: 'Within 24 hours', description: 'A balanced default for most teams.' },
  { value: 'within_48h', label: 'Within 48 hours', description: 'A slower cadence for consultative work.' }
];

const sourceOptions = ['Website', 'Meta Ads', 'WhatsApp', 'Referrals', 'Calls', 'Walk-ins'];

const defaultFormState: CrmFormState = {
  workspaceName: '',
  teamSize: 'small',
  focus: 'sales',
  pipelineTemplate: crmTemplates[0].id,
  leadSources: ['Website', 'WhatsApp'],
  followUpCadence: 'within_24h',
  importMode: 'starter'
};

function buildStarterLeads(stages: string[], sources: string[], owner: string): CrmLead[] {
  const safeStages = stages.length ? stages : crmTemplates[0].stages;
  const safeSources = sources.length ? sources : ['Website', 'WhatsApp', 'Referrals'];

  return [
    {
      id: 'crm-lead-1',
      name: 'Aarav Khanna',
      company: 'Northlane Foods',
      stage: safeStages[0],
      source: safeSources[0],
      owner,
      value: 'INR 45,000',
      lastTouch: '5 mins ago',
      note: 'Asked for a quick product walkthrough and pricing.'
    },
    {
      id: 'crm-lead-2',
      name: 'Meera Iyer',
      company: 'Aster Clinics',
      stage: safeStages[Math.min(1, safeStages.length - 1)],
      source: safeSources[Math.min(1, safeSources.length - 1)],
      owner,
      value: 'INR 1,20,000',
      lastTouch: '2 hours ago',
      note: 'Ready for follow-up after the discovery call.'
    },
    {
      id: 'crm-lead-3',
      name: 'Rohit Menon',
      company: 'Urban Nest Realty',
      stage: safeStages[Math.min(2, safeStages.length - 1)],
      source: safeSources[Math.min(2, safeSources.length - 1)],
      owner,
      value: 'INR 82,000',
      lastTouch: 'Yesterday',
      note: 'Requested a proposal with implementation timeline.'
    }
  ];
}

export default function CrmDashboard() {
  const navigate = useNavigate();
  const user = auth.currentUser;
  const [profileData, setProfileData] = useState<any>(null);
  const [form, setForm] = useState<CrmFormState>(defaultFormState);
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasHydratedForm, setHasHydratedForm] = useState(false);
  const [editingSetup, setEditingSetup] = useState(false);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const unsubscribe = onSnapshot(doc(db, 'users', user.uid), (snapshot) => {
      const nextProfile = snapshot.data() || null;
      setProfileData(nextProfile);
      setLoading(false);

      if (!hasHydratedForm && nextProfile) {
        setForm({
          workspaceName: nextProfile.crmSetup?.workspaceName || nextProfile.companyName || nextProfile.displayName || 'vCue CRM Workspace',
          teamSize: nextProfile.crmSetup?.teamSize || defaultFormState.teamSize,
          focus: nextProfile.crmSetup?.focus || defaultFormState.focus,
          pipelineTemplate: nextProfile.crmSetup?.pipelineTemplate || defaultFormState.pipelineTemplate,
          leadSources: nextProfile.crmSetup?.leadSources?.length ? nextProfile.crmSetup.leadSources : defaultFormState.leadSources,
          followUpCadence: nextProfile.crmSetup?.followUpCadence || defaultFormState.followUpCadence,
          importMode: nextProfile.crmSetup?.importMode || defaultFormState.importMode
        });
        setHasHydratedForm(true);
      }
    }, (snapshotError) => {
      console.error('Failed to load CRM workspace:', snapshotError);
      setLoading(false);
      setError('Unable to load your CRM workspace right now.');
    });

    return () => unsubscribe();
  }, [hasHydratedForm, user]);

  const hasCrmAccess = Boolean(
    profileData?.subscriptions?.plan === 'vcue-one' ||
    profileData?.subscriptions?.services?.crm
  );
  const setupComplete = Boolean(profileData?.toolSetup?.crm);
  const showSetupFlow = hasCrmAccess && (!setupComplete || editingSetup);
  const activeTemplate = crmTemplates.find((template) => template.id === form.pipelineTemplate) || crmTemplates[0];
  const crmStages = showSetupFlow
    ? activeTemplate.stages
    : profileData?.crmSetup?.pipelineStages || activeTemplate.stages;
  const crmLeads: CrmLead[] = Array.isArray(profileData?.crmSetup?.leads) ? profileData.crmSetup.leads : [];

  const validateCurrentStep = () => {
    if (currentStep === 0 && !form.workspaceName.trim()) {
      setError('Add a workspace name to continue.');
      return false;
    }

    if (currentStep === 2 && form.leadSources.length === 0) {
      setError('Pick at least one lead source to continue.');
      return false;
    }

    setError(null);
    return true;
  };

  const handleFinishSetup = async () => {
    if (!user || !validateCurrentStep()) return;

    setSaving(true);
    setError(null);

    try {
      const completedAt = new Date().toISOString();
      const ownerName = profileData?.displayName || user.displayName || 'Workspace Owner';
      const existingLeads = Array.isArray(profileData?.crmSetup?.leads) ? profileData.crmSetup.leads : [];
      const leads = form.importMode === 'starter'
        ? (existingLeads.length ? existingLeads : buildStarterLeads(activeTemplate.stages, form.leadSources, ownerName))
        : existingLeads;

      await setDoc(doc(db, 'users', user.uid), {
        companyName: form.workspaceName.trim(),
        crmSetup: {
          workspaceName: form.workspaceName.trim(),
          teamSize: form.teamSize,
          focus: form.focus,
          pipelineTemplate: activeTemplate.id,
          pipelineStages: activeTemplate.stages,
          leadSources: form.leadSources,
          followUpCadence: form.followUpCadence,
          importMode: form.importMode,
          ownerName,
          leads,
          completedAt,
          updatedAt: completedAt
        },
        toolSetup: {
          crm: true
        }
      }, { merge: true });

      setEditingSetup(false);
      setCurrentStep(0);
    } catch (saveError: any) {
      console.error('Failed to save CRM setup:', saveError);
      setError(saveError?.message || 'Unable to save your CRM setup right now.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="app-safe-screen bg-[#fcfbff] flex items-center justify-center px-4 sm:px-6">
        <div className="flex flex-col items-center gap-4 rounded-[1.8rem] border border-[#D9D3FF] bg-white px-8 py-10 shadow-[0_24px_70px_rgba(86,68,229,0.12)]">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#D9D3FF] border-t-[#5644E5]" />
          <p className="text-sm font-medium text-slate-500">Loading your CRM workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <div className="app-safe-screen bg-[#fcfbff]" />;
  }

  if (!hasCrmAccess) {
    return (
      <div className="page-frame app-safe-screen bg-[#fcfbff] px-4 py-6 sm:px-6 sm:py-8 text-slate-900">
        <div className="mx-auto max-w-4xl rounded-[2rem] border border-[#D9D3FF] bg-white p-8 shadow-[0_28px_80px_rgba(86,68,229,0.12)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-[#5644E5]">Access required</p>
          <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950">CRM is not unlocked for this workspace.</h1>
          <p className="mt-3 max-w-2xl text-[14px] leading-7 text-slate-500">
            Start the free trial or unlock CRM from the product hub first, then come back here to complete setup.
          </p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-6 inline-flex items-center gap-2 rounded-2xl border border-[#D9D3FF] bg-[#FAF9FF] px-5 py-3 text-[13px] font-bold text-[#5644E5] transition-all hover:bg-[#f4efff]"
          >
            <ArrowLeft size={16} />
            Back to Hub
          </button>
        </div>
      </div>
    );
  }

  if (showSetupFlow) {
    return (
      <div className="page-frame app-safe-screen relative overflow-hidden bg-[#fcfbff] px-4 py-5 text-slate-900 md:px-6 md:py-7">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(86,68,229,0.14),_transparent_22%),radial-gradient(circle_at_bottom_right,_rgba(34,197,94,0.10),_transparent_24%)]" />
        <div className="relative mx-auto grid max-w-6xl gap-6 xl:grid-cols-[minmax(0,1.05fr)_340px]">
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="rounded-[2rem] border border-[#D9D3FF] bg-white p-6 shadow-[0_28px_80px_rgba(86,68,229,0.12)] md:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="inline-flex items-center gap-2 rounded-2xl border border-[#D9D3FF] bg-white px-4 py-2.5 text-[13px] font-bold text-[#5644E5] shadow-sm transition-all hover:bg-[#f7f4ff]"
                >
                  <ArrowLeft size={16} />
                  Back to Hub
                </button>
                <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.32em] text-[#5644E5]">vCue CRM setup</p>
                <h1 className="mt-3 text-[2.15rem] font-black tracking-tight text-slate-950">Turn CRM from pending setup into a ready workspace.</h1>
                <p className="mt-3 max-w-2xl text-[14px] leading-7 text-slate-500">
                  We will save the workspace basics, choose a starting pipeline, and optionally add starter leads so CRM is usable right away.
                </p>
              </div>
              <div className="rounded-[1.4rem] border border-[#D9D3FF] bg-[#FAF9FF] px-4 py-3 text-right">
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#5644E5]">Current step</p>
                <p className="mt-1 text-lg font-black tracking-tight text-slate-950">{currentStep + 1} / {steps.length}</p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              {steps.map((step, index) => (
                <div
                  key={step}
                  className={cn(
                    'rounded-full px-4 py-2 text-[11px] font-bold uppercase tracking-[0.24em]',
                    index === currentStep ? 'bg-[#5644E5] text-white' : index < currentStep ? 'bg-emerald-100 text-emerald-700' : 'bg-[#F2F0FF] text-[#5644E5]'
                  )}
                >
                  {step}
                </div>
              ))}
            </div>

            <div className="mt-8 space-y-6">
              {currentStep === 0 && (
                <>
                  <SetupHero icon={Building2} title="Workspace basics" copy="Choose how the CRM should be framed for your team from day one." />
                  <div>
                    <label className="mb-2 block text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Workspace name</label>
                    <input
                      value={form.workspaceName}
                      onChange={(event) => setForm((current) => ({ ...current, workspaceName: event.target.value }))}
                      placeholder="VisionaryCue CRM"
                      className="w-full rounded-2xl border border-[#D9D3FF] bg-white px-4 py-4 text-[14px] text-slate-900 outline-none focus:border-[#5644E5] focus:ring-2 focus:ring-[#5644E5]/15"
                    />
                  </div>
                  <OptionGrid options={teamSizeOptions} selected={form.teamSize} onSelect={(value) => setForm((current) => ({ ...current, teamSize: value as TeamSize }))} />
                  <OptionGrid options={focusOptions} selected={form.focus} onSelect={(value) => setForm((current) => ({ ...current, focus: value as TeamFocus }))} />
                </>
              )}

              {currentStep === 1 && (
                <>
                  <SetupHero icon={Workflow} title="Choose a pipeline" copy="Pick a starting CRM layout. You can refine it later." />
                  <div className="grid gap-4">
                    {crmTemplates.map((template) => (
                      <button
                        key={template.id}
                        type="button"
                        onClick={() => setForm((current) => ({ ...current, pipelineTemplate: template.id }))}
                        className={cn(
                          'rounded-[1.6rem] border p-5 text-left transition-all',
                          form.pipelineTemplate === template.id ? 'border-[#5644E5] bg-[#F7F4FF] shadow-[0_18px_40px_rgba(86,68,229,0.10)]' : 'border-[#D9D3FF] bg-white hover:bg-[#fbfaff]'
                        )}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div>
                            <p className="text-base font-bold tracking-tight text-slate-950">{template.name}</p>
                            <p className="mt-2 text-[13px] leading-6 text-slate-500">{template.description}</p>
                          </div>
                          {form.pipelineTemplate === template.id && (
                            <span className="rounded-full bg-[#5644E5] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-white">Selected</span>
                          )}
                        </div>
                        <div className="mt-4 flex flex-wrap gap-2">
                          {template.stages.map((stage) => (
                            <span key={stage} className="rounded-full border border-[#D9D3FF] bg-white px-3 py-2 text-[11px] font-bold text-slate-600">
                              {stage}
                            </span>
                          ))}
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {currentStep === 2 && (
                <>
                  <SetupHero icon={Sparkles} title="Launch preferences" copy="Choose where leads come from and whether to seed the board with sample records." />
                  <div>
                    <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Lead sources</p>
                    <div className="grid gap-3 md:grid-cols-3">
                      {sourceOptions.map((source) => {
                        const selected = form.leadSources.includes(source);
                        return (
                          <button
                            key={source}
                            type="button"
                            onClick={() => setForm((current) => ({
                              ...current,
                              leadSources: selected ? current.leadSources.filter((entry) => entry !== source) : [...current.leadSources, source]
                            }))}
                            className={cn(
                              'rounded-[1.4rem] border px-4 py-4 text-left text-sm font-bold transition-all',
                              selected ? 'border-[#5644E5] bg-[#F7F4FF] text-[#5644E5]' : 'border-[#D9D3FF] bg-white text-slate-700 hover:bg-[#fbfaff]'
                            )}
                          >
                            {source}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <OptionGrid options={cadenceOptions} selected={form.followUpCadence} onSelect={(value) => setForm((current) => ({ ...current, followUpCadence: value as FollowUpCadence }))} />
                  <OptionGrid
                    options={[
                      { value: 'starter', label: 'Seed starter leads', description: 'Add a few example leads so the dashboard is ready immediately.' },
                      { value: 'blank', label: 'Start blank', description: 'Keep the board empty and add your own records later.' }
                    ]}
                    selected={form.importMode}
                    onSelect={(value) => setForm((current) => ({ ...current, importMode: value as ImportMode }))}
                    columns="md:grid-cols-2"
                  />
                </>
              )}
            </div>

            {error && (
              <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-600">
                {error}
              </div>
            )}

            <div className="mt-8 flex flex-wrap justify-between gap-3 border-t border-[#EEEAFE] pt-6">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setCurrentStep((step) => Math.max(step - 1, 0));
                }}
                disabled={currentStep === 0 || saving}
                className="inline-flex items-center gap-2 rounded-2xl border border-[#D9D3FF] bg-white px-5 py-3 text-[13px] font-bold text-slate-600 transition-all hover:bg-[#faf8ff] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ArrowLeft size={16} />
                Back
              </button>

              {currentStep < steps.length - 1 ? (
                <button
                  type="button"
                  onClick={() => validateCurrentStep() && setCurrentStep((step) => Math.min(step + 1, steps.length - 1))}
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#5644E5] px-5 py-3 text-[13px] font-bold text-white shadow-lg shadow-[#5644E5]/20 transition-all hover:bg-[#4331d2] disabled:opacity-50"
                >
                  Next step
                  <ArrowRight size={16} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinishSetup}
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#5644E5] px-5 py-3 text-[13px] font-bold text-white shadow-lg shadow-[#5644E5]/20 transition-all hover:bg-[#4331d2] disabled:opacity-50"
                >
                  {saving ? 'Saving CRM setup...' : 'Finish CRM Setup'}
                  <ArrowRight size={16} />
                </button>
              )}
            </div>
          </motion.div>

          <motion.aside initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="space-y-5">
            <SummaryCard title="Setup summary">
              <SummaryLine label="Workspace" value={form.workspaceName || 'Not set yet'} />
              <SummaryLine label="Team size" value={teamSizeOptions.find((option) => option.value === form.teamSize)?.label || 'Small team'} />
              <SummaryLine label="Focus" value={focusOptions.find((option) => option.value === form.focus)?.label || 'Sales'} />
              <SummaryLine label="Pipeline" value={activeTemplate.name} />
              <SummaryLine label="Lead sources" value={form.leadSources.length ? form.leadSources.join(', ') : 'None selected'} />
            </SummaryCard>
            <SummaryCard title="What this completes" tone="green">
              <ChecklistLine text="Marks CRM as configured instead of pending setup" />
              <ChecklistLine text="Saves pipeline stages and source preferences" />
              <ChecklistLine text="Seeds a starter dashboard when requested" />
            </SummaryCard>
          </motion.aside>
        </div>
      </div>
    );
  }

  return (
    <div className="page-frame app-safe-screen relative overflow-hidden bg-[#fcfbff] px-4 py-5 text-slate-900 md:px-6 md:py-7">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(86,68,229,0.14),_transparent_22%),radial-gradient(circle_at_top_right,_rgba(34,197,94,0.10),_transparent_24%)]" />
      <div className="relative mx-auto max-w-6xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 rounded-2xl border border-[#D9D3FF] bg-white px-4 py-2.5 text-[13px] font-bold text-[#5644E5] shadow-sm transition-all hover:bg-[#f7f4ff]"
          >
            <ArrowLeft size={16} />
            Back to Hub
          </button>
          <button
            type="button"
            onClick={() => {
              setCurrentStep(0);
              setEditingSetup(true);
            }}
            className="inline-flex items-center gap-2 rounded-2xl border border-[#D9D3FF] bg-white px-4 py-2.5 text-[13px] font-bold text-slate-600 shadow-sm transition-all hover:bg-[#faf8ff]"
          >
            Edit setup
            <ArrowRight size={16} />
          </button>
        </div>

        <section className="rounded-[2rem] border border-[#D9D3FF] bg-[linear-gradient(135deg,_#ffffff_0%,_#f7f4ff_50%,_#f1edff_100%)] p-6 shadow-[0_28px_80px_rgba(86,68,229,0.12)] md:p-8">
          <p className="text-[11px] font-bold uppercase tracking-[0.32em] text-[#5644E5]">CRM ready</p>
          <h1 className="mt-3 text-[2.15rem] font-black tracking-tight text-slate-950">
            {(profileData?.crmSetup?.workspaceName || 'vCue CRM')} is live and no longer waiting on setup.
          </h1>
          <p className="mt-3 max-w-3xl text-[14px] leading-7 text-slate-500">
            Your CRM trial now has a pipeline, source preferences, and starter leads so the service feels complete instead of stuck in pending setup.
          </p>
        </section>

        <section className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard icon={LayoutDashboard} label="Starter leads" value={String(crmLeads.length)} />
          <MetricCard icon={Workflow} label="Pipeline stages" value={String(crmStages.length)} />
          <MetricCard icon={Target} label="Lead sources" value={String((profileData?.crmSetup?.leadSources || []).length)} />
          <MetricCard icon={Users} label="Team shape" value={teamSizeOptions.find((option) => option.value === profileData?.crmSetup?.teamSize)?.label || 'Small team'} />
        </section>

        <section className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="rounded-[1.8rem] border border-[#D9D3FF] bg-white p-5 shadow-[0_22px_60px_rgba(86,68,229,0.08)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-[#5644E5]">Pipeline board</p>
                <h2 className="mt-2 text-xl font-black tracking-tight text-slate-950">Starter CRM view</h2>
              </div>
              <span className="rounded-full border border-[#D9D3FF] bg-[#FAF9FF] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.24em] text-[#5644E5]">
                {crmTemplates.find((template) => template.id === profileData?.crmSetup?.pipelineTemplate)?.name || 'Custom pipeline'}
              </span>
            </div>

            <div className="mt-5 grid gap-4 xl:grid-cols-4">
              {crmStages.map((stage) => {
                const leadsForStage = crmLeads.filter((lead) => lead.stage === stage);
                return (
                  <div key={stage} className="rounded-[1.5rem] border border-[#D9D3FF] bg-[#FAF9FF] p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-bold text-slate-900">{stage}</p>
                      <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#5644E5]">{leadsForStage.length}</span>
                    </div>
                    <div className="mt-4 space-y-3">
                      {leadsForStage.length > 0 ? leadsForStage.map((lead) => (
                        <div key={lead.id} className="rounded-[1.3rem] border border-white bg-white p-3 shadow-sm">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-[13px] font-bold text-slate-900">{lead.name}</p>
                              <p className="mt-1 text-[12px] text-slate-500">{lead.company}</p>
                            </div>
                            <span className="rounded-full bg-[#F2F0FF] px-2 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#5644E5]">{lead.source}</span>
                          </div>
                          <div className="mt-3 flex items-center justify-between gap-3 text-[12px] text-slate-500">
                            <span>{lead.value}</span>
                            <span>{lead.lastTouch}</span>
                          </div>
                          <p className="mt-3 text-[12px] leading-5 text-slate-500">{lead.note}</p>
                        </div>
                      )) : (
                        <div className="rounded-[1.3rem] border border-dashed border-[#D9D3FF] bg-white px-3 py-6 text-center text-[12px] font-medium text-slate-400">
                          No leads in this stage yet.
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-6">
            <SummaryCard title="Workspace summary">
              <SummaryLine label="Workspace" value={profileData?.crmSetup?.workspaceName || 'vCue CRM'} />
              <SummaryLine label="Primary motion" value={focusOptions.find((option) => option.value === profileData?.crmSetup?.focus)?.label || 'Sales'} />
              <SummaryLine label="Lead response" value={cadenceOptions.find((option) => option.value === profileData?.crmSetup?.followUpCadence)?.label || 'Within 24 hours'} />
              <SummaryLine label="Starter mode" value={profileData?.crmSetup?.importMode === 'blank' ? 'Blank workspace' : 'Seeded leads'} />
            </SummaryCard>
            <SummaryCard title="Completed in setup" tone="green">
              <ChecklistLine text="CRM moved from pending setup to configured" />
              <ChecklistLine text="Pipeline stages saved to the user workspace" />
              <ChecklistLine text="Starter lead board prepared for trial usage" />
            </SummaryCard>
          </div>
        </section>
      </div>
    </div>
  );
}

function SetupHero({
  icon: Icon,
  title,
  copy
}: {
  icon: React.ComponentType<{ size?: number }>;
  title: string;
  copy: string;
}) {
  return (
    <div className="rounded-[1.6rem] border border-[#D9D3FF] bg-[linear-gradient(135deg,_#ffffff_0%,_#faf7ff_100%)] p-5">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#5644E5] text-white shadow-lg shadow-[#5644E5]/20">
          <Icon size={20} />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-950">{title}</p>
          <p className="mt-1 text-[13px] leading-6 text-slate-500">{copy}</p>
        </div>
      </div>
    </div>
  );
}

function OptionGrid({
  options,
  selected,
  onSelect,
  columns = 'md:grid-cols-3'
}: {
  options: Array<{ value: string; label: string; description: string }>;
  selected: string;
  onSelect: (value: string) => void;
  columns?: string;
}) {
  return (
    <div className={cn('grid gap-4', columns)}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onSelect(option.value)}
          className={cn(
            'rounded-[1.5rem] border p-4 text-left transition-all',
            selected === option.value ? 'border-[#5644E5] bg-[#F7F4FF] shadow-[0_16px_40px_rgba(86,68,229,0.08)]' : 'border-[#D9D3FF] bg-white hover:bg-[#fbfaff]'
          )}
        >
          <p className="text-sm font-bold text-slate-950">{option.label}</p>
          <p className="mt-2 text-[13px] leading-6 text-slate-500">{option.description}</p>
        </button>
      ))}
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value
}: {
  icon: React.ComponentType<{ size?: number }>;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-[1.7rem] border border-[#D9D3FF] bg-white p-5 shadow-[0_18px_50px_rgba(86,68,229,0.08)]">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F2F0FF] text-[#5644E5]">
        <Icon size={22} />
      </div>
      <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.24em] text-slate-400">{label}</p>
      <p className="mt-2 text-2xl font-black tracking-tight text-slate-950">{value}</p>
    </div>
  );
}

function SummaryCard({
  title,
  children,
  tone = 'violet'
}: {
  title: string;
  children: React.ReactNode;
  tone?: 'violet' | 'green';
}) {
  return (
    <div className={cn(
      'rounded-[1.8rem] border border-[#D9D3FF] p-5 shadow-[0_22px_60px_rgba(86,68,229,0.08)]',
      tone === 'green' ? 'bg-[linear-gradient(180deg,_#ffffff_0%,_#f4fdf8_100%)]' : 'bg-white'
    )}>
      <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-[#5644E5]">{title}</p>
      <div className="mt-4 space-y-4">{children}</div>
    </div>
  );
}

function SummaryLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl border border-[#E2DEFF] bg-[#FAF9FF] px-4 py-3">
      <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400">{label}</span>
      <span className="text-right text-[13px] font-semibold text-slate-700">{value}</span>
    </div>
  );
}

function ChecklistLine({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-[#D9D3FF] bg-white px-4 py-3">
      <div className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
        <CheckCircle2 size={15} />
      </div>
      <p className="text-[13px] leading-6 text-slate-600">{text}</p>
    </div>
  );
}
