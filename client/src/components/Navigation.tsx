import { useAuth } from "./AuthProvider";
import { canManageUsers, canAddContent, canViewAuditLog } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Link, useLocation } from "wouter";
import { 
  Gamepad2, 
  Plus, 
  UserPlus, 
  Users, 
  FileText, 
  Key, 
  LogOut,
  LogIn 
} from "lucide-react";

export function Navigation() {
  const { user, isAuthenticated, logout } = useAuth();
  const [location] = useLocation();

  const handleLogout = async () => {
    try {
      // Check if user is authenticated via SAML by looking at user.id format
      if (user && typeof user.id === 'string' && user.id.includes('@')) {
        // SAML logout
        await fetch("/api/saml-logout", { 
          method: "POST", 
          credentials: "include" 
        });
        window.location.href = "/login";
      } else {
        // Legacy logout
        await logout();
      }
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <nav className="bg-white shadow-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-12">
          <div className="flex items-center space-x-6">
            <div className="flex items-center">
              <Gamepad2 className="text-primary text-lg mr-2" />
              <span className="text-lg font-bold text-slate-900">Support Toolbox</span>
            </div>
            
            {isAuthenticated && (
              <div className="hidden md:flex space-x-3">
                <Link href="/games">
                  <a className={`text-slate-700 hover:text-primary px-2 py-1 text-sm font-medium transition-colors whitespace-nowrap ${
                    location === "/games" ? "text-primary" : ""
                  }`}>
                    Games
                  </a>
                </Link>
                
                {canAddContent(user) && (
                  <>
                    <Link href="/add-game">
                      <a className={`text-slate-700 hover:text-primary px-2 py-1 text-sm font-medium transition-colors whitespace-nowrap ${
                        location === "/add-game" ? "text-primary" : ""
                      }`}>
                        Add Game
                      </a>
                    </Link>
                    <Link href="/add-player">
                      <a className={`text-slate-700 hover:text-primary px-2 py-1 text-sm font-medium transition-colors whitespace-nowrap ${
                        location === "/add-player" ? "text-primary" : ""
                      }`}>
                        Add Player
                      </a>
                    </Link>
                  </>
                )}
                
                {canManageUsers(user) && (
                  <>
                    <Link href="/manage-users">
                      <a className={`text-slate-700 hover:text-primary px-2 py-1 text-sm font-medium transition-colors whitespace-nowrap ${
                        location === "/manage-users" ? "text-primary" : ""
                      }`}>
                        Manage Users
                      </a>
                    </Link>
                    <Link href="/data-management">
                      <a className={`text-slate-700 hover:text-primary px-2 py-1 text-sm font-medium transition-colors whitespace-nowrap ${
                        location === "/data-management" ? "text-primary" : ""
                      }`}>
                        Data Management
                      </a>
                    </Link>
                    <Link href="/admin/saml-settings">
                      <a className={`text-slate-700 hover:text-primary px-2 py-1 text-sm font-medium transition-colors whitespace-nowrap ${
                        location === "/admin/saml-settings" ? "text-primary" : ""
                      }`}>
                        SAML Settings
                      </a>
                    </Link>
                  </>
                )}
                
                {canViewAuditLog(user) && (
                  <Link href="/audit-log">
                    <a className={`text-slate-700 hover:text-primary px-2 py-1 text-sm font-medium transition-colors whitespace-nowrap ${
                      location === "/audit-log" ? "text-primary" : ""
                    }`}>
                      Audit Log
                    </a>
                  </Link>
                )}
              </div>
            )}
          </div>
          
          <div className="flex items-center space-x-3">
            {isAuthenticated && user ? (
              <>
                <div className="flex items-center space-x-2 text-xs">
                  <span className="text-slate-600">{user.name}</span>
                  <span className="px-1.5 py-0.5 bg-accent text-white rounded text-xs">
                    {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
                  </span>
                  <span className="text-slate-500">{user.organization}</span>
                </div>
                
                <div className="flex items-center space-x-1">
                  <Link href="/change-password">
                    <Button variant="ghost" size="sm" className="h-8 px-2 text-xs">
                      <Key className="w-3 h-3 mr-1" />
                      Change Password
                    </Button>
                  </Link>
                  <Button onClick={handleLogout} className="bg-primary text-white hover:bg-primary/90 h-8 px-3 text-xs">
                    <LogOut className="w-3 h-3 mr-1" />
                    Logout
                  </Button>
                </div>
              </>
            ) : (
              <Link href="/login">
                <Button className="bg-primary text-white hover:bg-primary/90 h-8 px-3 text-xs">
                  <LogIn className="w-3 h-3 mr-1" />
                  Login
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
