import { useState } from "react";
import { useAuth } from "./AuthProvider";
import { canManageUsers, canAddContent, canViewAuditLog } from "@/lib/auth";
import { Link, useLocation } from "wouter";
import {
  Gamepad2,
  Plus,
  UserPlus,
  Users,
  FileText,
  Settings,
  Shield,
  Bell,
  Webhook,
  Database,
  LogOut,
  ChevronDown,
  ChevronRight,
  BarChart3,
  Menu,
  Clock,
  X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Sidebar() {
  const { user, isAuthenticated, logout } = useAuth();
  const [location] = useLocation();
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    administration: true,
    gameManagement: true,
    auditReport: true,
  });
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const handleLogout = async () => {
    try {
      if (user && typeof user.id === 'string' && (user.id as string).includes('@')) {
        await fetch("/api/saml-logout", { method: "POST", credentials: "include" });
        window.location.href = "/login";
      } else {
        await logout();
      }
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const NavItem = ({ 
    href, 
    icon: Icon, 
    label, 
    testId 
  }: { 
    href: string; 
    icon: any; 
    label: string; 
    testId: string;
  }) => {
    // Check if current location matches the href (handles query params)
    const [path, query] = href.split('?');
    const isActive = location.startsWith(path) && (!query || location.includes(query));
    
    return (
      <Link href={href}>
        <div
          className={cn(
            "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer",
            isActive
              ? "bg-primary text-primary-foreground"
              : "text-slate-300 hover:bg-slate-800 hover:text-white"
          )}
          data-testid={testId}
          onClick={() => setIsMobileOpen(false)}
        >
          <Icon className="h-4 w-4" />
          <span>{label}</span>
        </div>
      </Link>
    );
  };

  const SectionHeader = ({ 
    label, 
    section, 
    icon: Icon 
  }: { 
    label: string; 
    section: string; 
    icon: any;
  }) => {
    const isExpanded = expandedSections[section];
    return (
      <button
        onClick={() => toggleSection(section)}
        className="flex items-center justify-between w-full px-3 py-2 text-xs font-semibold text-slate-400 uppercase tracking-wider hover:text-slate-200 transition-colors"
        data-testid={`section-${section}`}
      >
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4" />
          <span>{label}</span>
        </div>
        {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
      </button>
    );
  };

  if (!isAuthenticated) {
    return null;
  }

  const sidebarContent = (
    <>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-700">
        <div className="flex items-center gap-2">
          <Gamepad2 className="h-6 w-6 text-primary" />
          <span className="text-lg font-bold text-white">Support Toolbox</span>
        </div>
        <button
          onClick={() => setIsMobileOpen(false)}
          className="lg:hidden text-slate-400 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Game Management Section */}
        <div>
          <SectionHeader label="Game Management" section="gameManagement" icon={Gamepad2} />
          {expandedSections.gameManagement && (
            <div className="mt-2 space-y-1">
              <NavItem href="/games" icon={Gamepad2} label="Games" testId="nav-games" />
              {canAddContent(user) && (
                <>
                  <NavItem href="/add-game" icon={Plus} label="Add Game" testId="nav-add-game" />
                  <NavItem href="/add-player" icon={UserPlus} label="Add Player" testId="nav-add-player" />
                  <NavItem href="/data-management" icon={Database} label="Data Management" testId="nav-data-management" />
                </>
              )}
            </div>
          )}
        </div>

        {/* Administration Section */}
        {canManageUsers(user) && (
          <div>
            <SectionHeader label="Administration" section="administration" icon={Settings} />
            {expandedSections.administration && (
              <div className="mt-2 space-y-1">
                <NavItem href="/administration?tab=users" icon={Users} label="Users" testId="nav-users" />
                <NavItem href="/administration?tab=roles" icon={Shield} label="Roles" testId="nav-roles" />
                <NavItem href="/administration?tab=saml" icon={Settings} label="SAML" testId="nav-saml" />
                <NavItem href="/administration?tab=audit" icon={FileText} label="Audit" testId="nav-audit" />
                <NavItem href="/administration?tab=notifications" icon={Bell} label="Notifications" testId="nav-notifications" />
                <NavItem href="/administration?tab=webhooks" icon={Webhook} label="Webhooks" testId="nav-webhooks" />
                <NavItem href="/session-settings" icon={Clock} label="Session Settings" testId="nav-session-settings" />
              </div>
            )}
          </div>
        )}

        {/* Audit & Reports Section */}
        {canViewAuditLog(user) && (
          <div>
            <SectionHeader label="Audit & Reports" section="auditReport" icon={BarChart3} />
            {expandedSections.auditReport && (
              <div className="mt-2 space-y-1">
                <NavItem href="/audit-logs" icon={FileText} label="Audit Logs" testId="nav-audit-logs" />
              </div>
            )}
          </div>
        )}
      </div>

      {/* User Info & Logout */}
      <div className="p-4 border-t border-slate-700">
        <div className="flex items-center justify-between mb-3">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-white truncate" data-testid="sidebar-user-name">
              {user?.name}
            </p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs px-2 py-0.5 bg-primary/20 text-primary rounded" data-testid="sidebar-user-role">
                {user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : ''}
              </span>
              <span className="text-xs text-slate-400" data-testid="sidebar-user-org">
                {user?.organization || ''}
              </span>
            </div>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleLogout}
          className="w-full justify-start text-slate-300 border border-slate-600 hover:bg-slate-800 hover:text-white hover:border-slate-500"
          data-testid="button-logout"
        >
          <LogOut className="mr-2 h-4 w-4" />
          Logout
        </Button>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile Menu Button */}
      <button
        onClick={() => setIsMobileOpen(true)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-slate-900 text-white rounded-lg shadow-lg"
        data-testid="mobile-menu-button"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed top-0 left-0 h-screen bg-slate-900 border-r border-slate-700 flex flex-col transition-transform z-50",
          "w-64",
          isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
        data-testid="sidebar"
      >
        {sidebarContent}
      </aside>
    </>
  );
}
