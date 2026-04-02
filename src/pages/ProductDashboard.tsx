import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  MessageSquare,
  Mail,
  BarChart3,
  Settings,
  LogOut,
  LayoutDashboard,
  Users,
  Zap,
  ArrowRight,
  ChevronRight,
  Filter,
  Shield,
  Globe,
  Smartphone,
  CheckCircle2,
  Lock,
  Crown,
  Sparkles,
  Facebook,
  Instagram,
  Linkedin,
  BadgeDollarSign,
  Send,
  Database,
  Workflow
} from 'lucide-react';
import { auth, db } from '../firebase';
import { signOut } from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { cn } from '../lib/utils';
import { whatsappService } from '../services/whatsappService';

const plans = [
  {
    id: 'vcue-one',
    name: 'vCue One',
    price: 'INR 1',
    cadence: '/year',
    description: 'Unlock all current tools and automation features with one annual subscription.',
    highlights: ['vCue Connect', 'CRM access', 'Email tools', 'Analytics', 'Automation features'],
    visuals: [
      { label: 'WhatsApp', icon: MessageSquare },
      { label: 'Facebook', icon: Facebook },
      { label: 'Instagram', icon: Instagram },
      { label: 'LinkedIn', icon: Linkedin },
      { label: 'CRM', icon: Users },
      { label: 'Email', icon: Mail },
      { label: 'SMS', icon: Smartphone },
      { label: 'Marketing', icon: BadgeDollarSign }
    ],
    featured: true
  }
];

const serviceCatalog = [
  {
    id: 'whatsapp',
    name: 'vCue Connect',
    description: 'WhatsApp API inbox, broadcasts, templates, and channel operations.',
    icon: MessageSquare,
    path: '/whatsapp',
    price: 'INR 1',
    accent: 'bg-[#F2F0FF] text-[#5644E5] border-[#D9D3FF]',
    surface: 'bg-[linear-gradient(180deg,_#ffffff_0%,_#f2fff8_100%)]',
    ribbon: 'bg-emerald-100 text-emerald-700',
    visuals: [
      { label: 'WhatsApp', icon: MessageSquare },
      { label: 'Inbox', icon: Smartphone },
      { label: 'Broadcast', icon: Send },
      { label: 'Templates', icon: MessageSquare }
    ]
  },
  {
    id: 'crm',
    name: 'vCue CRM',
    description: 'Lead tracking, customer notes, and relationship history across channels.',
    icon: Users,
    path: '/crm',
    price: 'INR 1',
    accent: 'bg-[#F7F5FF] text-[#5644E5] border-[#D9D3FF]',
    surface: 'bg-[linear-gradient(180deg,_#ffffff_0%,_#f7f2ff_100%)]',
    ribbon: 'bg-violet-100 text-violet-700',
    visuals: [
      { label: 'Contacts', icon: Users },
      { label: 'Pipelines', icon: Workflow },
      { label: 'Records', icon: Database },
      { label: 'Dashboard', icon: LayoutDashboard }
    ]
  },
  {
    id: 'email',
    name: 'Email Marketing',
    description: 'Campaign creation, template journeys, and future cross-channel orchestration.',
    icon: Mail,
    path: '#',
    price: 'INR 1',
    accent: 'bg-[#F2F0FF] text-[#5644E5] border-[#D9D3FF]',
    surface: 'bg-[linear-gradient(180deg,_#ffffff_0%,_#f3f8ff_100%)]',
    ribbon: 'bg-sky-100 text-sky-700',
    visuals: [
      { label: 'Email', icon: Mail },
      { label: 'Campaigns', icon: Send },
      { label: 'Audience', icon: Users },
      { label: 'Reports', icon: BarChart3 }
    ]
  },
  {
    id: 'analytics',
    name: 'Advanced Analytics',
    description: 'Performance visibility, reporting, and service-specific growth intelligence.',
    icon: BarChart3,
    path: '#',
    price: 'INR 1',
    accent: 'bg-[#F7F5FF] text-[#5644E5] border-[#D9D3FF]',
    surface: 'bg-[linear-gradient(180deg,_#ffffff_0%,_#fff7ef_100%)]',
    ribbon: 'bg-amber-100 text-amber-700',
    visuals: [
      { label: 'Charts', icon: BarChart3 },
      { label: 'Signals', icon: Sparkles },
      { label: 'Attribution', icon: Globe },
      { label: 'Growth', icon: BadgeDollarSign }
    ]
  }
];

type SubscriptionState = {
  plan?: string | null;
  planStatus?: string | null;
  trialActive?: boolean;
  trialEndsAt?: string | null;
  services?: Record<string, boolean>;
};

type DashboardView = 'dashboard' | 'subscriptions' | 'settings';

export default function ProductDashboard() {
  const navigate = useNavigate();
  const user = auth.currentUser;
  const [subscriptionState, setSubscriptionState] = useState<SubscriptionState>({});
  const [profileData, setProfileData] = useState<any>(null);
  const [showWelcome, setShowWelcome] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [activeView, setActiveView] = useState<DashboardView>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [whatsappStatus, setWhatsappStatus] = useState<'connected' | 'disconnected' | 'pending_setup'>('pending_setup');

  useEffect(() => {
    if (!user) return;

    const unsubscribe = onSnapshot(doc(db, 'users', user.uid), (snapshot) => {
      const data = snapshot.data() || {};
      setProfileData(data);
      setSubscriptionState(data.subscriptions || {});
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const shouldShow = sessionStorage.getItem('vcue_show_welcome') === 'true';
    if (!shouldShow) return;

    setShowWelcome(true);
    const timeout = window.setTimeout(() => {
      setShowWelcome(false);
      sessionStorage.removeItem('vcue_show_welcome');
    }, 2600);

    return () => window.clearTimeout(timeout);
  }, []);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate('/auth');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const handleStartBundleTrial = async () => {
    if (!user) return;

    const trialEndsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    try {
      await setDoc(doc(db, 'users', user.uid), {
        subscriptions: {
          plan: 'vcue-one',
          planStatus: 'trial',
          trialActive: true,
          trialEndsAt,
          services: {
            whatsapp: true,
            crm: true,
            email: true,
            analytics: true
          }
        }
      }, { merge: true });

      navigate('/');
    } catch (error) {
      console.error('Failed to start vCue One trial:', error);
    }
  };

  const hasBundle = subscriptionState.plan === 'vcue-one';
  const unlockedServices = useMemo(() => {
    const services = subscriptionState.services || {};
    return serviceCatalog.reduce<Record<string, boolean>>((acc, service) => {
      acc[service.id] = hasBundle || !!services[service.id];
      return acc;
    }, {});
  }, [hasBundle, subscriptionState.services]);

  const isFirstSubscriptionView = !hasBundle && !Object.values(subscriptionState.services || {}).some(Boolean);
  const availableServices = serviceCatalog.filter((service) => unlockedServices[service.id]);
  const trialEndsAtLabel = subscriptionState.trialEndsAt
    ? new Date(subscriptionState.trialEndsAt).toLocaleDateString()
    : null;
  const hubAccountName = profileData?.displayName || user?.displayName || 'Workspace Owner';
  const hubAccountEmail = user?.email || 'No email available';
  const subscriptionBadge = subscriptionState.planStatus === 'trial'
    ? 'Trial'
    : hasBundle || availableServices.length > 0
      ? 'Active'
      : 'Locked';

  useEffect(() => {
    const loadWhatsappStatus = async () => {
      const creds = profileData?.whatsappCredentials;
      const setupCompleted = Boolean(profileData?.toolSetup?.whatsapp || creds);

      if (!unlockedServices.whatsapp || !setupCompleted || !creds) {
        setWhatsappStatus('pending_setup');
        return;
      }

      try {
        whatsappService.setCredentials(
          creds.accessToken,
          creds.phoneNumberId,
          creds.businessAccountId
        );
        const phoneNumbers = await whatsappService.getPhoneNumbers();
        const targetPhone = phoneNumbers.find((phone) => phone.phoneId === creds.phoneNumberId) || phoneNumbers[0];
        setWhatsappStatus(targetPhone?.status?.toUpperCase() === 'CONNECTED' ? 'connected' : 'disconnected');
      } catch (error) {
        console.error('Failed to load WhatsApp connection status:', error);
        setWhatsappStatus('disconnected');
      }
    };

    loadWhatsappStatus();
  }, [profileData, unlockedServices.whatsapp]);

  const toolStatusMap = useMemo(() => {
    return serviceCatalog.reduce<Record<string, 'Connected' | 'Disconnected' | 'Pending Setup'>>((acc, service) => {
      if (!unlockedServices[service.id]) {
        acc[service.id] = 'Pending Setup';
        return acc;
      }

      if (service.id === 'whatsapp') {
        acc[service.id] = whatsappStatus === 'connected'
          ? 'Connected'
          : whatsappStatus === 'disconnected'
            ? 'Disconnected'
            : 'Pending Setup';
        return acc;
      }

      const completed = Boolean(profileData?.toolSetup?.[service.id]);
      acc[service.id] = completed ? 'Connected' : 'Pending Setup';
      return acc;
    }, {});
  }, [profileData, unlockedServices, whatsappStatus]);

  return (
    <div
      className="page-frame app-mesh-light app-safe-screen relative overflow-hidden text-slate-900"
      style={{ ['--connect-sidebar-width' as any]: isSidebarCollapsed ? '5.5rem' : 'var(--app-sidebar-width)' }}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(86,68,229,0.14),_transparent_22%),radial-gradient(circle_at_top_right,_rgba(34,197,94,0.12),_transparent_24%),radial-gradient(circle_at_bottom_left,_rgba(56,189,248,0.12),_transparent_20%),radial-gradient(circle_at_bottom_right,_rgba(249,115,22,0.10),_transparent_20%)]" />
      <AnimatePresence>
        {showWelcome && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[140] flex items-center justify-center bg-white/96 backdrop-blur-xl"
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.98 }}
              transition={{ duration: 0.45 }}
              className="w-full max-w-xl rounded-[2rem] border border-[#D9D3FF] bg-white px-6 py-8 text-center shadow-[0_28px_80px_rgba(86,68,229,0.14)] sm:px-8 sm:py-9"
            >
              <motion.div
                initial={{ scale: 0.92, opacity: 0.8 }}
                animate={{ scale: [1, 1.04, 1], opacity: [0.85, 1, 0.9] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                className="mx-auto flex h-18 w-18 items-center justify-center rounded-[1.8rem] bg-[#5644E5] text-white shadow-xl shadow-[#5644E5]/25"
              >
                <Sparkles size={26} />
              </motion.div>
              <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.32em] text-[#5644E5]">Welcome aboard</p>
              <h2 className="mt-3 text-[2rem] font-black tracking-tight text-slate-950">Welcome to vCue Hub</h2>
              <p className="mt-3 text-[13px] font-medium leading-6 text-slate-500">
                Your workspace is ready. We are taking you to your dashboard so you can choose the services you want to unlock.
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm lg:hidden"
          />
        )}
      </AnimatePresence>

      <aside className={cn(
        "fixed left-0 top-0 bottom-0 z-[70] flex h-full w-[var(--app-sidebar-width)] translate-x-[-100%] flex-col border-r backdrop-blur-xl transition-all duration-300 lg:translate-x-0 lg:[width:var(--connect-sidebar-width)]",
        isSidebarOpen && "translate-x-0",
        "border-[#E2DEFF] bg-white/86 shadow-[0_24px_60px_rgba(15,23,42,0.08)]"
      )}>
        <div className={cn("p-4 flex items-start justify-between gap-3", isSidebarCollapsed && "lg:flex-col lg:items-center")}>
          <div className={cn("min-w-0", isSidebarCollapsed && "lg:flex lg:w-full lg:justify-center")}>
            <div className={cn("flex items-center gap-3", isSidebarCollapsed && "lg:justify-center")}>
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#5644E5] shadow-lg shadow-[#5644E5]/20">
                <Zap className="text-white" size={18} />
              </div>
              <div className={cn("min-w-0", isSidebarCollapsed && "lg:hidden")}>
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#5644E5]">Business suite</p>
                <span className="block truncate text-xl font-black tracking-tight text-slate-950">vCue Hub</span>
              </div>
            </div>
          </div>
          <div className={cn("flex items-center gap-2", isSidebarCollapsed && "lg:w-full lg:justify-center")}>
            <button
              type="button"
              onClick={() => setIsSidebarCollapsed((prev) => !prev)}
              title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white/80 text-slate-600 transition-all hover:bg-white lg:flex"
            >
              <ChevronRight className={cn("transition-transform", !isSidebarCollapsed && "rotate-180")} size={18} />
            </button>
            <button type="button" onClick={() => setIsSidebarOpen(false)} className="p-2 text-slate-500 lg:hidden">
              <ChevronRight className="rotate-180" />
            </button>
          </div>
        </div>

        <div className={cn("px-5 pb-2", isSidebarCollapsed && "lg:hidden")}>
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-400">Workspace Navigation</p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-4 py-2 no-scrollbar">
          <NavItem
            icon={<LayoutDashboard size={20} />}
            label="Dashboard"
            active={activeView === 'dashboard'}
            onClick={() => { setActiveView('dashboard'); setIsSidebarOpen(false); }}
            collapsed={isSidebarCollapsed}
          />
          <NavItem
            icon={<Users size={20} />}
            label="Subscriptions"
            active={activeView === 'subscriptions'}
            onClick={() => { setActiveView('subscriptions'); setIsSidebarOpen(false); }}
            badge={subscriptionBadge}
            collapsed={isSidebarCollapsed}
          />
          <NavItem
            icon={<Settings size={20} />}
            label="Settings"
            active={activeView === 'settings'}
            onClick={() => { setActiveView('settings'); setIsSidebarOpen(false); }}
            collapsed={isSidebarCollapsed}
          />
        </nav>

        <div className="border-t border-slate-200/80 p-4">
          <div className={cn(
            "mb-3 flex items-center gap-3 rounded-[1.4rem] border border-slate-200 bg-white/70 px-3 py-3",
            isSidebarCollapsed && "lg:justify-center lg:px-2"
          )}>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#5644E5]/10 text-sm font-black text-[#5644E5]">
              {hubAccountName[0] || 'U'}
            </div>
            <div className={cn("min-w-0", isSidebarCollapsed && "lg:hidden")}>
              <p className="truncate text-sm font-bold">{hubAccountName}</p>
              <p className="truncate text-xs text-slate-500">{hubAccountEmail}</p>
            </div>
          </div>
          <button
            onClick={() => setShowLogoutConfirm(true)}
            title="Sign Out"
            className={cn("flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold text-red-500 transition-all hover:bg-red-500/10", isSidebarCollapsed && "lg:justify-center lg:px-0")}
          >
            <LogOut size={20} />
            <span className={cn(isSidebarCollapsed && "lg:hidden")}>Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="screen-shell desktop-sidebar-offset relative">
        <div className="mx-auto max-w-[84rem]">
          <header className="mb-7 rounded-[1.8rem] border border-white/80 bg-[linear-gradient(135deg,_#ffffff_0%,_#f7f4ff_52%,_#f1edff_100%)] p-5 shadow-[0_24px_70px_rgba(86,68,229,0.12)] backdrop-blur-xl md:p-6">
            <div className="grid gap-6">
              <div>
                <div className="flex items-start gap-4 min-w-0">
                  <button
                    type="button"
                    onClick={() => setIsSidebarOpen(true)}
                    className="rounded-xl bg-slate-200 p-2 text-slate-600 lg:hidden"
                  >
                    <Filter size={20} />
                  </button>
                  <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.32em] text-[#5644E5]">
                  {activeView === 'subscriptions'
                    ? 'Subscription center'
                    : activeView === 'settings'
                      ? 'Workspace settings'
                      : isFirstSubscriptionView
                        ? 'Choose your subscription'
                        : 'Dashboard'}
                </p>
                <h1 className="mt-2.5 text-[2rem] font-black tracking-tight text-slate-950 md:text-[2.15rem]">
                  {activeView === 'subscriptions'
                    ? 'Manage your plan, trial, and unlocked services.'
                    : activeView === 'settings'
                      ? 'Keep your workspace tidy and ready.'
                      : isFirstSubscriptionView
                        ? 'Select the vCue services you want to unlock.'
                        : 'Access your Business Tools from one centralized Hub.'}
                </h1>
                <div className="mt-2.5 flex flex-wrap items-center gap-3">
                  {!isFirstSubscriptionView && activeView === 'dashboard' && (
                    <button
                      onClick={() => setActiveView('subscriptions')}
                      className="inline-flex items-center gap-2 rounded-2xl border border-[#D9D3FF] bg-white px-4 py-2 text-[12px] font-bold text-[#5644E5] shadow-sm transition-all hover:bg-[#f6f2ff]"
                    >
                      Add more tools
                      <ArrowRight size={14} />
                    </button>
                  )}
                  <p className="max-w-3xl text-[12px] font-medium leading-5 text-slate-500">
                  {activeView === 'subscriptions'
                    ? 'Track your current subscription, trial state, and the products your account can access.'
                    : activeView === 'settings'
                      ? 'Settings is ready for your next customization pass.'
                      : isFirstSubscriptionView
                        ? 'If this is your first time here, start with vCue One for full access or unlock only the individual services you want right now.'
                        : 'Your home dashboard now works like an app drawer, showing only the products your account can access right now.'}
                  </p>
                </div>
                {activeView !== 'settings' && (
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <span className="rounded-full bg-[#5644E5] px-3 py-1.5 text-[11px] font-bold text-white">
                      {hasBundle ? 'vCue One active' : 'Annual bundle'}
                    </span>
                    <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-[11px] font-bold text-emerald-700">
                      {subscriptionState.planStatus === 'trial' ? `Trial until ${trialEndsAtLabel || 'active'}` : 'Trial ready'}
                    </span>
                    {isFirstSubscriptionView && (
                      <span className="rounded-full bg-sky-100 px-3 py-1.5 text-[11px] font-bold text-sky-700">
                        Service unlocks
                      </span>
                    )}
                  </div>
                )}
                  </div>
                </div>
              </div>
            </div>
          </header>

          {activeView === 'dashboard' && (isFirstSubscriptionView ? (
            <>
          <section className="mb-7">
            <div className="mb-5 flex items-center gap-3">
              <Crown className="text-[#5644E5]" size={20} />
              <h2 className="text-lg font-black tracking-tight text-slate-950">Bundle plan</h2>
            </div>
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
              {plans.map((plan) => (
                <div
                  key={plan.id}
                  className={cn(
                    "rounded-[1.8rem] border p-5 shadow-[0_20px_60px_rgba(86,68,229,0.10)]",
                    plan.featured ? "border-[#5644E5] bg-[linear-gradient(135deg,_#f7f4ff_0%,_#ffffff_55%,_#efeaff_100%)]" : "border-[#E2DEFF] bg-white"
                  )}
                >
                  <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#5644E5]">Featured plan</p>
                      <h3 className="mt-2 text-[1.8rem] font-black tracking-tight text-slate-950">{plan.name}</h3>
                      <p className="mt-2 max-w-xl text-[13px] leading-6 text-slate-500">{plan.description}</p>
                      <div className="mt-4">
                        <AnimatedIconStrip items={plan.visuals} mode="bundle" />
                      </div>
                    </div>
                    <div className="w-fit min-w-[7.75rem] justify-self-end rounded-[1rem] border border-[#BBAFFF] bg-[#5644E5] px-3.5 py-2.5 text-right text-white shadow-[0_18px_40px_rgba(86,68,229,0.22)]">
                      <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/80">One annual fee</p>
                      <p className="mt-1 text-[1.3rem] font-black tracking-tight">{plan.price}</p>
                      <p className="text-[12px] font-medium text-white/80">{plan.cadence}</p>
                    </div>
                  </div>

                  <div className="mt-5 grid gap-3 md:grid-cols-2">
                    {plan.highlights.map((highlight) => (
                      <div key={highlight} className="flex items-center gap-3 rounded-2xl border border-[#D9D3FF] bg-white/90 px-4 py-3 text-[13px] font-semibold text-slate-700">
                        <CheckCircle2 className="text-[#5644E5]" size={16} />
                        {highlight}
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 flex flex-wrap gap-3">
                    <button
                      onClick={handleStartBundleTrial}
                      className="inline-flex items-center gap-2 rounded-2xl bg-[#5644E5] px-5 py-3 text-[13px] font-bold text-white shadow-lg shadow-[#5644E5]/20 transition-all hover:bg-[#4331d2]"
                    >
                      Get Started
                      <ArrowRight size={16} />
                    </button>
                    <div className="inline-flex items-center gap-2 rounded-2xl border border-[#D9D3FF] bg-white px-5 py-3 text-[13px] font-medium text-slate-500">
                      <Shield size={16} className="text-[#5644E5]" />
                      All in One Business Suite
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-[13px] font-medium text-emerald-700">
                      <Sparkles size={16} className="text-emerald-600" />
                      7 Days Free Trial
                    </div>
                  </div>
                </div>
              ))}

              <div className="rounded-[1.8rem] border border-[#D9D3FF] bg-[linear-gradient(180deg,_#ffffff_0%,_#faf7ff_100%)] p-5 shadow-[0_20px_60px_rgba(86,68,229,0.08)]">
                <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#5644E5]">How access works</p>
                <div className="mt-4 space-y-3">
                  <InfoLine icon={Lock} title="Pay per service" copy="If you subscribe to only one tool, only that tool becomes available in the dashboard." />
                  <InfoLine icon={MessageSquare} title="Start with WhatsApp only" copy="You can take just vCue Connect now and add CRM or other services later." />
                  <InfoLine icon={Globe} title="Expand when ready" copy="Every add-on can be unlocked later with a separate payment flow." />
                </div>
              </div>
            </div>
          </section>

          <section className="mb-7">
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-black tracking-tight text-slate-950">Individual services</h2>
                <p className="mt-1 text-[13px] text-slate-500">Subscribe only to the services you need right now.</p>
              </div>
              <div className="rounded-full border border-[#D9D3FF] bg-[#FAF9FF] px-4 py-2 text-xs font-bold uppercase tracking-[0.24em] text-[#5644E5]">
                Testing price: INR 1
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-2">
              {serviceCatalog.map((service, idx) => {
                const isUnlocked = unlockedServices[service.id];
                const setupRequired = toolStatusMap[service.id] === 'Pending Setup';
                return (
                  <motion.div
                    key={service.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.06 }}
                    className={cn(
                      "rounded-[1.7rem] border p-5 shadow-[0_18px_50px_rgba(86,68,229,0.08)]",
                      "border-[#D9D3FF]",
                      service.surface
                    )}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className={cn("flex h-12 w-12 items-center justify-center rounded-2xl border", service.accent)}>
                        <service.icon size={22} />
                      </div>
                      <span className={cn(
                        "rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em]",
                        isUnlocked ? "bg-emerald-100 text-emerald-700" : service.ribbon
                      )}>
                        {isUnlocked ? 'Unlocked' : 'Locked'}
                      </span>
                    </div>

                    <h3 className="mt-4 text-lg font-bold tracking-tight text-slate-950">{service.name}</h3>
                    <p className="mt-2 text-[13px] leading-6 text-slate-500">{service.description}</p>

                    <div className="mt-4">
                      <AnimatedIconStrip items={service.visuals} mode={service.id === 'whatsapp' ? 'connect' : service.id === 'crm' ? 'crm' : 'service'} />
                    </div>

                    <div className="mt-4 flex items-center justify-between rounded-2xl border border-[#E2DEFF] bg-[#FAF9FF] px-4 py-4">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#5644E5]">Price</p>
                        <p className="mt-1 text-[1.6rem] font-black tracking-tight text-slate-950">{service.price}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-bold uppercase tracking-[0.22em] text-slate-400">Access</p>
                        <p className="mt-1 text-[13px] font-semibold text-slate-600">{isUnlocked ? 'Available now' : 'Pay to unlock'}</p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-3">
                      {isUnlocked && service.path !== '#' ? (
                        <button
                          onClick={() => navigate(service.path)}
                          className="inline-flex items-center gap-2 rounded-2xl bg-[#5644E5] px-5 py-3 text-[13px] font-bold text-white shadow-lg shadow-[#5644E5]/20 transition-all hover:bg-[#4331d2]"
                        >
                          {setupRequired ? 'Setup Service' : 'Open Service'}
                          <ArrowRight size={16} />
                        </button>
                      ) : (
                        <button className="inline-flex items-center gap-2 rounded-2xl bg-[#5644E5] px-5 py-3 text-[13px] font-bold text-white shadow-lg shadow-[#5644E5]/20 transition-all hover:bg-[#4331d2]">
                          Get Started
                          <ArrowRight size={16} />
                        </button>
                      )}

                      {!isUnlocked && (
                        <div className="inline-flex items-center gap-2 rounded-2xl border border-[#D9D3FF] bg-white px-5 py-3 text-[13px] font-medium text-slate-500">
                          <Lock size={15} className="text-[#5644E5]" />
                          Locked until payment
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </section>

          <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="rounded-[1.8rem] border border-[#D9D3FF] bg-[linear-gradient(180deg,_#ffffff_0%,_#faf7ff_100%)] p-5 shadow-[0_18px_50px_rgba(86,68,229,0.06)]">
              <h2 className="text-lg font-black tracking-tight text-slate-950">Current access status</h2>
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                <MiniStat label="Bundle plan" value={hasBundle ? 'Active' : 'Not active'} />
                <MiniStat label="Unlocked tools" value={String(Object.values(unlockedServices).filter(Boolean).length)} />
                <MiniStat label="Billing mode" value="Annual / add-on" />
              </div>
            </div>
          </section>
            </>
          ) : (
            <>
              <section className="mb-7">
                <div className="mb-5 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-black tracking-tight text-slate-950">Apps & tools</h2>
                    <p className="mt-1 text-[13px] text-slate-500">Only the services your account can use are shown here.</p>
                  </div>
                </div>

                <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                  {availableServices.map((service, idx) => {
                    const setupRequired = toolStatusMap[service.id] === 'Pending Setup';

                    return (
                      <motion.button
                        key={service.id}
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.06 }}
                        onClick={() => service.path !== '#' && navigate(service.path)}
                        className={cn(
                          "group rounded-[1.8rem] border p-5 text-left shadow-[0_20px_55px_rgba(86,68,229,0.08)] transition-all hover:-translate-y-1 hover:shadow-[0_28px_70px_rgba(86,68,229,0.14)]",
                          "border-[#D9D3FF]",
                          service.surface
                        )}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className={cn("flex h-12 w-12 items-center justify-center rounded-2xl border", service.accent)}>
                            <service.icon size={22} />
                          </div>
                          <span className={cn(
                            "rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em]",
                            toolStatusMap[service.id] === 'Connected'
                              ? "bg-emerald-100 text-emerald-700"
                              : toolStatusMap[service.id] === 'Disconnected'
                                ? "bg-rose-100 text-rose-700"
                                : "bg-amber-100 text-amber-700"
                          )}>
                            {toolStatusMap[service.id]}
                          </span>
                        </div>

                        <h3 className="mt-4 text-lg font-bold tracking-tight text-slate-950">{service.name}</h3>
                        <p className="mt-2 text-[13px] leading-6 text-slate-500">{service.description}</p>

                        <div className="mt-4">
                          <AnimatedIconStrip items={service.visuals} mode={service.id === 'whatsapp' ? 'connect' : service.id === 'crm' ? 'crm' : 'service'} />
                        </div>

                        <div className="mt-4 flex items-center justify-between rounded-2xl border border-[#E2DEFF] bg-white/80 px-4 py-3">
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">Mode</p>
                            <p className="mt-1 text-[13px] font-semibold text-slate-700">
                              {toolStatusMap[service.id] === 'Pending Setup'
                                ? 'Setup required'
                                : subscriptionState.planStatus === 'trial'
                                  ? 'Trial access'
                                  : 'Subscribed'}
                            </p>
                          </div>
                          <div className="inline-flex items-center gap-2 text-[13px] font-bold text-[#5644E5] transition-transform group-hover:translate-x-1">
                            {setupRequired ? 'Setup' : 'Open'}
                            <ArrowRight size={16} />
                          </div>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </section>
            </>
          ))}

          {activeView === 'subscriptions' && (
            <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
              <div className="rounded-[1.8rem] border border-[#D9D3FF] bg-[linear-gradient(180deg,_#ffffff_0%,_#faf7ff_100%)] p-5 shadow-[0_18px_50px_rgba(86,68,229,0.06)]">
                <h2 className="text-lg font-black tracking-tight text-slate-950">Subscription status</h2>
                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  <MiniStat label="Active plan" value={hasBundle ? 'vCue One' : 'Custom'} />
                  <MiniStat label="Unlocked tools" value={String(Object.values(unlockedServices).filter(Boolean).length)} />
                  <MiniStat label="Trial status" value={subscriptionState.planStatus === 'trial' ? 'In trial' : 'Active'} />
                </div>
              </div>

              <div className="rounded-[1.8rem] border border-[#D9D3FF] bg-[linear-gradient(180deg,_#ffffff_0%,_#f4fdf8_100%)] p-5 shadow-[0_18px_50px_rgba(86,68,229,0.06)]">
                <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#5644E5]">Included access</p>
                <div className="mt-4 space-y-3">
                  {availableServices.length === 0 ? (
                    <p className="text-[13px] leading-6 text-slate-500">No services unlocked yet.</p>
                  ) : (
                    availableServices.map((service) => (
                      <div key={service.id} className="flex items-center gap-3 rounded-2xl border border-[#D9D3FF] bg-white px-4 py-3">
                        <div className={cn("flex h-10 w-10 items-center justify-center rounded-2xl border", service.accent)}>
                          <service.icon size={18} />
                        </div>
                        <div>
                          <p className="text-[13px] font-bold text-slate-900">{service.name}</p>
                          <p className="text-[12px] text-slate-500">{subscriptionState.planStatus === 'trial' ? 'Trial access' : 'Subscribed access'}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          )}

          {activeView === 'settings' && (
            <section className="rounded-[1.8rem] border border-[#D9D3FF] bg-[linear-gradient(180deg,_#ffffff_0%,_#faf7ff_100%)] p-6 shadow-[0_18px_50px_rgba(86,68,229,0.06)]">
              <h2 className="text-lg font-black tracking-tight text-slate-950">Settings</h2>
              <p className="mt-2 text-[13px] leading-6 text-slate-500">
                This page is ready for the next customization pass for profile, preferences, notifications, and workspace controls.
              </p>
            </section>
          )}
        </div>
      </main>

      <AnimatePresence>
        {showLogoutConfirm && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
              onClick={() => setShowLogoutConfirm(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              className="relative w-full max-w-md rounded-[1.8rem] border border-[#D9D3FF] bg-white p-6 shadow-[0_28px_80px_rgba(86,68,229,0.16)]"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#5644E5]">Sign out</p>
              <h3 className="mt-3 text-2xl font-black tracking-tight text-slate-950">Are you sure you want to sign out?</h3>
              <p className="mt-3 text-[13px] leading-6 text-slate-500">
                You will be signed out of vCue Hub and returned to the login screen.
              </p>
              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(false)}
                  className="flex-1 rounded-2xl border border-[#D9D3FF] bg-white px-4 py-3 text-[13px] font-bold text-slate-600 transition-all hover:bg-[#f8f5ff]"
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setShowLogoutConfirm(false);
                    await handleLogout();
                  }}
                  className="flex-1 rounded-2xl bg-[#5644E5] px-4 py-3 text-[13px] font-bold text-white shadow-lg shadow-[#5644E5]/20 transition-all hover:bg-[#4331d2]"
                >
                  Yes
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NavItem({ icon, label, active = false, onClick, badge, collapsed = false }: { icon: React.ReactNode; label: string; active?: boolean; onClick?: () => void; badge?: string; collapsed?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={collapsed ? label : undefined}
      className={cn(
        "group flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-sm font-medium transition-all",
        collapsed && "lg:justify-center",
        active
          ? "border-[#D9D3FF] bg-[#F2F0FF] text-[#5644E5] shadow-[0_12px_30px_rgba(86,68,229,0.10)]"
          : "border-transparent text-slate-500 hover:border-slate-200 hover:bg-white hover:text-slate-900"
      )}
    >
      <span className="flex items-center gap-3">
        <span className={cn(
          "flex h-10 w-10 items-center justify-center rounded-2xl transition-all",
          active ? "bg-white text-[#5644E5]" : "bg-slate-100 text-slate-500 group-hover:bg-slate-200"
        )}>
          {icon}
        </span>
        <span className={cn("font-semibold", collapsed && "lg:hidden")}>{label}</span>
      </span>
      {badge && !collapsed && (
        <span className={cn(
          "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em]",
          active ? "bg-white text-[#5644E5]" : "bg-[#F2F0FF] text-[#5644E5]"
        )}>
          {badge}
        </span>
      )}
    </button>
  );
}

function InfoLine({ icon: Icon, title, copy }: { icon: any; title: string; copy: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-[#E2DEFF] bg-[#FAF9FF] p-3.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white text-[#5644E5]">
        <Icon size={16} />
      </div>
      <div>
        <p className="text-[13px] font-bold text-slate-900">{title}</p>
        <p className="mt-1 text-[13px] leading-6 text-slate-500">{copy}</p>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[#E2DEFF] bg-[#FAF9FF] p-4">
      <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400">{label}</p>
      <p className="mt-2 text-lg font-black tracking-tight text-slate-950">{value}</p>
    </div>
  );
}

function AnimatedIconStrip({
  items,
  mode
}: {
  items: Array<{ label: string; icon: any }>;
  mode: 'bundle' | 'connect' | 'crm' | 'service';
}) {
  const heightClass = mode === 'bundle' ? 'h-[8.1rem]' : 'h-[8.75rem]';
  const positions = mode === 'bundle'
    ? [
        { left: '2%', top: '17%' },
        { left: '15%', top: '15%' },
        { left: '28%', top: '17%' },
        { left: '41%', top: '15%' },
        { left: '54%', top: '17%' },
        { left: '67%', top: '15%' },
        { left: '80%', top: '17%' },
        { left: '89%', top: '15%' }
      ]
    : [
        { left: '6%', top: '16%' },
        { left: '56%', top: '12%' },
        { left: '12%', top: '58%' },
        { left: '62%', top: '56%' }
      ];

  return (
    <div className={cn("relative overflow-hidden rounded-[1.5rem] border border-[#D9D3FF] bg-[#FAF9FF]", heightClass)}>
      <motion.div
        animate={{ scale: [1, 1.05, 1], opacity: [0.22, 0.38, 0.22] }}
        transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#5644E5]/10 blur-2xl"
      />
      <div className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[1.2rem] bg-[#5644E5] text-white shadow-lg shadow-[#5644E5]/20">
        {mode === 'connect' ? <MessageSquare size={24} /> : mode === 'crm' ? <Users size={24} /> : <Crown size={24} />}
      </div>
      {items.map((item, index) => {
        const Icon = item.icon;
        const position = positions[index] || positions[positions.length - 1];
        const drift = mode === 'connect' ? 8 : mode === 'crm' ? 10 : 12;
        return (
          <motion.div
            key={`${item.label}-${index}`}
            animate={{
              x: [0, index % 2 === 0 ? drift : -drift, 0],
              y: [0, index % 3 === 0 ? -6 : 8, 0],
              rotate: [0, index % 2 === 0 ? -2 : 2, 0]
            }}
            transition={{
              duration: 4.2 + index * 0.22,
              repeat: Infinity,
              ease: 'easeInOut'
            }}
            style={{ left: position.left, top: position.top }}
            className={cn(
              "absolute border border-[#D9D3FF] bg-white shadow-sm",
              mode === 'bundle' ? "rounded-xl px-2.5 py-2" : "rounded-2xl px-3 py-2"
            )}
          >
            <div className="flex items-center gap-2">
              <div className={cn(
                "flex items-center justify-center bg-[#F2F0FF] text-[#5644E5]",
                mode === 'bundle' ? "h-7 w-7 rounded-xl" : "h-8 w-8 rounded-2xl"
              )}>
                <Icon size={mode === 'bundle' ? 14 : 16} />
              </div>
              <span className={cn("font-bold text-slate-700", mode === 'bundle' ? "text-[10px]" : "text-[11px]")}>{item.label}</span>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
