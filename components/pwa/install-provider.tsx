"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type InstallPrompt = Event & {
  prompt: () => Promise<{ outcome: "accepted" | "dismissed" }>;
};

const InstallContext = createContext<{ installed: boolean; install: (() => Promise<void>) | null }>({
  installed: false,
  install: null,
});

export function InstallProvider({ children }: { children: ReactNode }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)");
    const updateMode = () => setInstalled(standalone.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
    const updateConnection = () => setOffline(!navigator.onLine);
    const offer = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const installedApp = () => {
      setPrompt(null);
      setInstalled(true);
    };
    updateMode();
    updateConnection();
    standalone.addEventListener("change", updateMode);
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", installedApp);
    if (process.env.NODE_ENV === "production" && window.isSecureContext && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch((error) => {
        console.warn("Daymark offline support could not start", error);
      });
    }
    return () => {
      standalone.removeEventListener("change", updateMode);
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", installedApp);
    };
  }, []);

  return (
    <InstallContext.Provider value={{
      installed,
      install: prompt ? async () => {
        try {
          const result = await prompt.prompt();
          if (result?.outcome === "accepted") setInstalled(true);
        } finally {
          setPrompt(null);
        }
      } : null,
    }}>
      {offline && <div className="app-offline-notice" role="status">Offline. Reconnect to save or load changes.</div>}
      {children}
    </InstallContext.Provider>
  );
}

export function useInstall() {
  return useContext(InstallContext);
}
