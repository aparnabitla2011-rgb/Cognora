"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { hasAccess, saveSignIn, startGuestMode } from "@/lib/auth";

type Mode = "signin" | "register";

function Field({
  id,
  label,
  type = "text",
  value,
  onChange,
  autoComplete,
}: {
  id: string;
  label: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-bold">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        required
        className="w-full rounded-xl border border-line bg-white px-4 py-3 focus-visible:outline-2 focus-visible:outline-pine"
      />
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (hasAccess()) router.replace("/dashboard");
  }, [router]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response =
        mode === "register"
          ? await api.register(name.trim(), email.trim(), password)
          : await api.login(email.trim(), password);
      saveSignIn(response.token, response.user);
      router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  function continueAsGuest() {
    startGuestMode();
    router.replace("/dashboard");
  }

  return (
    <div className="mx-auto max-w-md space-y-8 py-10">
      <header className="space-y-3 text-center">
        <span className="eyebrow">
          <span className="eyebrow-dot" /> Welcome
        </span>
        <h1 className="font-display text-4xl">
          {mode === "signin" ? "Sign in to keep your learning." : "Create your account."}
        </h1>
        <p className="body-copy">Your history follows you across devices.</p>
      </header>

      <div className="panel space-y-6">
        <div role="tablist" className="grid grid-cols-2 gap-2 rounded-full bg-paper p-1">
          {(["signin", "register"] as const).map((option) => (
            <button
              key={option}
              type="button"
              role="tab"
              aria-selected={mode === option}
              onClick={() => {
                setMode(option);
                setError(null);
              }}
              className={`rounded-full px-4 py-2 text-sm font-bold ${
                mode === option ? "bg-pine text-paper" : "text-slate"
              }`}
            >
              {option === "signin" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="space-y-4">
          {mode === "register" && (
            <Field id="name" label="Your name" value={name} onChange={setName} autoComplete="name" />
          )}
          <Field id="email" label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
          <Field
            id="password"
            label={mode === "register" ? "Password (at least 8 characters)" : "Password"}
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete={mode === "register" ? "new-password" : "current-password"}
          />
          <button type="submit" disabled={busy} className="button-primary w-full disabled:opacity-50">
            {busy ? "Please wait…" : mode === "register" ? "Create account" : "Sign in"}
          </button>
        </form>

        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}
      </div>

      <div className="panel-soft space-y-3 text-center">
        <p className="font-display text-xl">Just exploring?</p>
        <p className="helper-text">Try a challenge without an account. Your progress stays in this browser.</p>
        <button type="button" onClick={continueAsGuest} className="button-secondary">
          Continue as guest
        </button>
      </div>
    </div>
  );
}
