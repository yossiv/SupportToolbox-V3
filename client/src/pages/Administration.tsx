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

  const getTitleAndDescription = () => {
    switch (activeTab) {
      case 'users':
        return { title: 'User Management', description: 'Create, edit, and manage user accounts' };
      case 'roles':
        return { title: 'Role Management', description: 'Configure roles, permissions, and Okta group mappings' };
      case 'saml':
        return { title: 'SAML Settings', description: 'Configure SAML SSO authentication with Okta' };
      case 'audit':
        return { title: 'Audit Logs', description: 'View system activity and user actions' };
      case 'notifications':
        return { title: 'Notification Settings', description: 'Configure email notifications and alerts' };
      case 'webhooks':
        return { title: 'Webhook Management', description: 'Configure and manage webhook integrations' };
      default:
        return { title: 'Administration', description: 'Manage system settings, users, security, and integrations' };
    }
  };

  const { title, description } = getTitleAndDescription();

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="container max-w-7xl mx-auto py-8 px-4 lg:px-8" data-testid="administration-page">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900" data-testid="page-title">{title}</h1>
          <p className="text-slate-600 mt-2" data-testid="page-description">
            {description}
          </p>
        </div>

      <div>
        {activeTab === 'users' && <ManageUsers />}
        {activeTab === 'roles' && <RoleManagement />}
        {activeTab === 'saml' && <AdminSamlSettings />}
        {activeTab === 'audit' && <AuditLog />}
        {activeTab === 'notifications' && <Notifications />}
        {activeTab === 'webhooks' && <WebhookSettings />}
      </div>
    </div>
    </div>
  );
}
