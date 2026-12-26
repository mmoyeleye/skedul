"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Info, Loader2, Sparkles } from "lucide-react";
import { AuthLayout } from "@/components/auth-layout";
import { Button, Field, Input, Select } from "@/components/ui";
import { apiRequest } from "@/lib/client-api";
import { DemoButton } from "@/components/demo-button";

export default function RegisterPage() {
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    schoolName: "",
    category: "secondary",
    address: "",
    loadSample: true,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (key: keyof typeof form, value: string | boolean) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const payload = {
      fullName: form.fullName.trim(),
      email: form.email.trim().toLowerCase(),
      password: form.password,
      schoolName: form.schoolName.trim(),
      category: form.category,
      address: form.address.trim(),
      loadSample: form.loadSample,
    };

    try {
      const res = await apiRequest<{ token?: string; alreadyExisted?: boolean }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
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
      setError(err instanceof Error ? err.message : "Unable to create account. Please try again.");
      setLoading(false);
    }
  };

  const isEmailExistsError = error.toLowerCase().includes("already registered");

  return (
    <AuthLayout
      title="Create your school workspace"
      subtitle="Plug in your school's data and start generating timetable spreadsheets."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-forest-800 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {/* Reassuring setup notice answering user question */}
      <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-forest-100 bg-forest-50 p-3 text-xs text-forest-900">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-forest-700" />
        <div>
          <span className="font-semibold">No setup or installation required!</span>
          <p className="mt-0.5 text-forest-800/80">
            Just enter your school details below to start. Your data is saved in this app&apos;s PostgreSQL database.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your full name">
            <Input
              required
              value={form.fullName}
              onChange={(e) => set("fullName", e.target.value)}
              placeholder="e.g. Mrs. Ada Obi"
              autoComplete="name"
            />
          </Field>
          <Field label="Email address">
            <Input
              required
              type="email"
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
              placeholder="admin@school.edu.ng"
              autoComplete="email"
            />
          </Field>
        </div>
        <Field label="Password" hint="At least 6 characters">
          <div className="relative">
            <Input
              required
              type={showPassword ? "text" : "password"}
              minLength={6}
              value={form.password}
              onChange={(e) => set("password", e.target.value)}
              placeholder="Choose a password"
              className="pr-10"
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              className="absolute right-3 top-2.5 text-ink-500 hover:text-ink-900 cursor-pointer"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>

        <div className="border-t border-cream-100 pt-4">
          <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.16em] text-forest-700">School profile</p>
          <div className="space-y-4">
            <Field label="School name">
              <Input
                required
                value={form.schoolName}
                onChange={(e) => set("schoolName", e.target.value)}
                placeholder="e.g. St. Mary's Grammar School, Enugu"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="School level">
                <Select value={form.category} onChange={(e) => set("category", e.target.value)}>
                  <option value="secondary">Secondary (JSS 1–3, SS 1–3)</option>
                  <option value="primary">Primary (Primary 1–6)</option>
                  <option value="combined">Primary & Secondary</option>
                </Select>
              </Field>
              <Field label="Location / Address">
                <Input
                  value={form.address}
                  onChange={(e) => set("address", e.target.value)}
                  placeholder="City, State"
                />
              </Field>
            </div>
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-forest-100 bg-forest-50 p-3.5">
          <input
            type="checkbox"
            checked={form.loadSample}
            onChange={(e) => set("loadSample", e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-forest-800"
          />
          <span>
            <span className="flex items-center gap-1.5 text-xs font-semibold text-forest-950">
              <Sparkles className="h-3.5 w-3.5 text-forest-700" /> Pre-fill realistic sample data
            </span>
            <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-500">
              Loads classes, teachers, curriculum subjects, and an initial timetable you can edit, regenerate, or clear.
            </span>
          </span>
        </label>

        {error ? (
          <div className="rounded-lg border border-red-100 bg-red-50 p-3 text-xs text-red-700">
            <p>{error}</p>
            {isEmailExistsError ? (
              <div className="mt-2">
                <Link
                  href={`/login?email=${encodeURIComponent(form.email.trim())}`}
                  className="inline-flex items-center gap-1 font-semibold text-forest-800 underline"
                >
                  Sign in with this email →
                </Link>
              </div>
            ) : null}
          </div>
        ) : null}

        <Button type="submit" className="w-full" size="lg" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          {loading ? "Setting up school workspace..." : "Create school workspace"}
        </Button>
      </form>

      {/* Alternative quick demo option */}
      <div className="mt-6 rounded-xl border border-gold-100 bg-gold-100/40 p-4 text-center">
        <p className="text-xs font-semibold text-forest-950">Just want to preview without filling details?</p>
        <p className="mt-1 text-[11px] text-ink-700">
          Open the Greenfield College demo school in one click:
        </p>
        <div className="mt-3 flex justify-center">
          <DemoButton variant="primary" size="sm" label="One-click instant demo" />
        </div>
      </div>
    </AuthLayout>
  );
}
