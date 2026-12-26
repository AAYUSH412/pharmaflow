import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { NavigationProgress } from "@/components/layout/NavigationProgress";
import { DemoBanner } from "@/components/layout/DemoBanner";
import { AuthGuard } from "./_components/AuthGuard";

/**
 * Server Component layout for the dashboard.
 *
 * By removing "use client" from the layout, every page inside (dashboard)
 * can now be a Server Component by default. Only interactive pieces
 * (Sidebar, TopBar) remain Client Components. Auth / role redirects are
 * handled by the <AuthGuard> wrapper so they do not force the layout
 * into the client bundle.
 */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex bg-[var(--color-background)]">
      <NavigationProgress />
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <DemoBanner />
        <TopBar />
        <main className="flex-1 p-6">
          <AuthGuard>{children}</AuthGuard>
        </main>
      </div>
    </div>
  );
}
