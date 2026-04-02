/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase';
import ConnectDashboard from './pages/ConnectDashboard';
import CrmDashboard from './pages/CrmDashboard';
import ProductDashboard from './pages/ProductDashboard';
import Auth from './pages/Auth';
import Onboarding from './pages/Onboarding';

import { MessageSquare } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [showSplash, setShowSplash] = useState(false);
  const previousUserRef = useRef<User | null>(null);
  const splashTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      const hadPreviousUser = previousUserRef.current !== null;
      if (currentUser && !hadPreviousUser) {
        setShowSplash(true);
        if (splashTimeoutRef.current) {
          clearTimeout(splashTimeoutRef.current);
        }
        splashTimeoutRef.current = setTimeout(() => setShowSplash(false), 2000);
      }

      previousUserRef.current = currentUser;
      setUser(currentUser);

      if (!currentUser) {
        if (splashTimeoutRef.current) {
          clearTimeout(splashTimeoutRef.current);
        }
        setShowSplash(false);
        setOnboarded(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (splashTimeoutRef.current) {
        clearTimeout(splashTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (user) {
      const unsubscribeDoc = onSnapshot(doc(db, 'users', user.uid), (docSnap) => {
        if (docSnap.exists()) {
          setOnboarded(!!docSnap.data().onboarded);
        } else {
          setOnboarded(false);
        }
        setLoading(false);
      }, (error) => {
        console.error("Firestore Error:", error);
        setLoading(false);
      });

      return () => unsubscribeDoc();
    }
  }, [user]);

  if (loading || showSplash) {
    return (
      <div className="app-mesh-light app-safe-screen flex items-center justify-center px-4 sm:px-6">
        <div className="flex flex-col items-center gap-6">
          <div className="flex h-20 w-20 items-center justify-center rounded-[1.8rem] bg-[#5644E5] shadow-[0_24px_60px_rgba(86,68,229,0.26)] animate-bounce">
            <MessageSquare className="text-white" size={40} />
          </div>
          <div className="flex flex-col items-center gap-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#5644E5]">Business Suite</p>
            <h1 className="text-2xl font-black tracking-tighter text-slate-950">vCue Hub</h1>
            <div className="flex gap-1">
              <div className="w-2 h-2 rounded-full bg-[#5644E5] animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-2 h-2 rounded-full bg-[#5644E5] animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-2 h-2 rounded-full bg-[#5644E5] animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        <Route 
          path="/auth" 
          element={!user ? <Auth /> : <Navigate to="/" replace />} 
        />
        <Route 
          path="/onboarding" 
          element={user && onboarded === false ? <Onboarding /> : (user && onboarded === null ? <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center text-white">Error loading user profile. Please refresh.</div> : <Navigate to="/" replace />)} 
        />
        <Route 
          path="/whatsapp" 
          element={
            user ? (
              onboarded === true ? (
                <ConnectDashboard />
              ) : onboarded === false ? (
                <Navigate to="/onboarding" replace />
              ) : (
                <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center text-white">Error loading user profile. Please refresh.</div>
              )
            ) : (
              <Navigate to="/auth" replace />
            )
          } 
        />
        <Route 
          path="/crm" 
          element={
            user ? (
              onboarded === true ? (
                <CrmDashboard />
              ) : onboarded === false ? (
                <Navigate to="/onboarding" replace />
              ) : (
                <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center text-white">Error loading user profile. Please refresh.</div>
              )
            ) : (
              <Navigate to="/auth" replace />
            )
          } 
        />
        <Route 
          path="/" 
          element={
            user ? (
              onboarded === true ? (
                <ProductDashboard />
              ) : onboarded === false ? (
                <Navigate to="/onboarding" replace />
              ) : (
                <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center text-white">Error loading user profile. Please refresh.</div>
              )
            ) : (
              <Navigate to="/auth" replace />
            )
          } 
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}
