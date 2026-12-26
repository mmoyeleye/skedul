"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, LockKeyhole, Mail } from "lucide-react";
import { AuthLayout } from "@/components/auth-layout";
import { Button, Field, Input } from "@/components/ui";
import { apiRequest } from "@/lib/client-api";
import { DemoButton } from "@/components/demo-button";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const emailParam = params.get("email");
      if (emailParam) setEmail(emailParam);
    }
  }, []);

  const fillDemo = () => {
    setEmail("admin@greenfield.edu.ng");
    setPassword("demo1234");
    setError("");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await apiRequest<{ token?: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const token = res?.token;
      if (token && typeof window !== "undefined") {
        localStorage.setItem("skedul_session", token);
        document.cookie = `skedul_session=${token}; path=/; max-age=${30 * 86400}; SameSite=None; Secure`;
        document.cookie = `skedul_session=${token}; path=/; max-age=${30 * 86400}; SameSite=Lax`;
        window.location.href = `/dashboard?session=${encodeURIComponent(token)}`;
      } else {
        window.location.href = "/dashboard";
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in. Check your email or password.");
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your school's scheduling workspace."
      footer={
        <>
          New to Skedul?{" "}
          <Link href="/register" className="font-semibold text-forest-800 hover:underline">
            Create a school account
          </Link>
        </>
      }
    >
      {/* Reassuring setup notice answering user question */}
      <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-forest-100 bg-forest-50 p-3 text-xs text-forest-900">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-forest-700" />
        <div>
          <span className="font-semibold">No setup or configuration required!</span>
          <p className="mt-0.5 text-forest-800/80">
            Sign in with your email or click the demo button below to open the sample school instantly.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="School email">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-500" />
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@yourschool.edu.ng"
              className="pl-9"
              autoComplete="email"
            />
          </div>
        </Field>
        <Field label="Password">
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-500" />
            <Input
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="pl-9 pr-10"
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-2.5 text-ink-500 hover:text-ink-900 cursor-pointer"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        {error ? (
          <p className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
        ) : null}
        <Button type="submit" className="w-full" size="lg" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          {loading ? "Signing in..." : "Sign in"}
        </Button>
      </form>

      <div className="mt-6 rounded-xl border border-gold-100 bg-gold-100/50 p-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-forest-950">Quick demo credentials</p>
          <button
            type="button"
            onClick={fillDemo}
            className="text-[11px] font-semibold text-forest-800 hover:underline cursor-pointer"
          >
            Auto-fill form
          </button>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-700">
          Email: <span className="font-mono font-semibold">admin@greenfield.edu.ng</span>
          <br />
          Password: <span className="font-mono font-semibold">demo1234</span>
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={fillDemo}>
            Fill into fields
          </Button>
          <DemoButton variant="primary" size="sm" label="One-click instant login" />
        </div>
      </div>
    </AuthLayout>
  );
}
