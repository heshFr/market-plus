"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2, TrendingUp } from "lucide-react";
import { createClient } from "@/lib/supabase-browser";

export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") {
        router.push("/dashboard");
      }
    });

    const hash = window.location.hash;
    if (!hash) {
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      if (code) {
        supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
          if (error) {
            router.push("/login");
          } else {
            router.push("/dashboard");
          }
        });
      } else {
        router.push("/login");
      }
    }
  }, [router]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-muted">
        <TrendingUp className="h-6 w-6 text-accent" />
      </div>
      <Loader2 className="h-6 w-6 animate-spin text-accent" />
      <p className="text-sm text-muted">Completing sign in...</p>
    </div>
  );
}
