import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Mail,
  Lock,
  User,
  ArrowRight,
  MessageSquare,
  Zap,
  Phone,
  Globe,
  BarChart3
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider
} from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';

const businessTools = [
  {
    label: 'CRM',
    icon: User,
    text: 'text-[#5644E5]',
    bg: 'bg-[#F2F0FF]',
    border: 'border-[#D9D3FF]',
    left: '5%',
    top: '10%',
    driftX: 10,
    driftY: -8,
    rotate: -2,
  },
  {
    label: 'WhatsApp',
    icon: MessageSquare,
    text: 'text-[#5644E5]',
    bg: 'bg-white',
    border: 'border-[#D9D3FF]',
    left: '61%',
    top: '8%',
    driftX: -10,
    driftY: 9,
    rotate: 3,
  },
  {
    label: 'Email',
    icon: Mail,
    text: 'text-[#5644E5]',
    bg: 'bg-[#F7F5FF]',
    border: 'border-[#D9D3FF]',
    left: '8%',
    top: '58%',
    driftX: 12,
    driftY: 7,
    rotate: -3,
  },
  {
    label: 'Calls',
    icon: Phone,
    text: 'text-[#5644E5]',
    bg: 'bg-white',
    border: 'border-[#D9D3FF]',
    left: '66%',
    top: '54%',
    driftX: -8,
    driftY: -10,
    rotate: 2,
  },
  {
    label: 'Meta Ads',
    icon: Globe,
    text: 'text-[#5644E5]',
    bg: 'bg-[#F2F0FF]',
    border: 'border-[#D9D3FF]',
    left: '20%',
    top: '32%',
    driftX: -9,
    driftY: 10,
    rotate: 2,
  },
  {
    label: 'Google Ads',
    icon: BarChart3,
    text: 'text-[#5644E5]',
    bg: 'bg-white',
    border: 'border-[#D9D3FF]',
    left: '56%',
    top: '34%',
    driftX: 11,
    driftY: -9,
    rotate: -2,
  },
];

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          email: user.email,
          displayName: name,
          onboarded: false,
          createdAt: serverTimestamp()
        });
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (!userDoc.exists()) {
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || '',
          onboarded: false,
          createdAt: serverTimestamp()
        });
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-frame app-mesh-light app-safe-screen relative flex items-center justify-center overflow-hidden px-4 py-4 sm:px-6 sm:py-6 text-slate-900">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(86,68,229,0.12),_transparent_24%),radial-gradient(circle_at_bottom_right,_rgba(16,185,129,0.08),_transparent_20%)]" />
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="form-shell relative w-full rounded-[1.8rem] border border-white/70 bg-white/92 p-5 shadow-[0_28px_80px_rgba(86,68,229,0.14)] backdrop-blur-xl sm:p-6 xl:p-8"
      >
        <div className="grid gap-5 xl:gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-start">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#5644E5] shadow-lg shadow-[#5644E5]/20">
                <MessageSquare className="text-white" size={22} />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#5644E5]">Business suite</p>
                <p className="text-xl font-black tracking-tight text-slate-950">vCue Hub</p>
              </div>
            </div>
            <h1 className="mt-5 text-3xl font-black tracking-tight text-slate-950 md:text-[2rem]">
              {isLogin ? 'Sign in to your workspace' : 'Create your workspace'}
            </h1>
            <p className="mt-2 max-w-lg text-[13px] font-medium leading-6 text-slate-500">
              CRM, WhatsApp, email, calls, and ad operations arranged into one focused login experience.
            </p>
            <div className="mt-5 rounded-[1.6rem] border border-[#D9D3FF] bg-[linear-gradient(180deg,_#faf9ff_0%,_#ffffff_100%)] p-4 shadow-[0_16px_40px_rgba(86,68,229,0.06)]">
              <div className="mb-3 flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#5644E5]">Tools in motion</p>
                  <p className="mt-1.5 text-[13px] font-medium leading-5 text-slate-500">
                    Your business stack in a compact animated cluster.
                  </p>
                </div>
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#5644E5] text-white shadow-lg shadow-[#5644E5]/20">
                  <Zap size={16} />
                </div>
              </div>

              <div className="relative h-[11.75rem] overflow-hidden rounded-[1.3rem] border border-[#D9D3FF] bg-white sm:h-[13.5rem]">
                <motion.div
                  animate={{ y: [0, -5, 0], scale: [1, 1.01, 1] }}
                  transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute left-1/2 top-1/2 w-[8.75rem] -translate-x-1/2 -translate-y-1/2 rounded-[1.4rem] border border-[#D9D3FF] bg-white p-3 text-center shadow-[0_18px_40px_rgba(86,68,229,0.12)] sm:w-[9.75rem]"
                >
                  <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-[#5644E5] text-white">
                    <MessageSquare size={20} />
                  </div>
                  <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.24em] text-[#5644E5]">Unified hub</p>
                  <p className="mt-1.5 text-base font-black tracking-tight text-slate-900">vCue Connect</p>
                  <p className="mt-1 text-[11px] font-medium leading-4 text-slate-500">All your tools flowing together.</p>
                </motion.div>

                {businessTools.map((tool, index) => {
                  const Icon = tool.icon;
                  return (
                    <motion.div
                      key={tool.label}
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{
                        opacity: [0.88, 1, 0.9, 1],
                        x: [0, tool.driftX, 0, -tool.driftX / 1.4, 0],
                        y: [0, tool.driftY, 0, -tool.driftY / 1.4, 0],
                        rotate: [0, tool.rotate, 0, -tool.rotate / 1.4, 0]
                      }}
                      transition={{
                        delay: index * 0.08,
                        duration: 5.2 + index * 0.35,
                        repeat: Infinity,
                        ease: 'easeInOut'
                      }}
                      style={{ left: tool.left, top: tool.top }}
                      className={`absolute w-[6.1rem] rounded-[1rem] border ${tool.bg} ${tool.border} px-2 py-2 shadow-sm sm:w-[7.35rem] sm:px-2.5 sm:py-2.5`}
                    >
                      <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-2xl bg-white shadow-sm">
                          <Icon className={tool.text} size={16} />
                        </div>
                        <div>
                          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-500">On</p>
                          <p className="text-xs font-bold text-slate-800">{tool.label}</p>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-center">
        <form onSubmit={handleAuth} className="space-y-4">
          <AnimatePresence mode="wait">
            {!isLogin && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
              >
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Full name</label>
                <div className="relative">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="John Doe"
                    className="w-full rounded-2xl border border-[#D9D3FF] bg-white py-3.5 pl-12 pr-4 text-[13px] text-slate-900 outline-none focus:border-[#5644E5] focus:ring-2 focus:ring-[#5644E5]/15"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div>
            <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Email address</label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full rounded-2xl border border-[#D9D3FF] bg-white py-3.5 pl-12 pr-4 text-[13px] text-slate-900 outline-none focus:border-[#5644E5] focus:ring-2 focus:ring-[#5644E5]/15"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Password</label>
              {isLogin && (
                <button type="button" className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#5644E5] hover:text-[#4331d2]">
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-2xl border border-[#D9D3FF] bg-white py-3.5 pl-12 pr-4 text-[13px] text-slate-900 outline-none focus:border-[#5644E5] focus:ring-2 focus:ring-[#5644E5]/15"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-600">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#5644E5] py-3.5 text-sm font-bold text-white shadow-xl shadow-[#5644E5]/20 transition-all hover:bg-[#4331d2] disabled:opacity-50"
          >
            {loading ? (
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            ) : (
              <>
                {isLogin ? 'Sign In' : 'Create Account'}
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        <div className="relative mt-8">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[#E2DEFF]" />
          </div>
          <div className="relative flex justify-center text-[10px] font-bold uppercase tracking-[0.24em]">
            <span className="bg-white px-4 text-slate-500">Or continue with</span>
          </div>
        </div>

        <div className="mt-8">
          <button
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="flex w-full items-center justify-center gap-3 rounded-2xl border border-[#D9D3FF] bg-white py-4 font-bold text-slate-900 shadow-sm transition-all hover:bg-[#F8F6FF] disabled:opacity-50"
          >
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="h-5 w-5" alt="Google" />
            Sign in with Google
          </button>
        </div>

        <p className="mt-10 text-center text-sm font-medium text-slate-500">
          {isLogin ? "Don't have an account?" : 'Already have an account?'}{' '}
          <button
            onClick={() => setIsLogin(!isLogin)}
            className="font-bold text-[#5644E5] underline underline-offset-4 hover:text-[#4331d2]"
          >
            {isLogin ? 'Create one now' : 'Sign in here'}
          </button>
        </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
