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
      await logout();
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <nav className="bg-white shadow-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-8">
            <div className="flex items-center">
              <Gamepad2 className="text-primary text-xl mr-3" />
              <span className="text-xl font-bold text-slate-900">Support Toolbox</span>
            </div>
            
            {isAuthenticated && (
              <div className="hidden md:flex space-x-6">
                <Link href="/games">
                  <a className={`text-slate-700 hover:text-primary px-3 py-2 text-sm font-medium transition-colors ${
                    location === "/games" ? "text-primary" : ""
                  }`}>
                    Games
                  </a>
                </Link>
                
                {canAddContent(user) && (
                  <>
                    <Link href="/add-game">
                      <a className={`text-slate-700 hover:text-primary px-3 py-2 text-sm font-medium transition-colors ${
                        location === "/add-game" ? "text-primary" : ""
                      }`}>
                        Add Game
                      </a>
                    </Link>
                    <Link href="/add-player">
                      <a className={`text-slate-700 hover:text-primary px-3 py-2 text-sm font-medium transition-colors ${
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
                      <a className={`text-slate-700 hover:text-primary px-3 py-2 text-sm font-medium transition-colors ${
                        location === "/manage-users" ? "text-primary" : ""
                      }`}>
                        Manage Users
                      </a>
                    </Link>
                    <Link href="/data-management">
                      <a className={`text-slate-700 hover:text-primary px-3 py-2 text-sm font-medium transition-colors ${
                        location === "/data-management" ? "text-primary" : ""
                      }`}>
                        Data Management
                      </a>
                    </Link>
                  </>
                )}
                
                {canViewAuditLog(user) && (
                  <Link href="/audit-log">
                    <a className={`text-slate-700 hover:text-primary px-3 py-2 text-sm font-medium transition-colors ${
                      location === "/audit-log" ? "text-primary" : ""
                    }`}>
                      Audit Log
                    </a>
                  </Link>
                )}
              </div>
            )}
          </div>
          
          <div className="flex items-center space-x-4">
            {isAuthenticated && user ? (
              <>
                <div className="hidden md:flex items-center space-x-3">
                  <span className="text-sm text-slate-600">{user.name}</span>
                  <span className="text-xs px-2 py-1 bg-accent text-white rounded-full">
                    {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
                  </span>
                  <span className="text-xs text-slate-500">{user.organization}</span>
                </div>
                
                <div className="flex items-center space-x-2">
                  <Link href="/change-password">
                    <Button variant="ghost" size="sm">
                      <Key className="w-4 h-4 mr-1" />
                      Change Password
                    </Button>
                  </Link>
                  <Button onClick={handleLogout} className="bg-primary text-white hover:bg-primary/90">
                    <LogOut className="w-4 h-4 mr-2" />
                    Logout
                  </Button>
                </div>
              </>
            ) : (
              <Link href="/login">
                <Button className="bg-primary text-white hover:bg-primary/90">
                  <LogIn className="w-4 h-4 mr-2" />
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
