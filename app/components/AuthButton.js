"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";

export default function AuthButton({ compact = false, onCloseMenu }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
      }
    );

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  async function signIn(provider) {
    setAuthError("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.origin },
    });
    if (error) {
      setAuthError(error.message);
    }
  }

  async function signOut() {
    setAuthError("");
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAuthError(error.message);
    } else if (onCloseMenu) {
      onCloseMenu();
    }
  }

  if (loading) {
    return <div className="text-xs text-slate-400 py-1">Checking session...</div>;
  }

  if (user) {
    const label =
      user.user_metadata?.name ||
      user.user_metadata?.full_name ||
      user.email ||
      "Account";

    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2.5 rounded-xl bg-slate-900/80 border border-slate-700/70 px-3 py-2">
          {user.user_metadata?.avatar_url ? (
            <img
              src={user.user_metadata.avatar_url}
              alt="avatar"
              className="w-7 h-7 rounded-full border border-cyan-400/40 shrink-0"
            />
          ) : (
            <div className="w-7 h-7 rounded-full bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-xs font-semibold text-cyan-300 shrink-0">
              {label.slice(0, 1).toUpperCase()}
            </div>
          )}
          <span className="text-xs text-slate-200 truncate">{label}</span>
        </div>
        <button
          onClick={signOut}
          className="w-full rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-200 text-xs font-medium py-2 transition"
        >
          Sign out
        </button>
        {authError && <p className="text-[11px] text-rose-300">{authError}</p>}
      </div>
    );
  }

  return (
    <div className={`space-y-2 ${compact ? "" : "mt-1"}`}>
      <button
        onClick={() => signIn("github")}
        className="w-full flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900/90 hover:border-cyan-400/50 hover:bg-slate-800 text-slate-100 text-xs font-medium px-3.5 py-2.5 transition"
      >
        <span>Continue with GitHub</span>
        <span className="text-cyan-400">OAuth</span>
      </button>
      <button
        onClick={() => signIn("google")}
        className="w-full flex items-center justify-between rounded-xl border border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-100 text-xs font-medium px-3.5 py-2.5 transition"
      >
        <span>Continue with Google</span>
        <span className="text-cyan-300">OAuth</span>
      </button>
      {authError && <p className="text-[11px] text-rose-300">{authError}</p>}
    </div>
  );
}
