import { WorkspaceProvider } from "@/contexts/workspace-context";
import { ProjectProvider } from "@/contexts/project-context";
import { SidebarProvider } from "@/contexts/sidebar-context";
import { NotificationProvider } from "@/contexts/notification-context";
import { WebSocketProvider } from "@/contexts/websocket-context";
import { Sidebar } from "@/components/sidebar/sidebar";
import { MobileSidebar } from "@/components/sidebar/mobile-sidebar";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { MobileNav } from "@/components/mobile-nav";
import { CommandBar } from "@/components/command-bar";
import { KeyboardShortcutsProvider } from "@/components/keyboard-shortcuts-provider";
import { TerminalToggle } from "@/components/terminal/terminal-toggle";
import { ProjectGate } from "@/components/project-gate";
import { UserMenu } from "@/components/user-menu";
import { getSession } from "@/lib/auth-server";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session) {
    // Clear stale session cookie to prevent redirect loops
    const cookieStore = await cookies();
    cookieStore.delete("better-auth.session_token");
    redirect("/login");
  }

  const { user } = session;

  return (
    <WorkspaceProvider>
      <ProjectProvider>
        <WebSocketProvider>
          <NotificationProvider>
            <SidebarProvider>
              <div className="flex h-screen overflow-hidden">
                <Sidebar />
                <div className="flex flex-1 flex-col overflow-hidden">
                  {/* Mobile header */}
                  <div className="flex h-12 items-center border-b border-border/50 px-4 md:hidden">
                    <MobileSidebar />
                    <div className="ml-3 flex items-center gap-2">
                      <div className="flex h-6 w-6 items-center justify-center rounded bg-primary/10">
                        <span className="text-xs font-bold text-primary">
                          F
                        </span>
                      </div>
                      <span className="text-sm font-semibold tracking-tight">
                        Fennec
                      </span>
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                      <NotificationBell />
                      <UserMenu
                        user={{
                          name: user.name,
                          email: user.email,
                          image: user.image,
                        }}
                      />
                    </div>
                  </div>
                  {/* Desktop header */}
                  <div className="hidden md:flex h-10 items-center justify-end border-b border-border/50 px-4 gap-2">
                    <NotificationBell />
                    <UserMenu
                      user={{
                        name: user.name,
                        email: user.email,
                        image: user.image,
                      }}
                    />
                  </div>
                  <main className="flex flex-1 flex-col overflow-hidden pb-16 md:pb-0">
                    <ProjectGate>{children}</ProjectGate>
                  </main>
                  <TerminalToggle />
                  <MobileNav />
                </div>
                <CommandBar />
                <KeyboardShortcutsProvider />
              </div>
            </SidebarProvider>
          </NotificationProvider>
        </WebSocketProvider>
      </ProjectProvider>
    </WorkspaceProvider>
  );
}
