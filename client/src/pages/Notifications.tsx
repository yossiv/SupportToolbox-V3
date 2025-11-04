import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Bell, Mail, Loader2, Save, TestTube } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface NotificationSettings {
  emailEnabled: boolean;
  emailRecipients: string[];
  notifyOnUserCreation: boolean;
  notifyOnUserDeletion: boolean;
  notifyOnRoleChange: boolean;
  notifyOnSamlLogin: boolean;
  notifyOnFailedLogin: boolean;
}

export default function Notifications() {
  const { toast } = useToast();
  const [emailInput, setEmailInput] = useState("");

  const { data: settings, isLoading } = useQuery<NotificationSettings>({
    queryKey: ["/api/admin/notification-settings"],
  });

  const [localSettings, setLocalSettings] = useState<NotificationSettings>({
    emailEnabled: settings?.emailEnabled || false,
    emailRecipients: settings?.emailRecipients || [],
    notifyOnUserCreation: settings?.notifyOnUserCreation || false,
    notifyOnUserDeletion: settings?.notifyOnUserDeletion || false,
    notifyOnRoleChange: settings?.notifyOnRoleChange || false,
    notifyOnSamlLogin: settings?.notifyOnSamlLogin || false,
    notifyOnFailedLogin: settings?.notifyOnFailedLogin || false,
  });

  const saveMutation = useMutation({
    mutationFn: async (data: NotificationSettings) => {
      const res = await apiRequest("PUT", "/api/admin/notification-settings", data);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/notification-settings"] });
      toast({
        title: "Settings saved",
        description: "Notification settings have been updated successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to save notification settings",
        variant: "destructive",
      });
    },
  });

  const testMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/admin/notification-settings/test");
      return await res.json();
    },
    onSuccess: () => {
      toast({
        title: "Test email sent",
        description: "Check your inbox for the test notification.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Test failed",
        description: error.message || "Failed to send test email",
        variant: "destructive",
      });
    },
  });

  const handleAddEmail = () => {
    if (emailInput && emailInput.includes("@")) {
      setLocalSettings({
        ...localSettings,
        emailRecipients: [...localSettings.emailRecipients, emailInput],
      });
      setEmailInput("");
    }
  };

  const handleRemoveEmail = (email: string) => {
    setLocalSettings({
      ...localSettings,
      emailRecipients: localSettings.emailRecipients.filter((e) => e !== email),
    });
  };

  const handleSave = () => {
    saveMutation.mutate(localSettings);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin" data-testid="loading-spinner" />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="notifications-page">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2" data-testid="card-title">
            <Bell className="h-5 w-5" />
            Notification Settings
          </CardTitle>
          <CardDescription data-testid="card-description">
            Configure email notifications for system events
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Email Configuration */}
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="space-y-0.5">
                <Label className="text-base" data-testid="label-email-enabled">Email Notifications</Label>
                <p className="text-sm text-muted-foreground" data-testid="description-email-enabled">
                  Enable or disable email notifications
                </p>
              </div>
              <Switch
                checked={localSettings.emailEnabled}
                onCheckedChange={(checked) =>
                  setLocalSettings({ ...localSettings, emailEnabled: checked })
                }
                data-testid="switch-email-enabled"
              />
            </div>

            {localSettings.emailEnabled && (
              <div className="space-y-4 p-4 border rounded-lg bg-slate-50">
                <div className="space-y-2">
                  <Label data-testid="label-email-recipients">Email Recipients</Label>
                  <div className="flex gap-2">
                    <Input
                      type="email"
                      placeholder="admin@example.com"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      onKeyPress={(e) => e.key === "Enter" && handleAddEmail()}
                      data-testid="input-email-recipient"
                    />
                    <Button onClick={handleAddEmail} data-testid="button-add-email">
                      Add
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {localSettings.emailRecipients.map((email) => (
                      <div
                        key={email}
                        className="flex items-center gap-2 bg-white border px-3 py-1 rounded-full text-sm"
                        data-testid={`email-badge-${email}`}
                      >
                        <Mail className="h-3 w-3" />
                        {email}
                        <button
                          onClick={() => handleRemoveEmail(email)}
                          className="text-slate-500 hover:text-slate-700"
                          data-testid={`button-remove-${email}`}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Event Notifications */}
          <div className="space-y-4">
            <h3 className="font-semibold" data-testid="section-events">Event Notifications</h3>
            
            <div className="space-y-3">
              {[
                { key: "notifyOnUserCreation", label: "User Creation", description: "Notify when a new user is created" },
                { key: "notifyOnUserDeletion", label: "User Deletion", description: "Notify when a user is deleted" },
                { key: "notifyOnRoleChange", label: "Role Changes", description: "Notify when a user's role is changed" },
                { key: "notifyOnSamlLogin", label: "SAML Logins", description: "Notify when users login via SAML" },
                { key: "notifyOnFailedLogin", label: "Failed Login Attempts", description: "Notify on failed login attempts" },
              ].map(({ key, label, description }) => (
                <div key={key} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="space-y-0.5">
                    <Label data-testid={`label-${key}`}>{label}</Label>
                    <p className="text-sm text-muted-foreground" data-testid={`description-${key}`}>
                      {description}
                    </p>
                  </div>
                  <Switch
                    checked={localSettings[key as keyof NotificationSettings] as boolean}
                    onCheckedChange={(checked) =>
                      setLocalSettings({ ...localSettings, [key]: checked })
                    }
                    disabled={!localSettings.emailEnabled}
                    data-testid={`switch-${key}`}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <Button
              onClick={handleSave}
              disabled={saveMutation.isPending}
              data-testid="button-save"
            >
              {saveMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Save Settings
                </>
              )}
            </Button>
            
            {localSettings.emailEnabled && localSettings.emailRecipients.length > 0 && (
              <Button
                variant="outline"
                onClick={() => testMutation.mutate()}
                disabled={testMutation.isPending}
                data-testid="button-test"
              >
                {testMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <TestTube className="mr-2 h-4 w-4" />
                    Send Test Email
                  </>
                )}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
