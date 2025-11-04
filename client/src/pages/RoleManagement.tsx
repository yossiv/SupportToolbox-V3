import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Shield, Check, X } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function RoleManagement() {
  const roles = [
    {
      name: "Admin",
      key: "admin",
      description: "Full system access with all permissions",
      color: "bg-red-500",
      permissions: {
        viewGames: true,
        addContent: true,
        manageUsers: true,
        viewAudit: true,
        manageSAML: true,
        manageRoles: true,
        manageWebhooks: true,
        manageNotifications: true,
      }
    },
    {
      name: "Contributor",
      key: "contributor",
      description: "Can add and manage content",
      color: "bg-blue-500",
      permissions: {
        viewGames: true,
        addContent: true,
        manageUsers: false,
        viewAudit: false,
        manageSAML: false,
        manageRoles: false,
        manageWebhooks: false,
        manageNotifications: false,
      }
    },
    {
      name: "Auditor",
      key: "auditor",
      description: "Read-only access with audit log viewing",
      color: "bg-yellow-500",
      permissions: {
        viewGames: true,
        addContent: false,
        manageUsers: false,
        viewAudit: true,
        manageSAML: false,
        manageRoles: false,
        manageWebhooks: false,
        manageNotifications: false,
      }
    },
    {
      name: "Viewer",
      key: "viewer",
      description: "Basic read-only access",
      color: "bg-green-500",
      permissions: {
        viewGames: true,
        addContent: false,
        manageUsers: false,
        viewAudit: false,
        manageSAML: false,
        manageRoles: false,
        manageWebhooks: false,
        manageNotifications: false,
      }
    },
  ];

  const permissionLabels: Record<string, string> = {
    viewGames: "View Games",
    addContent: "Add/Edit Content",
    manageUsers: "Manage Users",
    viewAudit: "View Audit Logs",
    manageSAML: "Configure SAML",
    manageRoles: "Manage Roles",
    manageWebhooks: "Manage Webhooks",
    manageNotifications: "Manage Notifications",
  };

  return (
    <div className="space-y-6" data-testid="role-management-page">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2" data-testid="card-title">
            <Shield className="h-5 w-5" />
            Role Management
          </CardTitle>
          <CardDescription data-testid="card-description">
            Overview of system roles and their permissions
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {/* Role Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {roles.map((role) => (
                <Card key={role.key} data-testid={`role-card-${role.key}`}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg" data-testid={`role-name-${role.key}`}>
                        {role.name}
                      </CardTitle>
                      <Badge className={`${role.color} text-white`} data-testid={`role-badge-${role.key}`}>
                        {role.key}
                      </Badge>
                    </div>
                    <CardDescription data-testid={`role-description-${role.key}`}>
                      {role.description}
                    </CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>

            {/* Permissions Matrix */}
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[250px]" data-testid="header-permission">Permission</TableHead>
                    {roles.map((role) => (
                      <TableHead key={role.key} className="text-center" data-testid={`header-${role.key}`}>
                        {role.name}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Object.entries(permissionLabels).map(([key, label]) => (
                    <TableRow key={key} data-testid={`permission-row-${key}`}>
                      <TableCell className="font-medium" data-testid={`permission-label-${key}`}>
                        {label}
                      </TableCell>
                      {roles.map((role) => (
                        <TableCell key={`${role.key}-${key}`} className="text-center" data-testid={`permission-${role.key}-${key}`}>
                          {role.permissions[key as keyof typeof role.permissions] ? (
                            <Check className="h-5 w-5 text-green-600 mx-auto" data-testid={`check-${role.key}-${key}`} />
                          ) : (
                            <X className="h-5 w-5 text-slate-300 mx-auto" data-testid={`x-${role.key}-${key}`} />
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Info Box */}
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="pt-6">
                <div className="flex gap-3">
                  <Shield className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div className="space-y-2 text-sm">
                    <p className="font-medium text-blue-900" data-testid="info-title">
                      Role Assignment
                    </p>
                    <p className="text-blue-800" data-testid="info-description">
                      Roles are assigned to users in the <strong>Users</strong> tab or automatically via SAML groups. 
                      Users with SAML authentication receive roles based on their Okta group membership:
                    </p>
                    <ul className="list-disc list-inside text-blue-800 space-y-1 ml-2" data-testid="saml-groups-list">
                      <li><code className="bg-blue-100 px-1 rounded">Support-Admin</code> → Admin role</li>
                      <li><code className="bg-blue-100 px-1 rounded">Support-Contributor</code> → Contributor role</li>
                      <li><code className="bg-blue-100 px-1 rounded">Support-Auditor</code> → Auditor role</li>
                      <li>All others → Viewer role</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
