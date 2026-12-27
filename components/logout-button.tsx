"use client";
import { LogOut } from "lucide-react";
import { useState } from "react";
import { Button } from "./ui/button";
export function LogoutButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div>
      <Button
        variant="outline"
        className="sign-out"
        size="sm"
        disabled={busy}
        onClick={async () => {
          setError("");
          setBusy(true);
          try {
            const r = await fetch("/api/auth/logout", { method: "POST" });
            if (!r.ok) throw Error("Could not sign out. Please retry.");
            window.location.assign("/login");
          } catch (e) {
            setError((e as Error).message);
            setBusy(false);
          }
        }}
      >
        <LogOut size={16} aria-hidden="true" /> {busy ? "Signing out…" : "Sign out"}
      </Button>
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
