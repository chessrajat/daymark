"use client";
import { useState, type FormEvent } from "react";
import styles from "./login.module.css";
import { ArrowRight, Eye, EyeOff, Loader2, LockKeyhole, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
export function LoginForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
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
      if (!r.ok) {
        setError(data.error || "Sign-in failed. Please try again.");
        setBusy(false);
        return;
      }
      if (data.role === "member") {
        window.location.assign("/my-tasks");
        return;
      }
      const next =
        new URLSearchParams(window.location.search).get("next") || "/";
      const target = new URL(next, window.location.origin);
      window.location.assign(
        target.origin === window.location.origin && target.pathname !== "/login"
          ? target.origin + target.pathname + target.search
          : "/",
      );
    } catch {
      setError("Unable to sign in. Check your connection and try again.");
      setBusy(false);
    }
  }
  return (
    <form className={styles.form} onSubmit={submit}>
      <div>
        <label htmlFor="username">Username</label>
        <div className={styles.field}>
          <UserRound size={20} aria-hidden="true" />
          <input
            id="username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            maxLength={200}
          />
        </div>
      </div>
      <div>
        <label htmlFor="password">Password</label>
        <div className={styles.field}>
          <LockKeyhole size={20} aria-hidden="true" />
          <input
            id="password"
            name="password"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            autoCapitalize="none"
            spellCheck={false}
            required
            maxLength={1000}
          />
          <button
            type="button"
            aria-label={visible ? "Hide password" : "Show password"}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>
      </div>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <Button className={styles.submit} type="submit" disabled={busy}>
        {busy ? (
          <><Loader2 size={20} className="motion-safe:animate-spin" />Signing in…</>
        ) : (
          <>Sign in <ArrowRight size={20} aria-hidden="true" /></>
        )}
      </Button>
    </form>
  );
}
