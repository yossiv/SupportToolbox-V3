import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Webhook, Plus, Trash2, Loader2, TestTube, AlertCircle } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

interface WebhookConfig {
  id?: number;
  name: string;
  url: string;
  events: string[];
  enabled: boolean;
  secret?: string;
}

const availableEvents = [
  { value: "*", label: "All Events" },
  { value: "LOGIN", label: "User Login" },
  { value: "LOGOUT", label: "User Logout" },
  { value: "CREATE", label: "Create (Any Entity)" },
  { value: "UPDATE", label: "Update (Any Entity)" },
  { value: "DELETE", label: "Delete (Any Entity)" },
  { value: "TEST", label: "Test Actions" },
];

export default function WebhookSettings() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState<WebhookConfig | null>(null);
  const [formData, setFormData] = useState<WebhookConfig>({
    name: "",
    url: "",
    events: [],
    enabled: true,
  });

  const { data: webhooks, isLoading } = useQuery<WebhookConfig[]>({
    queryKey: ["/api/admin/webhooks"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: WebhookConfig) => {
      // Strip out timestamp fields that shouldn't be sent to API
      const { id, createdAt, updatedAt, ...cleanData } = data as any;
      const res = await apiRequest("POST", "/api/admin/webhooks", cleanData);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/webhooks"] });
      toast({
        title: "Webhook created",
        description: "Webhook has been created successfully.",
      });
      setIsDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create webhook",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: WebhookConfig) => {
      // Strip out timestamp fields that shouldn't be sent to API
      const { id, createdAt, updatedAt, ...cleanData } = data as any;
      const res = await apiRequest("PUT", `/api/admin/webhooks/${id}`, cleanData);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/webhooks"] });
      toast({
        title: "Webhook updated",
        description: "Webhook has been updated successfully.",
      });
      setIsDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update webhook",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/admin/webhooks/${id}`);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/webhooks"] });
      toast({
        title: "Webhook deleted",
        description: "Webhook has been deleted successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete webhook",
        variant: "destructive",
      });
    },
  });

  const testMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("POST", `/api/admin/webhooks/${id}/test`);
      return await res.json();
    },
    onSuccess: () => {
      toast({
        title: "Test sent",
        description: "Test webhook payload has been sent successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Test failed",
        description: error.message || "Failed to send test webhook",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFormData({
      name: "",
      url: "",
      events: [],
      enabled: true,
    });
    setEditingWebhook(null);
  };

  const handleOpenDialog = (webhook?: WebhookConfig) => {
    if (webhook) {
      setEditingWebhook(webhook);
      setFormData(webhook);
    } else {
      resetForm();
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (editingWebhook) {
      updateMutation.mutate(formData);
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleEventToggle = (event: string) => {
    const newEvents = formData.events.includes(event)
      ? formData.events.filter((e) => e !== event)
      : [...formData.events, event];
    setFormData({ ...formData, events: newEvents });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin" data-testid="loading-spinner" />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="webhooks-page">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2" data-testid="card-title">
                <Webhook className="h-5 w-5" />
                Webhook Configuration
              </CardTitle>
              <CardDescription data-testid="card-description">
                Configure webhooks to receive real-time event notifications
              </CardDescription>
            </div>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={() => handleOpenDialog()} data-testid="button-add-webhook">
                  <Plus className="mr-2 h-4 w-4" />
                  Add Webhook
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle data-testid="dialog-title">
                    {editingWebhook ? "Edit Webhook" : "Add Webhook"}
                  </DialogTitle>
                  <DialogDescription data-testid="dialog-description">
                    Configure a webhook endpoint to receive event notifications
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="name" data-testid="label-name">Name</Label>
                    <Input
                      id="name"
                      placeholder="My Webhook"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      data-testid="input-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="url" data-testid="label-url">Webhook URL</Label>
                    <Input
                      id="url"
                      type="url"
                      placeholder="https://api.example.com/webhook"
                      value={formData.url}
                      onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                      data-testid="input-url"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label data-testid="label-events">Events to Subscribe</Label>
                    <div className="grid grid-cols-2 gap-2 p-4 border rounded-lg bg-slate-50">
                      {availableEvents.map((event) => (
                        <div key={event.value} className="flex items-center space-x-2">
                          <input
                            type="checkbox"
                            id={event.value}
                            checked={formData.events.includes(event.value)}
                            onChange={() => handleEventToggle(event.value)}
                            className="rounded"
                            data-testid={`checkbox-${event.value}`}
                          />
                          <label htmlFor={event.value} className="text-sm" data-testid={`label-${event.value}`}>
                            {event.label}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="space-y-0.5">
                      <Label data-testid="label-enabled">Enabled</Label>
                      <p className="text-sm text-muted-foreground" data-testid="description-enabled">
                        Enable or disable this webhook
                      </p>
                    </div>
                    <Switch
                      checked={formData.enabled}
                      onCheckedChange={(checked) => setFormData({ ...formData, enabled: checked })}
                      data-testid="switch-enabled"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsDialogOpen(false)} data-testid="button-cancel">
                    Cancel
                  </Button>
                  <Button
                    onClick={handleSubmit}
                    disabled={createMutation.isPending || updateMutation.isPending || !formData.name || !formData.url}
                    data-testid="button-submit"
                  >
                    {createMutation.isPending || updateMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      editingWebhook ? "Update Webhook" : "Create Webhook"
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {!webhooks || webhooks.length === 0 ? (
            <div className="text-center py-12 border rounded-lg bg-slate-50">
              <Webhook className="h-12 w-12 text-slate-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-900 mb-2" data-testid="empty-title">
                No webhooks configured
              </h3>
              <p className="text-slate-600 mb-4" data-testid="empty-description">
                Get started by adding your first webhook endpoint
              </p>
              <Button onClick={() => handleOpenDialog()} data-testid="button-empty-add">
                <Plus className="mr-2 h-4 w-4" />
                Add Webhook
              </Button>
            </div>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead data-testid="header-name">Name</TableHead>
                    <TableHead data-testid="header-url">URL</TableHead>
                    <TableHead data-testid="header-events">Events</TableHead>
                    <TableHead data-testid="header-status">Status</TableHead>
                    <TableHead className="text-right" data-testid="header-actions">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {webhooks.map((webhook) => (
                    <TableRow key={webhook.id} data-testid={`webhook-row-${webhook.id}`}>
                      <TableCell className="font-medium" data-testid={`webhook-name-${webhook.id}`}>
                        {webhook.name}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground max-w-xs truncate" data-testid={`webhook-url-${webhook.id}`}>
                        {webhook.url}
                      </TableCell>
                      <TableCell data-testid={`webhook-events-${webhook.id}`}>
                        <div className="flex flex-wrap gap-1">
                          {webhook.events.slice(0, 2).map((event) => (
                            <Badge key={event} variant="secondary" className="text-xs" data-testid={`badge-${event}`}>
                              {event.split('.')[1]}
                            </Badge>
                          ))}
                          {webhook.events.length > 2 && (
                            <Badge variant="secondary" className="text-xs" data-testid="badge-more">
                              +{webhook.events.length - 2}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell data-testid={`webhook-status-${webhook.id}`}>
                        {webhook.enabled ? (
                          <Badge className="bg-green-500" data-testid={`status-enabled-${webhook.id}`}>Enabled</Badge>
                        ) : (
                          <Badge variant="secondary" data-testid={`status-disabled-${webhook.id}`}>Disabled</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => testMutation.mutate(webhook.id!)}
                            disabled={testMutation.isPending}
                            data-testid={`button-test-${webhook.id}`}
                          >
                            <TestTube className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenDialog(webhook)}
                            data-testid={`button-edit-${webhook.id}`}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteMutation.mutate(webhook.id!)}
                            disabled={deleteMutation.isPending}
                            data-testid={`button-delete-${webhook.id}`}
                          >
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Info Box */}
          <Card className="bg-blue-50 border-blue-200 mt-6">
            <CardContent className="pt-6">
              <div className="flex gap-3">
                <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="space-y-2 text-sm">
                  <p className="font-medium text-blue-900" data-testid="info-title">
                    Webhook Payload
                  </p>
                  <p className="text-blue-800" data-testid="info-description">
                    Webhooks will receive POST requests with a JSON payload containing event data. 
                    Each request includes a signature header for verification.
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
