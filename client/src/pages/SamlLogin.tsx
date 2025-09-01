import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ExternalLink, Shield, Info, Settings, ChevronDown, Copy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface SamlConfig {
  entityId: string;
  acsUrl: string;
  metadataUrl: string;
  nameIdFormat: string;
  configured: boolean;
}

export default function SamlLogin() {
  const [isLoading, setIsLoading] = useState(false);
  const [samlConfig, setSamlConfig] = useState<SamlConfig | null>(null);
  const [showConfig, setShowConfig] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetch("/api/saml-config")
      .then(res => res.json())
      .then(setSamlConfig)
      .catch(console.error);
  }, []);

  const handleSamlLogin = () => {
    setIsLoading(true);
    // Redirect to SAML authentication endpoint
    window.location.href = "/auth/saml";
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => {
      toast({
        title: "Copied to clipboard",
        description: `${label} copied successfully`
      });
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="w-full max-w-4xl space-y-6">
        <Card className="w-full max-w-md mx-auto shadow-lg">
          <CardHeader className="text-center space-y-4">
            <div className="flex justify-center">
              <div className="p-3 bg-blue-100 rounded-full">
                <Shield className="h-8 w-8 text-blue-600" />
              </div>
            </div>
            <div>
              <CardTitle className="text-2xl font-bold text-gray-900">
                Support Toolbox
              </CardTitle>
              <CardDescription className="text-gray-600 mt-2">
                Sign in with your organization account
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            <Alert className={samlConfig?.configured ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}>
              <Info className="h-4 w-4" />
              <AlertDescription className={samlConfig?.configured ? "text-green-800" : "text-red-800"}>
                <strong>SAML Status:</strong> {samlConfig?.configured ? "Configured and ready" : "Configuration required"}
                {!samlConfig?.configured && (
                  <>
                    <br />
                    Please configure SAML settings in your environment variables.
                  </>
                )}
              </AlertDescription>
            </Alert>

            <Button
              onClick={handleSamlLogin}
              disabled={isLoading || !samlConfig?.configured}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2.5 disabled:bg-gray-400"
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              {isLoading ? "Redirecting..." : "Sign In with SSO"}
            </Button>

            <div className="text-center">
              <p className="text-sm text-gray-500">
                Secure authentication powered by Okta SAML
              </p>
            </div>
          </CardContent>
        </Card>

        {/* SAML Configuration Panel */}
        {samlConfig && (
          <Card className="shadow-lg">
            <CardHeader>
              <Collapsible open={showConfig} onOpenChange={setShowConfig}>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" className="w-full justify-between p-0 h-auto">
                    <div className="flex items-center">
                      <Settings className="h-4 w-4 mr-2" />
                      <CardTitle className="text-lg">SAML Configuration</CardTitle>
                    </div>
                    <ChevronDown className={`h-4 w-4 transition-transform ${showConfig ? "rotate-180" : ""}`} />
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <CardDescription className="mt-2">
                    Use these details to configure your Okta SAML application
                  </CardDescription>
                </CollapsibleContent>
              </Collapsible>
            </CardHeader>

            <Collapsible open={showConfig} onOpenChange={setShowConfig}>
              <CollapsibleContent>
                <CardContent className="space-y-4">
                  <div className="grid gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">Entity ID / Audience URI</label>
                      <div className="flex items-center mt-1 p-2 bg-gray-50 rounded border">
                        <code className="flex-1 text-sm text-gray-800">{samlConfig.entityId}</code>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(samlConfig.entityId, "Entity ID")}
                          className="ml-2 h-6 w-6 p-0"
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">ACS URL</label>
                      <div className="flex items-center mt-1 p-2 bg-gray-50 rounded border">
                        <code className="flex-1 text-sm text-gray-800">{samlConfig.acsUrl}</code>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(samlConfig.acsUrl, "ACS URL")}
                          className="ml-2 h-6 w-6 p-0"
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">Name ID Format</label>
                      <div className="flex items-center mt-1 p-2 bg-gray-50 rounded border">
                        <code className="flex-1 text-sm text-gray-800">{samlConfig.nameIdFormat}</code>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(samlConfig.nameIdFormat, "Name ID Format")}
                          className="ml-2 h-6 w-6 p-0"
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">Metadata URL</label>
                      <div className="flex items-center mt-1 p-2 bg-gray-50 rounded border">
                        <code className="flex-1 text-sm text-gray-800">{samlConfig.metadataUrl}</code>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(samlConfig.metadataUrl, "Metadata URL")}
                          className="ml-2 h-6 w-6 p-0"
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  <Alert className="border-blue-200 bg-blue-50">
                    <Info className="h-4 w-4" />
                    <AlertDescription className="text-blue-800">
                      <strong>Required Environment Variables:</strong>
                      <ul className="mt-2 space-y-1 text-sm">
                        <li>• OKTA_SAML_SSO_URL - Your Okta SAML SSO endpoint</li>
                        <li>• OKTA_SAML_ISSUER - Your Okta entity identifier</li>
                        <li>• OKTA_SAML_CERT - Your Okta signing certificate (X.509)</li>
                      </ul>
                    </AlertDescription>
                  </Alert>
                </CardContent>
              </CollapsibleContent>
            </Collapsible>
          </Card>
        )}
      </div>
    </div>
  );
}