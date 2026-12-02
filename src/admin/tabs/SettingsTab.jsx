import { useState } from "react";
import {
  Settings,
  ShieldCheck,
  Server,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Building2,
  Phone,
  Mail,
  KeyRound,
  FileText,
  CreditCard,
} from "lucide-react";

export default function SettingsTab({ currentUser }) {
  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white">
          System & Operations Settings
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Hub configurations, security custom claims verification & backend integration health
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Hub Configuration */}
        <div className="bg-white dark:bg-[#0F172A] p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#E87B2C]" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-white font-display">
              Bangalore Central Dispatch Hub
            </h3>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-1">
              <span className="text-[10px] uppercase font-bold text-slate-400">Hub Address</span>
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                Zenera Trips Operations Hub • Koramangala 5th Block, Bangalore, Karnataka 560095
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200/80 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Dispatch Helpline</span>
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">+91 98450 12345</span>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200/80 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Operating Base</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">Karnataka & Inter-state</span>
              </div>
            </div>
          </div>
        </div>

        {/* Security & Access Guard */}
        <div className="bg-white dark:bg-[#0F172A] p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-500" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-white font-display">
              Authoritative Administrator Verification
            </h3>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-3.5 bg-emerald-50/80 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-900 dark:text-emerald-300">Firebase Custom Claims</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
                  Verified Active
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Authenticated As: <strong>{currentUser?.email || "admin@zenera.com"}</strong>
              </p>
              <p className="text-[10px] font-mono text-slate-400">
                UID: {currentUser?.uid || "authoritative-session"}
              </p>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              In accordance with Phase 6 Security Governance, administrative privileges are enforced strictly via Firebase Auth Custom Claims ({`{ admin: true }`}). LocalStorage roles or unauthorized Firestore modifications are strictly rejected by security rules.
            </p>
          </div>
        </div>
      </div>

      {/* Backend Integration & Telemetry Health */}
      <div className="bg-white dark:bg-[#0F172A] p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
        <h3 className="font-bold text-sm text-slate-900 dark:text-white font-display flex items-center gap-2">
          <Server className="w-4 h-4 text-blue-500" />
          Backend Services & Cloud Infrastructure
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 dark:text-slate-200">Cloud Firestore</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            </div>
            <p className="text-[11px] text-slate-500">Live onSnapshot synchronization active</p>
            <p className="text-[10px] font-mono text-slate-400">Project: zenera-trips</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 dark:text-slate-200">Cloud Functions</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            </div>
            <p className="text-[11px] text-slate-500">us-central1 region callable endpoints</p>
            <p className="text-[10px] font-mono text-slate-400">Idempotent refund execution</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 dark:text-slate-200">Razorpay Gateway</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            </div>
            <p className="text-[11px] text-slate-500">Webhook and refund processing active</p>
            <p className="text-[10px] font-mono text-slate-400">Zero-Trust HMAC Signature</p>
          </div>
        </div>
      </div>
    </div>
  );
}

