import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { Loader2, ExternalLink, Copy, Plus, Minus, Play, Scale3d, Info } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/components/AuthProvider";
import { DebugConsole } from "@/components/DebugConsole";
import { debugFetch } from "@/lib/debugConsole";

export default function Games() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [dataCenterToggle, setDataCenterToggle] = useState(false);
  const [debugConsoleVisible, setDebugConsoleVisible] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState("");
  const [selectedEndpoint, setSelectedEndpoint] = useState("");
  const [selectedGame, setSelectedGame] = useState("");
  const [selectedAccount, setSelectedAccount] = useState("");
  const [selectedCurrency, setSelectedCurrency] = useState("");
  const [selectedContentType, setSelectedContentType] = useState("Game");
  const [selectedPlatform, setSelectedPlatform] = useState("");
  const [selectedLaunchType, setSelectedLaunchType] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState("");
  const [gameCode, setGameCode] = useState("");
  const [showAgentFields, setShowAgentFields] = useState(false);
  const [agentFields, setAgentFields] = useState({
    agent: "",
    clientId: "",
    clientSecret: ""
  });
  const [balances, setBalances] = useState<any[]>([]);
  const [statusMessage, setStatusMessage] = useState("Ready to process requests");
  const [isLoading, setIsLoading] = useState(false);

  // Fetch reference data
  const { data: gameProviders } = useQuery({
    queryKey: ["/api/game-providers"],
  });

  const { data: endpoints } = useQuery({
    queryKey: ["/api/endpoints", selectedProvider],
    enabled: !!selectedProvider && (selectedProvider === "SMG" || selectedProvider === "UPG"),
  });

  const { data: currencies } = useQuery({
    queryKey: ["/api/currencies"],
  });

  const { data: contentTypes } = useQuery({
    queryKey: ["/api/content-types"],
  });

  const { data: platforms } = useQuery({
    queryKey: ["/api/platforms"],
  });

  const { data: launchTypes } = useQuery({
    queryKey: ["/api/launch-types"],
  });

  const { data: languages } = useQuery({
    queryKey: ["/api/languages"],
  });

  const { data: games } = useQuery({
    queryKey: ["/api/games", selectedProvider],
    enabled: !!selectedProvider,
  });

  const { data: accounts } = useQuery({
    queryKey: ["/api/accounts", selectedCurrency, selectedProvider, selectedEndpoint, dataCenterToggle ? "JPP2" : "TNG"],
    enabled: !!selectedCurrency,
  });

  // Handle provider change
  useEffect(() => {
    if (selectedProvider === "All") {
      setSelectedEndpoint("");
      setSelectedGame("");
      setGameCode("");
    }
  }, [selectedProvider]);

  // Handle content type change
  useEffect(() => {
    if (selectedContentType !== "Game") {
      setSelectedGame("");
      setSelectedProvider("");
      setGameCode("");
    }
  }, [selectedContentType]);

  // Handle game selection
  useEffect(() => {
    if (selectedGame && games) {
      const game = games.find((g: any) => g.gameName === selectedGame);
      if (game) {
        setGameCode(game.gameCode);
      }
    }
  }, [selectedGame, games]);

  // Handle account selection
  const handleAccountFocus = () => {
    setShowAgentFields(false);
    setBalances([]);
  };

  const handleAccountBlur = () => {
    if (selectedAccount) {
      setShowAgentFields(true);
      // Mock agent data
      setAgentFields({
        agent: "TestAgent",
        clientId: "client_123",
        clientSecret: "••••••••"
      });
    }
  };

  const handleOpenInBrowser = async () => {
    if (!selectedGame || !selectedAccount) {
      toast({
        title: "Missing Information",
        description: "Please select a game and account first.",
        variant: "destructive",
      });
      return;
    }

    try {
      const requestBody = {
        gameCode,
        account: selectedAccount,
        language: selectedLanguage,
      };

      const response = user?.role === "admin" 
        ? await debugFetch("/api/generate-game-url", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(requestBody),
          }, "Open Game in Browser")
        : await fetch("/api/generate-game-url", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(requestBody),
          });

      const data = await response.json();
      window.open(data.url, "_blank");
      setStatusMessage("Game URL opened in new window");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to generate game URL",
        variant: "destructive",
      });
    }
  };

  const handleCopyToClipboard = async () => {
    if (!selectedGame || !selectedAccount) {
      toast({
        title: "Missing Information",
        description: "Please select a game and account first.",
        variant: "destructive",
      });
      return;
    }

    try {
      const response = await fetch("/api/generate-game-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          gameCode,
          account: selectedAccount,
          language: selectedLanguage,
        }),
      });

      const data = await response.json();
      await navigator.clipboard.writeText(data.url);
      toast({
        title: "Success",
        description: "URL copied to clipboard!",
      });
      setStatusMessage("URL copied to clipboard");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy URL",
        variant: "destructive",
      });
    }
  };

  const handleTransaction = async (type: "deposit" | "withdrawal") => {
    if (!selectedAccount) {
      toast({
        title: "Missing Information",
        description: "Please select an account first.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          type,
          amount: "100.00",
          account: selectedAccount,
        }),
      });

      const data = await response.json();
      toast({
        title: "Success",
        description: data.message,
      });
      setStatusMessage(`${type} processed successfully`);
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to process ${type}`,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCheckBalance = async () => {
    if (!selectedAccount) {
      toast({
        title: "Missing Information",
        description: "Please select an account first.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/player-balances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ account: selectedAccount }),
      });

      const data = await response.json();
      setBalances(data);
      setStatusMessage("Balance retrieved successfully");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to retrieve balance",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handlePlaycheck = async () => {
    if (!selectedAccount) {
      toast({
        title: "Missing Information",
        description: "Please select an account first.",
        variant: "destructive",
      });
      return;
    }

    try {
      const response = await fetch("/api/generate-playcheck-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ account: selectedAccount }),
      });

      const data = await response.json();
      window.open(data.url, "_blank");
      setStatusMessage("Playcheck URL opened in new window");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to generate playcheck URL",
        variant: "destructive",
      });
    }
  };

  const shouldShowEndpoint = selectedProvider === "SMG" || selectedProvider === "UPG";
  const shouldShowGameFields = selectedContentType === "Game" || !selectedContentType;
  const shouldHideGameFields = selectedProvider === "All";

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Card className="shadow-lg border border-slate-200 p-8 mb-8">
        <div className="mb-8">
          <h1 className="games-title text-slate-900 mb-2">Games</h1>
          <p className="text-slate-600">Manage game configurations, check balances, and perform transactions</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column - Primary Controls */}
          <div className="lg:col-span-2 space-y-6">
            {/* Data Center Toggle */}
            <div className="flex items-center space-x-3">
              <div className="flex items-center space-x-3">
                <Switch 
                  checked={dataCenterToggle}
                  onCheckedChange={setDataCenterToggle}
                />
                <Label className="text-sm font-medium text-slate-700">Data Center</Label>
              </div>
              <span className="text-xs text-slate-500 px-2 py-1 bg-slate-100 rounded">
                {dataCenterToggle ? "JPP2" : "TNG"}
              </span>
            </div>

            {/* Primary Dropdowns Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="block text-sm font-medium text-slate-700 mb-2">Content Type</Label>
                <Select value={selectedContentType} onValueChange={setSelectedContentType}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select Content Type" />
                  </SelectTrigger>
                  <SelectContent>
                    {contentTypes?.map((ct: any) => (
                      <SelectItem key={ct.id} value={ct.name}>
                        {ct.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="block text-sm font-medium text-slate-700 mb-2">Platform</Label>
                <Select value={selectedPlatform} onValueChange={setSelectedPlatform}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select Platform" />
                  </SelectTrigger>
                  <SelectContent>
                    {platforms?.map((platform: any) => (
                      <SelectItem key={platform.id} value={platform.code}>
                        {platform.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="block text-sm font-medium text-slate-700 mb-2">Launch Type</Label>
                <Select value={selectedLaunchType} onValueChange={setSelectedLaunchType}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select Launch Type" />
                  </SelectTrigger>
                  <SelectContent>
                    {launchTypes?.map((lt: any) => (
                      <SelectItem key={lt.id} value={lt.code}>
                        {lt.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="block text-sm font-medium text-slate-700 mb-2">Language</Label>
                <Select value={selectedLanguage} onValueChange={setSelectedLanguage}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select Language" />
                  </SelectTrigger>
                  <SelectContent>
                    {languages?.map((lang: any) => (
                      <SelectItem key={lang.id} value={lang.code}>
                        {lang.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Provider and Game Section */}
            {shouldShowGameFields && (
              <div className="space-y-4">
                <div>
                  <Label className="block text-sm font-medium text-slate-700 mb-2">Provider</Label>
                  <Select value={selectedProvider} onValueChange={setSelectedProvider}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select Provider" />
                    </SelectTrigger>
                    <SelectContent>
                      {gameProviders?.map((provider: any) => (
                        <SelectItem key={provider.id} value={provider.code}>
                          {provider.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {shouldShowEndpoint && (
                  <div>
                    <Label className="block text-sm font-medium text-slate-700 mb-2">Endpoint</Label>
                    <Select value={selectedEndpoint} onValueChange={setSelectedEndpoint}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select Endpoint" />
                      </SelectTrigger>
                      <SelectContent>
                        {endpoints?.map((endpoint: any) => (
                          <SelectItem key={endpoint.id} value={endpoint.id.toString()}>
                            {endpoint.description}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {!shouldHideGameFields && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label className="block text-sm font-medium text-slate-700 mb-2">Game</Label>
                      <Select value={selectedGame} onValueChange={setSelectedGame}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Search or select game..." />
                        </SelectTrigger>
                        <SelectContent>
                          {games?.map((game: any) => (
                            <SelectItem key={game.id} value={game.gameName}>
                              {game.gameName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="block text-sm font-medium text-slate-700 mb-2">Game Code</Label>
                      <Input
                        value={gameCode}
                        readOnly
                        className="bg-slate-50 text-slate-600"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Account and Currency */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="block text-sm font-medium text-slate-700 mb-2">Account</Label>
                <Select 
                  value={selectedAccount} 
                  onValueChange={setSelectedAccount}
                  onOpenChange={(open) => {
                    if (open) handleAccountFocus();
                    else handleAccountBlur();
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Search accounts..." />
                  </SelectTrigger>
                  <SelectContent>
                    {accounts?.map((account: any) => (
                      <SelectItem key={account.id} value={account.accountName}>
                        {account.accountName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="block text-sm font-medium text-slate-700 mb-2">Currency</Label>
                <Select value={selectedCurrency} onValueChange={setSelectedCurrency}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select Currency" />
                  </SelectTrigger>
                  <SelectContent>
                    {currencies?.map((currency: any) => (
                      <SelectItem key={currency.id} value={currency.isoCode}>
                        {currency.isoCode} - {currency.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Agent Fields */}
            {showAgentFields && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <Label className="block text-sm font-medium text-slate-700 mb-2">Agent</Label>
                    <Input value={agentFields.agent} readOnly className="bg-slate-50" />
                  </div>
                  <div>
                    <Label className="block text-sm font-medium text-slate-700 mb-2">Client ID</Label>
                    <Input value={agentFields.clientId} readOnly className="bg-slate-50" />
                  </div>
                  <div>
                    <Label className="block text-sm font-medium text-slate-700 mb-2">Client Secret</Label>
                    <Input type="password" value={agentFields.clientSecret} readOnly className="bg-slate-50" />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column - Actions and Balances */}
          <div className="space-y-6">
            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-slate-900 mb-4">Actions</h3>
              
              <Button 
                onClick={handleOpenInBrowser}
                className="w-full btn-cornflower"
                disabled={!selectedGame || !selectedAccount}
              >
                <ExternalLink className="w-4 h-4 mr-2" />
                Open In Browser
              </Button>
              
              <Button 
                onClick={handleCopyToClipboard}
                className="w-full btn-purple"
                disabled={!selectedGame || !selectedAccount}
              >
                <Copy className="w-4 h-4 mr-2" />
                Copy To Clipboard
              </Button>
              
              <div className="grid grid-cols-2 gap-2">
                <Button 
                  onClick={() => handleTransaction("deposit")}
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                  disabled={!selectedAccount || isLoading}
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Deposit
                </Button>
                <Button 
                  onClick={() => handleTransaction("withdrawal")}
                  className="bg-amber-600 text-white hover:bg-amber-700"
                  disabled={!selectedAccount || isLoading}
                >
                  <Minus className="w-4 h-4 mr-1" />
                  Withdraw
                </Button>
              </div>
              
              <Button 
                onClick={handlePlaycheck}
                className="w-full bg-slate-600 text-white hover:bg-slate-700"
                disabled={!selectedAccount}
              >
                <Play className="w-4 h-4 mr-2" />
                Playcheck
              </Button>
              
              <Button 
                onClick={handlePlaycheck}
                className="w-full bg-slate-500 text-white hover:bg-slate-600"
                disabled={!selectedAccount}
              >
                <Play className="w-4 h-4 mr-2" />
                Playcheck Copy
              </Button>
              
              <Button 
                onClick={handleCheckBalance}
                className="w-full bg-green-600 text-white hover:bg-green-700"
                disabled={!selectedAccount || isLoading}
              >
                <Scale3d className="w-4 h-4 mr-2" />
                Check Balance
              </Button>
            </div>

            {/* Product Balances */}
            <div className="bg-slate-50 rounded-lg p-4">
              <h3 className="text-lg font-semibold text-slate-900 mb-4">Product Balances</h3>
              <div className="space-y-2">
                {balances.length > 0 ? (
                  balances.map((balance, index) => (
                    <div key={index} className="flex justify-between items-center">
                      <span className="text-sm text-slate-600">{balance.productName}</span>
                      <span className="text-sm font-medium text-slate-900">{balance.amount}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No balance data available</p>
                )}
              </div>
            </div>

            {/* Status Messages */}
            <Alert className="bg-blue-50 border-blue-200">
              <Info className="h-4 w-4 text-blue-500" />
              <AlertDescription className="text-blue-800">
                {statusMessage}
              </AlertDescription>
            </Alert>

            {/* Loading Indicator */}
            {isLoading && (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-8 w-8 animate-spin text-primary mr-2" />
                <span className="text-sm text-slate-600">Processing...</span>
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
