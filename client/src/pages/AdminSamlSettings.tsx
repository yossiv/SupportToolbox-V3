import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Loader2, CheckCircle2, XCircle, ExternalLink, AlertCircle } from "lucide-react";

// Base schema for form validation
const createSamlSettingsSchema = (isConfigured: boolean) => z.object({
  metadataUrl: z.union([z.string().url("Must be a valid URL"), z.literal("")]).optional(),
  ssoUrl: z.string().url("Must be a valid URL"),
  issuer: z.string().min(1, "Issuer is required"),
  certificate: isConfigured 
    ? z.string().optional() 
    : z.string().min(1, "Certificate is required for initial configuration"),
  enabled: z.boolean().default(true),
  autoProvision: z.boolean().default(true),
});

type SamlSettingsForm = {
  metadataUrl?: string;
  ssoUrl: string;
  issuer: string;
  certificate?: string;
  enabled: boolean;
  autoProvision: boolean;
};

interface SamlSettings {
  configured: boolean;
  enabled?: boolean;
  metadataUrl?: string;
  ssoUrl?: string;
  issuer?: string;
  autoProvision?: boolean;
  lastTestedAt?: string;
  lastTestResult?: {
    success: boolean;
    message: string;
    testedAt: string;
  };
  createdAt?: string;
  updatedAt?: string;
}

export default function AdminSamlSettings() {
  const { toast } = useToast();
  const [showCertificate, setShowCertificate] = useState(false);

  const { data: settings, isLoading: isLoadingSettings } = useQuery<SamlSettings>({
    queryKey: ["/api/admin/saml-settings"],
  });

  const form = useForm<SamlSettingsForm>({
    resolver: zodResolver(createSamlSettingsSchema(settings?.configured || false)),
    defaultValues: {
      metadataUrl: settings?.metadataUrl || "",
      ssoUrl: settings?.ssoUrl || "",
      issuer: settings?.issuer || "",
      certificate: "",
      enabled: settings?.enabled !== false,
      autoProvision: settings?.autoProvision !== false,
    },
    values: settings?.configured ? {
      metadataUrl: settings.metadataUrl || "",
      ssoUrl: settings.ssoUrl || "",
      issuer: settings.issuer || "",
      certificate: "",
      enabled: settings.enabled !== false,
      autoProvision: settings.autoProvision !== false,
    } : undefined,
  });

  const saveMutation = useMutation({
    mutationFn: async (data: SamlSettingsForm) => {
      // Only include certificate if it's been changed (non-empty)
      const payload = {
        metadataUrl: data.metadataUrl || undefined,
        ssoUrl: data.ssoUrl,
        issuer: data.issuer,
        enabled: data.enabled,
        autoProvision: data.autoProvision,
        ...(data.certificate ? { certificate: data.certificate } : {})
      };
      const res = await apiRequest("PUT", "/api/admin/saml-settings", payload);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/saml-settings"] });
      toast({
        title: "Settings saved",
        description: "SAML settings have been updated successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to save SAML settings",
        variant: "destructive",
      });
    },
  });

  const testMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/admin/saml-settings/test");
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/saml-settings"] });
      toast({
        title: "Test successful",
        description: "SAML configuration is valid.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Test failed",
        description: error.message || "SAML configuration test failed",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: SamlSettingsForm) => {
    saveMutation.mutate(data);
  };

  const handleTestLogin = () => {
    window.open("/auth/saml", "saml-test", "width=600,height=700");
  };

  if (isLoadingSettings) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" data-testid="loading-spinner" />
      </div>
    );
  }

  return (
    <div className="container max-w-4xl mx-auto py-8 space-y-6" data-testid="admin-saml-settings-page">
      <div>
        <h1 className="text-3xl font-bold" data-testid="page-title">SAML Settings</h1>
        <p className="text-muted-foreground mt-2" data-testid="page-description">
          Configure Okta SAML Single Sign-On for your organization
        </p>
      </div>

      {settings?.lastTestResult && (
        <Alert variant={settings.lastTestResult.success ? "default" : "destructive"} data-testid="test-result-alert">
          {settings.lastTestResult.success ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <XCircle className="h-4 w-4" />
          )}
          <AlertTitle data-testid="test-result-title">
            {settings.lastTestResult.success ? "Last Test: Successful" : "Last Test: Failed"}
          </AlertTitle>
          <AlertDescription data-testid="test-result-message">
            {settings.lastTestResult.message}
            <br />
            <span className="text-sm text-muted-foreground">
              Tested: {new Date(settings.lastTestResult.testedAt).toLocaleString()}
            </span>
          </AlertDescription>
        </Alert>
      )}

      <Card data-testid="saml-configuration-card">
        <CardHeader>
          <CardTitle data-testid="card-title">SAML Configuration</CardTitle>
          <CardDescription data-testid="card-description">
            Enter your Okta SAML integration details below
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="enabled"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base" data-testid="label-enabled">Enable SAML</FormLabel>
                      <FormDescription data-testid="description-enabled">
                        Enable or disable SAML authentication for your organization
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="switch-enabled"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="autoProvision"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base" data-testid="label-auto-provision">Auto-Provision Users</FormLabel>
                      <FormDescription data-testid="description-auto-provision">
                        Automatically create user accounts when they login via SAML for the first time
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="switch-auto-provision"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="metadataUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel data-testid="label-metadata-url">Metadata URL (Optional)</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="https://your-okta-domain.okta.com/app/.../sso/saml/metadata"
                        {...field}
                        data-testid="input-metadata-url"
                      />
                    </FormControl>
                    <FormDescription data-testid="description-metadata-url">
                      Your Okta SAML Metadata URL (optional, for advanced configurations)
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="ssoUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel data-testid="label-sso-url">Sign-On URL</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="https://your-okta-domain.okta.com/app/.../sso/saml"
                        {...field}
                        data-testid="input-sso-url"
                      />
                    </FormControl>
                    <FormDescription data-testid="description-sso-url">
                      Your Okta SAML Single Sign-On URL (Identity Provider Single Sign-On URL)
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="issuer"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel data-testid="label-issuer">Issuer</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="http://www.okta.com/exk..."
                        {...field}
                        data-testid="input-issuer"
                      />
                    </FormControl>
                    <FormDescription data-testid="description-issuer">
                      Your Okta Identity Provider Issuer URI
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="certificate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel data-testid="label-certificate">X.509 Certificate</FormLabel>
                    <FormControl>
                      <div className="space-y-2">
                        <Textarea
                          placeholder="-----BEGIN CERTIFICATE-----&#10;MIIDl...&#10;-----END CERTIFICATE-----"
                          className="font-mono text-sm"
                          rows={showCertificate ? 12 : 3}
                          {...field}
                          data-testid="textarea-certificate"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowCertificate(!showCertificate)}
                          data-testid="button-toggle-certificate"
                        >
                          {showCertificate ? "Hide" : "Show"} Certificate
                        </Button>
                      </div>
                    </FormControl>
                    <FormDescription data-testid="description-certificate">
                      Paste the complete X.509 certificate from Okta (including BEGIN and END markers).
                      {settings?.configured && " Leave blank to keep existing certificate."}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex gap-3">
                <Button
                  type="submit"
                  disabled={saveMutation.isPending}
                  data-testid="button-save-settings"
                >
                  {saveMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save Settings
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => testMutation.mutate()}
                  disabled={testMutation.isPending || !settings?.configured}
                  data-testid="button-test-configuration"
                >
                  {testMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Test Configuration
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card data-testid="test-login-card">
        <CardHeader>
          <CardTitle data-testid="test-login-title">Test SAML Login</CardTitle>
          <CardDescription data-testid="test-login-description">
            Open a new window to test the SAML authentication flow
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Alert data-testid="test-login-instructions">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Testing Instructions</AlertTitle>
            <AlertDescription>
              Click the button below to open a new window and test the SAML login flow.
              You'll be redirected to Okta to authenticate, then returned to the application.
            </AlertDescription>
          </Alert>
          <Button
            onClick={handleTestLogin}
            disabled={!settings?.configured || !settings?.enabled}
            className="mt-4"
            data-testid="button-test-login"
          >
            <ExternalLink className="mr-2 h-4 w-4" />
            Test SAML Login
          </Button>
        </CardContent>
      </Card>

      <Card data-testid="service-provider-info-card">
        <CardHeader>
          <CardTitle data-testid="sp-info-title">Service Provider Information</CardTitle>
          <CardDescription data-testid="sp-info-description">
            Use these values when configuring your Okta SAML application
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium" data-testid="label-sp-entity-id">SP Entity ID</label>
            <div className="mt-1 p-3 bg-muted rounded-md font-mono text-sm" data-testid="text-sp-entity-id">
              {window.location.origin}
            </div>
          </div>
          <div>
            <label className="text-sm font-medium" data-testid="label-sp-acs-url">Assertion Consumer Service (ACS) URL</label>
            <div className="mt-1 p-3 bg-muted rounded-md font-mono text-sm" data-testid="text-sp-acs-url">
              {window.location.origin}/auth/saml/callback
            </div>
          </div>
          <div>
            <label className="text-sm font-medium" data-testid="label-sp-name-id">Name ID Format</label>
            <div className="mt-1 p-3 bg-muted rounded-md font-mono text-sm" data-testid="text-sp-name-id">
              urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress
            </div>
          </div>
        </CardContent>
      </Card>

      {settings?.configured && (
        <Card data-testid="status-card">
          <CardHeader>
            <CardTitle data-testid="status-title">Configuration Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm" data-testid="label-status">Status</span>
              <Badge variant={settings.enabled ? "default" : "secondary"} data-testid="badge-status">
                {settings.enabled ? "Enabled" : "Disabled"}
              </Badge>
            </div>
            {settings.updatedAt && (
              <div className="flex items-center justify-between">
                <span className="text-sm" data-testid="label-last-updated">Last Updated</span>
                <span className="text-sm text-muted-foreground" data-testid="text-last-updated">
                  {new Date(settings.updatedAt).toLocaleString()}
                </span>
              </div>
            )}
            {settings.lastTestedAt && (
              <div className="flex items-center justify-between">
                <span className="text-sm" data-testid="label-last-tested">Last Tested</span>
                <span className="text-sm text-muted-foreground" data-testid="text-last-tested">
                  {new Date(settings.lastTestedAt).toLocaleString()}
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
