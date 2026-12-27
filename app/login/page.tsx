import type { Viewport } from "next";
import { Leaf } from "lucide-react";
import { APP_VERSION } from "@/version";
import { LoginForm } from "./login-form";
import styles from "./login.module.css";

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#a5ceca" },
    { media: "(prefers-color-scheme: dark)", color: "#09182f" },
  ],
};

export default function Login() {
  return (
    <main className={styles.hero}>
      <div className={styles.brand}>
        <span><Leaf size={24} aria-hidden="true" /></span>
        daymark.
      </div>
      <section className={styles.panel} aria-labelledby="login-title">
        <h1 id="login-title">Welcome back</h1>
        <p>Sign in to your Daymark workspace.</p>
        <LoginForm />
      </section>
      <p className={styles.version}>Version {APP_VERSION}</p>
    </main>
  );
}
