import { Leaf } from "lucide-react";
import { APP_VERSION } from "@/version";
import { LoginForm } from "./login-form";

export default function Login() {
  return (
    <main className="login-screen flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
        <div className="brand mb-8">
          <span className="brand-mark">
            <Leaf size={23} />
          </span>
          daymark.
        </div>
        <h1 className="mb-6 text-2xl font-semibold">Sign in</h1>
        <LoginForm />
        <p
          className="mt-6 text-center text-xs text-stone-400"
          aria-label="App version"
        >
          Version {APP_VERSION}
        </p>
      </div>
    </main>
  );
}
