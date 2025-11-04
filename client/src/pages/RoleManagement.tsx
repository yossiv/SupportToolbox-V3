import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Shield, Plus, Edit, Trash2, Check, X, Loader2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface RolePermissions {
  viewGames: boolean;
  addContent: boolean;
  manageUsers: boolean;
  viewAudit: boolean;
  manageSAML: boolean;
  manageRoles: boolean;
  manageWebhooks: boolean;
  manageNotifications: boolean;
}

interface Role {
  id: number;
  key: string;
  name: string;
  description: string;
  permissions: string;
  isSystem: boolean;
}

interface RoleGroupMapping {
  id: number;
  roleKey: string;
  oktaGroup: string;
}

interface RoleFormData {
  key: string;
  name: string;
  description: string;
  permissions: RolePermissions;
}

const permissionLabels: Record<keyof RolePermissions, string> = {
  viewGames: "View Games",
  addContent: "Add/Edit Content",
  manageUsers: "Manage Users",
  viewAudit: "View Audit Logs",
  manageSAML: "Configure SAML",
  manageRoles: "Manage Roles",
  manageWebhooks: "Manage Webhooks",
  manageNotifications: "Manage Notifications",
};

const defaultPermissions: RolePermissions = {
  viewGames: false,
  addContent: false,
  manageUsers: false,
  viewAudit: false,
  manageSAML: false,
  manageRoles: false,
  manageWebhooks: false,
  manageNotifications: false,
};

export default function RoleManagement() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [formData, setFormData] = useState<RoleFormData>({
    key: "",
    name: "",
    description: "",
    permissions: defaultPermissions,
  });
  const [newOktaGroup, setNewOktaGroup] = useState("");
  const [selectedRoleForMapping, setSelectedRoleForMapping] = useState<string | null>(null);

  const { data: roles, isLoading } = useQuery<Role[]>({
    queryKey: ["/api/admin/roles"],
  });

  const { data: mappings } = useQuery<RoleGroupMapping[]>({
    queryKey: ["/api/admin/role-group-mappings"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: RoleFormData) => {
      const payload = {
        ...data,
        permissions: JSON.stringify(data.permissions),
      };
      const res = await apiRequest("POST", "/api/admin/roles", payload);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/roles"] });
      toast({ title: "Role created", description: "Role has been created successfully." });
      setIsDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to create role", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: RoleFormData }) => {
      const payload = {
        ...data,
        permissions: JSON.stringify(data.permissions),
      };
      const res = await apiRequest("PUT", `/api/admin/roles/${id}`, payload);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/roles"] });
      toast({ title: "Role updated", description: "Role has been updated successfully." });
      setIsDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to update role", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/admin/roles/${id}`);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/roles"] });
      toast({ title: "Role deleted", description: "Role has been deleted successfully." });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to delete role", variant: "destructive" });
    },
  });

  const addMappingMutation = useMutation({
    mutationFn: async (data: { roleKey: string; oktaGroup: string }) => {
      const res = await apiRequest("POST", "/api/admin/role-group-mappings", data);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/role-group-mappings"] });
      toast({ title: "Mapping added", description: "Okta group mapping has been added successfully." });
      setNewOktaGroup("");
      setSelectedRoleForMapping(null);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to add mapping", variant: "destructive" });
    },
  });

  const deleteMappingMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/admin/role-group-mappings/${id}`);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/role-group-mappings"] });
      toast({ title: "Mapping deleted", description: "Okta group mapping has been deleted successfully." });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to delete mapping", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({
      key: "",
      name: "",
      description: "",
      permissions: defaultPermissions,
    });
    setEditingRole(null);
  };

  const handleOpenDialog = (role?: Role) => {
    if (role) {
      setEditingRole(role);
      setFormData({
        key: role.key,
        name: role.name,
        description: role.description,
        permissions: JSON.parse(role.permissions),
      });
    } else {
      resetForm();
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (editingRole) {
      updateMutation.mutate({ id: editingRole.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handlePermissionToggle = (permission: keyof RolePermissions) => {
    setFormData({
      ...formData,
      permissions: {
        ...formData.permissions,
        [permission]: !formData.permissions[permission],
      },
    });
  };

  const handleAddMapping = (roleKey: string) => {
    if (!newOktaGroup.trim()) return;
    addMappingMutation.mutate({ roleKey, oktaGroup: newOktaGroup.trim() });
  };

  const getRoleMappings = (roleKey: string): RoleGroupMapping[] => {
    return mappings?.filter(m => m.roleKey === roleKey) || [];
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin" data-testid="loading-spinner" />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="role-management-page">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2" data-testid="card-title">
                <Shield className="h-5 w-5" />
                Role Management
              </CardTitle>
              <CardDescription data-testid="card-description">
                Manage roles, permissions, and Okta group mappings
              </CardDescription>
            </div>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={() => handleOpenDialog()} data-testid="button-create-role">
                  <Plus className="mr-2 h-4 w-4" />
                  Create Custom Role
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle data-testid="dialog-title">
                    {editingRole ? `Edit Role: ${editingRole.name}` : "Create New Role"}
                  </DialogTitle>
                  <DialogDescription data-testid="dialog-description">
                    {editingRole?.isSystem 
                      ? "You can edit the name and description of system roles, but not the key or permissions."
                      : "Configure role details and permissions"}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="key" data-testid="label-key">Role Key</Label>
                    <Input
                      id="key"
                      placeholder="custom_role"
                      value={formData.key}
                      onChange={(e) => setFormData({ ...formData, key: e.target.value.toLowerCase().replace(/\s+/g, '_') })}
                      disabled={!!editingRole}
                      data-testid="input-key"
                    />
                    <p className="text-sm text-muted-foreground">Unique identifier (lowercase, underscores only)</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="name" data-testid="label-name">Display Name</Label>
                    <Input
                      id="name"
                      placeholder="Custom Role"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      data-testid="input-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description" data-testid="label-description">Description</Label>
                    <Textarea
                      id="description"
                      placeholder="Role description..."
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      data-testid="input-description"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label data-testid="label-permissions">Permissions</Label>
                    <div className="grid grid-cols-2 gap-3 p-4 border rounded-lg bg-slate-50">
                      {Object.entries(permissionLabels).map(([key, label]) => (
                        <div key={key} className="flex items-center space-x-2">
                          <input
                            type="checkbox"
                            id={`perm-${key}`}
                            checked={formData.permissions[key as keyof RolePermissions]}
                            onChange={() => handlePermissionToggle(key as keyof RolePermissions)}
                            disabled={editingRole?.isSystem}
                            className="rounded"
                            data-testid={`checkbox-${key}`}
                          />
                          <label htmlFor={`perm-${key}`} className="text-sm" data-testid={`label-perm-${key}`}>
                            {label}
                          </label>
                        </div>
                      ))}
                    </div>
                    {editingRole?.isSystem && (
                      <p className="text-sm text-amber-600">System role permissions cannot be modified</p>
                    )}
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsDialogOpen(false)} data-testid="button-cancel">
                    Cancel
                  </Button>
                  <Button
                    onClick={handleSubmit}
                    disabled={createMutation.isPending || updateMutation.isPending || !formData.key || !formData.name}
                    data-testid="button-submit"
                  >
                    {createMutation.isPending || updateMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      editingRole ? "Update Role" : "Create Role"
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Roles Table */}
          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead data-testid="header-name">Role</TableHead>
                  <TableHead data-testid="header-description">Description</TableHead>
                  <TableHead data-testid="header-okta-groups">Okta Groups</TableHead>
                  <TableHead className="text-right" data-testid="header-actions">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {roles?.map((role) => {
                  const roleMappings = getRoleMappings(role.key);
                  const isAddingMapping = selectedRoleForMapping === role.key;
                  
                  return (
                    <TableRow key={role.id} data-testid={`role-row-${role.key}`}>
                      <TableCell data-testid={`role-name-${role.key}`}>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{role.name}</span>
                          {role.isSystem && (
                            <Badge variant="secondary" className="text-xs" data-testid={`badge-system-${role.key}`}>
                              System
                            </Badge>
                          )}
                        </div>
                        <div className="text-sm text-muted-foreground">{role.key}</div>
                      </TableCell>
                      <TableCell className="max-w-xs" data-testid={`role-description-${role.key}`}>
                        <p className="text-sm">{role.description}</p>
                      </TableCell>
                      <TableCell data-testid={`role-mappings-${role.key}`}>
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-1">
                            {roleMappings.map((mapping) => (
                              <Badge key={mapping.id} variant="outline" className="text-xs" data-testid={`mapping-${mapping.id}`}>
                                {mapping.oktaGroup}
                                <button
                                  onClick={() => deleteMappingMutation.mutate(mapping.id)}
                                  className="ml-1 text-muted-foreground hover:text-destructive"
                                  data-testid={`delete-mapping-${mapping.id}`}
                                >
                                  ×
                                </button>
                              </Badge>
                            ))}
                          </div>
                          {isAddingMapping ? (
                            <div className="flex gap-2">
                              <Input
                                size-sm
                                placeholder="Okta group name"
                                value={newOktaGroup}
                                onChange={(e) => setNewOktaGroup(e.target.value)}
                                onKeyPress={(e) => e.key === "Enter" && handleAddMapping(role.key)}
                                data-testid={`input-new-group-${role.key}`}
                              />
                              <Button
                                size="sm"
                                onClick={() => handleAddMapping(role.key)}
                                disabled={!newOktaGroup.trim()}
                                data-testid={`button-save-group-${role.key}`}
                              >
                                Add
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setSelectedRoleForMapping(null);
                                  setNewOktaGroup("");
                                }}
                                data-testid={`button-cancel-group-${role.key}`}
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setSelectedRoleForMapping(role.key)}
                              data-testid={`button-add-group-${role.key}`}
                            >
                              <Plus className="h-3 w-3 mr-1" />
                              Add Group
                            </Button>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenDialog(role)}
                            data-testid={`button-edit-${role.key}`}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          {!role.isSystem && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => deleteMutation.mutate(role.id)}
                              disabled={deleteMutation.isPending}
                              data-testid={`button-delete-${role.key}`}
                            >
                              <Trash2 className="h-4 w-4 text-red-600" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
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
                    Roles can be assigned to users manually in the Users tab or automatically via SAML groups. 
                    When a user logs in via Okta, their role is determined by matching their Okta group membership 
                    to the configured mappings above.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </CardContent>
      </Card>
    </div>
  );
}
