"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";

export default function AuthButton() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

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

    async function signInWithGitHub() {
        await supabase.auth.signInWithOAuth({
            provider: "github",
            options: { redirectTo: window.location.origin },
        });
    }

    async function signInWithGoogle() {
        await supabase.auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo: window.location.origin },
        });
    }

    async function signOut() {
        await supabase.auth.signOut();
    }

    if (loading) {
        return <div className="text-slate-400 text-sm">Loading...</div>;
    }

    if (user) {
        return (
            <div className="flex items-center gap-3">
                {user.user_metadata?.avatar_url && (
                    <img
                        src={user.user_metadata.avatar_url}
                        alt="avatar"
                        className="w-8 h-8 rounded-full border border-slate-600"
                    />
                )}
                <span className="text-slate-200 text-sm">
                    {user.user_metadata?.name ||
                        user.user_metadata?.full_name ||
                        user.email}
                </span>
                <button
                    onClick={signOut}
                    className="bg-red-600 hover:bg-red-500 text-white text-sm font-semibold px-4 py-1.5 rounded-lg transition"
                >
                    Logout
                </button>
            </div>
        );
    }

    return (
        <div className="flex items-center gap-3">
            <button
                onClick={signInWithGitHub}
                className="bg-slate-700 hover:bg-slate-600 text-white text-sm font-semibold px-4 py-1.5 rounded-lg transition"
            >
                Sign in with GitHub
            </button>
            <button
                onClick={signInWithGoogle}
                className="bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold px-4 py-1.5 rounded-lg transition"
            >
                Sign in with Google
            </button>
        </div>
    );
}
