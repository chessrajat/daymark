"use client";
import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
export function LoginForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = Object.fromEntries(new FormData(e.currentTarget));
      const r = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      if (data.role === "member") {
        window.location.assign("/my-tasks");
        return;
      }
      const next =
        new URLSearchParams(window.location.search).get("next") || "/";
      const target = new URL(next, window.location.origin);
      window.location.assign(
        target.origin === window.location.origin && target.pathname !== "/login"
          ? target.pathname + target.search
          : "/",
      );
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <form className="form-stack" onSubmit={submit}>
      <label>
        Username
        <input
          name="username"
          autoComplete="username"
          required
          maxLength={200}
          autoFocus
        />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={1000}
        />
      </label>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <Button disabled={busy}>
        {busy && <Loader2 size={16} className="animate-spin" />}Sign in
      </Button>
    </form>
  );
}
