import { useState, useEffect } from "react";
import { useAuth } from "../hooks/useAuth";
import { verifyAdminStatus, adminLogin, adminLogout } from "./adminAuth.service";
import { ShieldAlert, Lock, Mail, KeyRound, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

export default function AdminAuthGuard({ children }) {
  const { currentUser, loading: authLoading } = useAuth();
  const [isAdmin, setIsAdmin] = useState(null);
  const [checkingRole, setCheckingRole] = useState(true);

  // Login form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    async function checkRole() {
      if (authLoading) return;

      if (!currentUser) {
        if (isMounted) {
          setIsAdmin(false);
          setCheckingRole(false);
        }
        return;
      }

      setCheckingRole(true);
      const verified = await verifyAdminStatus(currentUser);
      if (isMounted) {
        setIsAdmin(verified);
        setCheckingRole(false);
      }
    }

    checkRole();

    // Re-verify on bfcache back-navigation
    const handlePageShow = (event) => {
      if (event.persisted && currentUser) {
        verifyAdminStatus(currentUser).then((res) => {
          if (isMounted) setIsAdmin(res);
        });
      }
    };
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      isMounted = false;
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [currentUser, authLoading]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setLoginError("Please provide both email and password.");
      return;
    }

    setLoginLoading(true);
    setLoginError(null);

    try {
      await adminLogin(email, password);
      // verifyAdminStatus in login will verify admin privileges
      setIsAdmin(true);
    } catch (err) {
      console.error("Admin sign in failed:", err);
      if (err.message?.includes("ACCESS_DENIED")) {
        setLoginError("Access Denied: This account is not authorized as an administrator.");
      } else if (err.code === "auth/invalid-credential" || err.code === "auth/user-not-found" || err.code === "auth/wrong-password") {
        setLoginError("Invalid administrator credentials. Please check your email and password.");
      } else {
        setLoginError(err.message || "Failed to authenticate administrator.");
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const handleSignOut = async () => {
    await adminLogout();
    setIsAdmin(false);
    setEmail("");
    setPassword("");
  };

  // 1. Initial Auth Loading
  if (authLoading || checkingRole) {
    return (
      <div className="min-h-screen bg-[#F7F4F0] flex flex-col items-center justify-center p-4">
        <div className="w-10 h-10 border-3 border-[#E87B2C]/20 border-t-[#E87B2C] rounded-full animate-spin mb-4" />
        <p className="text-xs font-semibold uppercase tracking-wider text-[#808080]">
          Verifying Administrator Privileges...
        </p>
      </div>
    );
  }

  // 2. Not Logged In -> Show Admin Sign In
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#F7F4F0] text-[#2C2C2C] flex flex-col justify-center items-center p-4 selection:bg-[#E87B2C] selection:text-white">
        <div className="w-full max-w-md bg-white border border-[#E0E0E0] rounded-2xl p-6 sm:p-8 shadow-sm">
          {/* Header */}
          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-xl bg-[#E87B2C]/10 text-[#E87B2C] mx-auto flex items-center justify-center mb-3">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold font-display text-[#2C2C2C]">
              Zenera Control Center
            </h1>
            <p className="text-xs text-[#808080] mt-1">
              Restricted management console for authorized operations staff.
            </p>
          </div>

          {/* Error Banner */}
          {loginError && (
            <div className="mb-5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span>{loginError}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#808080] mb-1.5">
                Admin Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#808080] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@zenera.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#E0E0E0] bg-[#F5F5F5] text-xs text-[#2C2C2C] focus:outline-none focus:border-[#E87B2C] transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#808080] mb-1.5">
                Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#808080] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#E0E0E0] bg-[#F5F5F5] text-xs text-[#2C2C2C] focus:outline-none focus:border-[#E87B2C] transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3 rounded-xl bg-[#E87B2C] text-white font-bold text-xs uppercase tracking-wider shadow-md hover:bg-[#E87B2C]/90 transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2 mt-2"
            >
              {loginLoading ? (
                <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
              ) : (
                <span>Authenticate Session</span>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-[#E0E0E0] text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-[#808080] hover:text-[#2C2C2C] font-medium transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Return to Public Website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 3. Logged In BUT Not an Admin -> 403 Access Denied
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#F7F4F0] text-[#2C2C2C] flex flex-col justify-center items-center p-4">
        <div className="w-full max-w-md bg-white border border-red-200 rounded-2xl p-6 sm:p-8 shadow-sm text-center">
          <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 mx-auto flex items-center justify-center mb-4">
            <ShieldAlert className="w-7 h-7" />
          </div>

          <h2 className="text-xl font-bold font-display text-[#2C2C2C] mb-2">
            403 - Access Denied
          </h2>

          <p className="text-xs text-[#808080] mb-4 leading-relaxed">
            You are signed in as <strong className="text-[#2C2C2C]">{currentUser.email || currentUser.uid}</strong>, but this account is not recognized as a Zenera Administrator.
          </p>

          <div className="p-3 bg-red-50/50 rounded-xl border border-red-100 text-[11px] text-red-700 mb-6 text-left space-y-1">
            <p className="font-bold">Security Notice:</p>
            <p>Administrative privileges require explicit backend verification through custom claims or Firestore roles.</p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={handleSignOut}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-[#E0E0E0] text-xs font-semibold text-[#2C2C2C] hover:bg-gray-50 transition-colors"
            >
              Sign Out
            </button>
            <Link
              to="/"
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#E87B2C] text-white text-xs font-bold hover:bg-[#E87B2C]/90 transition-colors text-center"
            >
              Back to Customer Site
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 4. Authorized Admin -> Render Operator Dashboard
  return children;
}

