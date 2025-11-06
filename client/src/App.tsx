import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/components/AuthProvider";
import { Sidebar } from "@/components/Sidebar";
import { canViewGames, canAddContent, canManageUsers, canViewAuditLog } from "@/lib/auth";

// Pages
import Login from "@/pages/Login";
import Games from "@/pages/Games";
import AddGame from "@/pages/AddGame";
import AddPlayer from "@/pages/AddPlayer";
import Administration from "@/pages/Administration";
import AuditLogs from "@/pages/AuditLogs";
import DataManagement from "@/pages/DataManagement";
import SessionSettings from "@/pages/SessionSettings";
import NotFound from "@/pages/not-found";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";

function ProtectedRoute({ 
  children, 
  requiredRoles 
}: { 
  children: React.ReactNode; 
  requiredRoles?: string[];
}) {
  const { isAuthenticated, user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Redirect to="/login" />;
  }

  if (requiredRoles && user && !requiredRoles.includes(user.role)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-900 mb-2">Access Denied</h1>
          <p className="text-slate-600">You don't have permission to access this page.</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {isAuthenticated && <Sidebar />}
      <div className={isAuthenticated ? "lg:ml-64" : ""}>
        <Switch>
          {/* Public routes */}
          <Route path="/login">
            {isAuthenticated ? <Redirect to="/games" /> : <Login />}
          </Route>
          
          {/* Protected routes */}
          <Route path="/games">
            <ProtectedRoute requiredRoles={["super_admin", "viewer", "contributor", "admin", "auditor"]}>
              <Games />
            </ProtectedRoute>
          </Route>
          
          <Route path="/add-game">
            <ProtectedRoute requiredRoles={["super_admin", "contributor", "admin"]}>
              <AddGame />
            </ProtectedRoute>
          </Route>
          
          <Route path="/add-player">
            <ProtectedRoute requiredRoles={["super_admin", "contributor", "admin"]}>
              <AddPlayer />
            </ProtectedRoute>
          </Route>
          
          <Route path="/administration">
            <ProtectedRoute requiredRoles={["super_admin", "admin"]}>
              <Administration />
            </ProtectedRoute>
          </Route>
          
          <Route path="/audit-logs">
            <ProtectedRoute requiredRoles={["super_admin", "admin", "auditor"]}>
              <AuditLogs />
            </ProtectedRoute>
          </Route>
          
          <Route path="/data-management">
            <ProtectedRoute requiredRoles={["super_admin", "admin"]}>
              <DataManagement />
            </ProtectedRoute>
          </Route>

          <Route path="/session-settings">
            <ProtectedRoute requiredRoles={["super_admin", "admin"]}>
              <SessionSettings />
            </ProtectedRoute>
          </Route>

          <Route path="/change-password">
            <ProtectedRoute>
              <ChangePasswordModal />
            </ProtectedRoute>
          </Route>

          {/* Default redirect */}
          <Route path="/">
            {isAuthenticated ? <Redirect to="/games" /> : <Redirect to="/login" />}
          </Route>
          
          {/* 404 fallback */}
          <Route component={NotFound} />
        </Switch>
      </div>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <Toaster />
          <Router />
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
