"use client";

import { useState } from "react";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import { apiRequest } from "@/lib/client-api";
import { Button } from "@/components/ui";

export function DemoButton({
  variant = "gold",
  label = "Explore demo school",
  size = "lg",
}: {
  variant?: "gold" | "secondary" | "primary";
  label?: string;
  size?: "sm" | "md" | "lg";
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleDemo = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiRequest<{ token?: string }>("/api/auth/demo", { method: "POST" });
      if (res?.token && typeof window !== "undefined") {
        localStorage.setItem("skedul_session", res.token);
        document.cookie = `skedul_session=${res.token}; path=/; max-age=${30 * 86400}; SameSite=None; Secure`;
        document.cookie = `skedul_session=${res.token}; path=/; max-age=${30 * 86400}; SameSite=Lax`;
        window.location.href = `/dashboard?session=${encodeURIComponent(res.token)}`;
      } else {
        window.location.href = "/dashboard";
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to open demo");
      setLoading(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-center gap-1.5">
      <Button type="button" variant={variant} size={size} onClick={handleDemo} disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
        {loading ? "Opening demo..." : label}
      </Button>
      {error ? <span className="text-xs text-red-300">{error}</span> : null}
    </div>
  );
}
