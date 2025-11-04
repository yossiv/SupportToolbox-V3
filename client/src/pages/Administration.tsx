import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Settings, Users, FileText, Shield, Bell, Webhook } from "lucide-react";
import AdminSamlSettings from "@/pages/AdminSamlSettings";
import ManageUsers from "@/pages/ManageUsers";
import AuditLog from "@/pages/AuditLog";
import RoleManagement from "@/pages/RoleManagement";
import Notifications from "@/pages/Notifications";
import WebhookSettings from "@/pages/WebhookSettings";

export default function Administration() {
  const [location] = useLocation();
  const params = new URLSearchParams(location.split('?')[1] || '');
  const tabFromUrl = params.get('tab') || 'users';
  const [activeTab, setActiveTab] = useState(tabFromUrl);

  useEffect(() => {
    setActiveTab(tabFromUrl);
  }, [tabFromUrl]);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="container max-w-7xl mx-auto py-8 px-4 lg:px-8" data-testid="administration-page">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900" data-testid="page-title">Administration</h1>
          <p className="text-slate-600 mt-2" data-testid="page-description">
            Manage system settings, users, security, and integrations
          </p>
        </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-6 lg:w-auto lg:inline-grid" data-testid="admin-tabs">
          <TabsTrigger value="users" className="flex items-center gap-2" data-testid="tab-users">
            <Users className="h-4 w-4" />
            <span className="hidden sm:inline">Users</span>
          </TabsTrigger>
          <TabsTrigger value="roles" className="flex items-center gap-2" data-testid="tab-roles">
            <Shield className="h-4 w-4" />
            <span className="hidden sm:inline">Roles</span>
          </TabsTrigger>
          <TabsTrigger value="saml" className="flex items-center gap-2" data-testid="tab-saml">
            <Settings className="h-4 w-4" />
            <span className="hidden sm:inline">SAML</span>
          </TabsTrigger>
          <TabsTrigger value="audit" className="flex items-center gap-2" data-testid="tab-audit">
            <FileText className="h-4 w-4" />
            <span className="hidden sm:inline">Audit</span>
          </TabsTrigger>
          <TabsTrigger value="notifications" className="flex items-center gap-2" data-testid="tab-notifications">
            <Bell className="h-4 w-4" />
            <span className="hidden sm:inline">Notifications</span>
          </TabsTrigger>
          <TabsTrigger value="webhooks" className="flex items-center gap-2" data-testid="tab-webhooks">
            <Webhook className="h-4 w-4" />
            <span className="hidden sm:inline">Webhooks</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="space-y-4">
          <ManageUsers />
        </TabsContent>

        <TabsContent value="roles" className="space-y-4">
          <RoleManagement />
        </TabsContent>

        <TabsContent value="saml" className="space-y-4">
          <AdminSamlSettings />
        </TabsContent>

        <TabsContent value="audit" className="space-y-4">
          <AuditLog />
        </TabsContent>

        <TabsContent value="notifications" className="space-y-4">
          <Notifications />
        </TabsContent>

        <TabsContent value="webhooks" className="space-y-4">
          <WebhookSettings />
        </TabsContent>
      </Tabs>
    </div>
    </div>
  );
}
