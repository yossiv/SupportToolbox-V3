import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/components/AuthProvider";
import { Navigation } from "@/components/Navigation";
import { canViewGames, canAddContent, canManageUsers, canViewAuditLog } from "@/lib/auth";

// Pages
import Login from "@/pages/Login";
import SamlLogin from "@/pages/SamlLogin";
import Register from "@/pages/Register";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";
import Games from "@/pages/Games";
import AddGame from "@/pages/AddGame";
import AddPlayer from "@/pages/AddPlayer";
import ManageUsers from "@/pages/ManageUsers";
import AuditLog from "@/pages/AuditLog";
import DataManagement from "@/pages/DataManagement";
import AdminSamlSettings from "@/pages/AdminSamlSettings";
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
    <div className="min-h-screen">
      <Navigation />
      <Switch>
        {/* Public routes */}
        <Route path="/login">
          {isAuthenticated ? <Redirect to="/games" /> : <SamlLogin />}
        </Route>
        <Route path="/legacy-login">
          {isAuthenticated ? <Redirect to="/games" /> : <Login />}
        </Route>
        <Route path="/register">
          {isAuthenticated ? <Redirect to="/games" /> : <Register />}
        </Route>
        <Route path="/forgot-password">
          {isAuthenticated ? <Redirect to="/games" /> : <ForgotPassword />}
        </Route>
        <Route path="/reset-password">
          {isAuthenticated ? <Redirect to="/games" /> : <ResetPassword />}
        </Route>
        
        {/* Protected routes */}
        <Route path="/games">
          <ProtectedRoute requiredRoles={["viewer", "contributor", "admin"]}>
            <Games />
          </ProtectedRoute>
        </Route>
        
        <Route path="/add-game">
          <ProtectedRoute requiredRoles={["contributor", "admin"]}>
            <AddGame />
          </ProtectedRoute>
        </Route>
        
        <Route path="/add-player">
          <ProtectedRoute requiredRoles={["contributor", "admin"]}>
            <AddPlayer />
          </ProtectedRoute>
        </Route>
        
        <Route path="/manage-users">
          <ProtectedRoute requiredRoles={["admin"]}>
            <ManageUsers />
          </ProtectedRoute>
        </Route>
        
        <Route path="/audit-log">
          <ProtectedRoute requiredRoles={["admin", "auditor"]}>
            <AuditLog />
          </ProtectedRoute>
        </Route>
        
        <Route path="/data-management">
          <ProtectedRoute requiredRoles={["admin"]}>
            <DataManagement />
          </ProtectedRoute>
        </Route>
        
        <Route path="/admin/saml-settings">
          <ProtectedRoute requiredRoles={["admin"]}>
            <AdminSamlSettings />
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
