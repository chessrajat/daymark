import "./globals.css";
import "./workspace.css";
import "./mobile.css";
import "./task-drawer.css";
import "./workspace-theme.css";
import type { Metadata, Viewport } from "next";
import { InstallProvider } from "@/components/pwa/install-provider";
import { MobileNavigation } from "@/components/pwa/mobile-navigation";
import { StoreProvider } from "@/lib/store";
export const metadata: Metadata = {
  title: "Daymark",
  description: "Your projects, people, and daily focus in one place.",
  applicationName: "Daymark",
  appleWebApp: { capable: true, title: "Daymark", statusBarStyle: "default" },
  icons: { icon: "/pwa/icon-192.png", apple: "/pwa/apple-touch-icon.png" },
};
export const viewport: Viewport = { themeColor: "#f1f7f3", viewportFit: "cover" };
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <StoreProvider>
          <InstallProvider>
            <div className="app-surface">{children}</div>
            <MobileNavigation />
          </InstallProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
