import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from "@/components/ui/command";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, ExternalLink, Copy, Plus, Minus, Play, Scale3d, Info, Check, ChevronsUpDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { ErrorDialog } from "@/components/ErrorDialog";
import { useAuth } from "@/components/AuthProvider";
import { DebugConsole } from "@/components/DebugConsole";
import { debugFetch } from "@/lib/debugConsole";

export default function Games() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { handleError, currentError, showErrorDialog, setShowErrorDialog, retryCurrentAction } = useErrorHandler();
  const [dataCenterToggle, setDataCenterToggle] = useState(false);
  const [debugConsoleVisible, setDebugConsoleVisible] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState("Microgaming");
  const [selectedEndpoint, setSelectedEndpoint] = useState("");
  const [selectedAccount, setSelectedAccount] = useState("");
  const [selectedCurrency, setSelectedCurrency] = useState("CNY");
  const [selectedContentType, setSelectedContentType] = useState("Game");
  const [selectedPlatform, setSelectedPlatform] = useState("Mobile");
  // Launch type field removed per user request
  const [selectedLanguage, setSelectedLanguage] = useState("en-US");
  const [gameCode, setGameCode] = useState("SMG_auroraWilds");
  const [gameSearchOpen, setGameSearchOpen] = useState(false);
  const [gameSearchValue, setGameSearchValue] = useState("");
  const [showAgentFields, setShowAgentFields] = useState(false);
  const [agentFields, setAgentFields] = useState({
    agent: "",
    clientId: "",
    clientSecret: ""
  });
  const [balances, setBalances] = useState<any[]>([]);
  const [statusMessage, setStatusMessage] = useState("Ready to process requests");

  // Copy to clipboard function
  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Copied",
        description: `${label} copied to clipboard`,
        duration: 2000,
      });
    } catch (err) {
      toast({
        title: "Copy Failed",
        description: "Unable to copy to clipboard",
        variant: "destructive",
        duration: 2000,
      });
    }
  };
  const [apiCallLog, setApiCallLog] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  
  // Transaction dialog states
  const [showDepositDialog, setShowDepositDialog] = useState(false);
  const [showWithdrawDialog, setShowWithdrawDialog] = useState(false);
  const [transactionAmount, setTransactionAmount] = useState("");
  const [isProcessingTransaction, setIsProcessingTransaction] = useState(false);
  
  // Playcheck dialog states
  const [showPlaycheckDialog, setShowPlaycheckDialog] = useState(false);
  const [playcheckProviders, setPlaycheckProviders] = useState<any[]>([]);
  const [isLoadingPlaycheck, setIsLoadingPlaycheck] = useState(false);
  
  // Enhanced field states
  const [accountInput, setAccountInput] = useState("");
  const [isAccountDropdownOpen, setIsAccountDropdownOpen] = useState(false);
  const [currencySearch, setCurrencySearch] = useState("");
  const [isCurrencyDropdownOpen, setIsCurrencyDropdownOpen] = useState(false);

  // Fetch reference data
  const { data: gameProviders } = useQuery({
    queryKey: ["/api/game-providers"],
  });

  const { data: endpoints } = useQuery({
    queryKey: ["/api/endpoints", "dataCenter", dataCenterToggle ? "JPP2" : "JPP3"],
    queryFn: async () => {
      const dataCenter = dataCenterToggle ? "JPP2" : "JPP3";
      const params = new URLSearchParams();
      params.append('dataCenter', dataCenter);
      
      console.log('Making request to /api/endpoints with dataCenter:', dataCenter);
      const url = `/api/endpoints?${params.toString()}`;
      console.log('Full URL:', url);
      
      const response = await fetch(url, {
        credentials: "include",
        cache: "no-cache", // Prevent caching issues
      });
      if (!response.ok) throw new Error('Failed to fetch endpoints');
      const data = await response.json();
      console.log('Endpoints API response for', dataCenter, ':', data);
      return data;
    },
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

  // Launch types query removed per user request

  const { data: languages } = useQuery({
    queryKey: ["/api/languages"],
  });

  const { data: games } = useQuery({
    queryKey: ["/api/games", selectedProvider],
    enabled: !!selectedProvider,
  });

  // Filter games based on search value
  const filteredGames = Array.isArray(games) ? games.filter((game: any) => {
    if (!gameSearchValue) return true;
    return game.gameName.toLowerCase().includes(gameSearchValue.toLowerCase()) ||
           game.gameCode.toLowerCase().includes(gameSearchValue.toLowerCase());
  }) : [];

  const { data: accounts } = useQuery({
    queryKey: ["/api/data/accounts", selectedCurrency, dataCenterToggle ? "JPP2" : "JPP3", selectedEndpoint],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedCurrency) params.append('currency', selectedCurrency);
      params.append('dataCenter', dataCenterToggle ? "JPP2" : "JPP3");
      if (selectedEndpoint) params.append('endpointId', selectedEndpoint);
      
      const response = await fetch(`/api/data/accounts?${params.toString()}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error('Failed to fetch accounts');
      return response.json();
    },
    enabled: !!selectedCurrency && !!selectedEndpoint,
  });

  // Handle provider change
  useEffect(() => {
    if (selectedProvider === "All") {
      setSelectedEndpoint("");
      setGameCode("");
    }
  }, [selectedProvider]);

  // Handle content type change
  useEffect(() => {
    if (selectedContentType !== "Game") {
      setSelectedProvider("");
      setGameCode("");
    }
  }, [selectedContentType]);

  // Set default endpoint to TNG0 when endpoints are loaded
  useEffect(() => {
    if (endpoints && endpoints.length > 0 && !selectedEndpoint) {
      const tng0Endpoint = endpoints.find((endpoint: any) => endpoint.description === "TNG0");
      if (tng0Endpoint) {
        setSelectedEndpoint(tng0Endpoint.id.toString());
      }
    }
  }, [endpoints, selectedEndpoint]);

  // Auto-select first account when endpoint and currency have values
  useEffect(() => {
    if (accounts && accounts.length > 0 && selectedEndpoint && selectedCurrency && !selectedAccount) {
      const firstAccount = accounts[0];
      setSelectedAccount(firstAccount.accountName);
      setAccountInput(firstAccount.accountName);
      
      // Also populate agent fields automatically
      setShowAgentFields(true);
      setAgentFields({
        agent: firstAccount.accountAgent || "",
        clientId: "supportasia",
        clientSecret: "pB9Ke2fjZR5LSpkdyRHMRkzQ4aEyG7"
      });
    }
  }, [accounts, selectedEndpoint, selectedCurrency, selectedAccount]);



  // Enhanced account handling with manual typing support
  const handleAccountChange = (value: string) => {
    setAccountInput(value);
    setSelectedAccount(value);
    
    // Check if manually typed account matches existing account
    const matchingAccount = (accounts as any[])?.find(account => 
      account.accountName === value
    );
    
    if (matchingAccount) {
      // Auto-populate agent fields for existing account
      setAgentFields({
        agent: matchingAccount.accountAgent || "",
        clientId: "supportasia",
        clientSecret: "pB9Ke2fjZR5LSpkdyRHMRkzQ4aEyG7"
      });
      setShowAgentFields(true);
    } else {
      // Clear agent fields for manual/non-matching account
      setAgentFields({
        agent: "",
        clientId: "",
        clientSecret: ""
      });
      setShowAgentFields(true);
    }
  };

  // Handle account selection from dropdown
  const handleAccountSelect = (accountName: string) => {
    setSelectedAccount(accountName);
    setAccountInput(accountName);
    
    const accountData = accounts?.find((acc: any) => acc.accountName === accountName);
    setAgentFields({
      agent: accountData?.accountAgent || "",
      clientId: "supportasia",
      clientSecret: "pB9Ke2fjZR5LSpkdyRHMRkzQ4aEyG7"
    });
    setShowAgentFields(true);
  };

  const handleOpenInBrowser = async () => {
    if (!gameCode || !selectedAccount || !agentFields.agent || !agentFields.clientId || !agentFields.clientSecret) {
      toast({
        title: "Missing Information",
        description: "Please select a game, account, and ensure agent fields are populated.",
        variant: "destructive",
      });
      return;
    }

    try {
      const requestBody = {
        gameCode,
        account: selectedAccount,
        language: selectedLanguage,
        dataCenter: dataCenterToggle ? "JPP2" : "JPP3",
        agent: agentFields.agent,
        clientId: agentFields.clientId,
        clientSecret: agentFields.clientSecret,
      };

      setApiCallLog(`Making API call: POST /api/generate-game-url with ${JSON.stringify({...requestBody, clientSecret: "***"})}`);
      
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
      if (response.ok) {
        setApiCallLog(`API Response: Success | Opening URL: ${data.url}`);
        window.open(data.url, "_blank");
        setStatusMessage("Game URL opened in new window");
      } else {
        setApiCallLog(`API Error: ${JSON.stringify(data)}`);
        
        // Create enhanced error with request/response details for debugging (credentials sanitized)
        const enhancedError = new Error(data.message || "Failed to generate game URL");
        (enhancedError as any).requestDetails = {
          url: "/api/generate-game-url",
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: {
            ...requestBody, 
            clientId: "***",
            clientSecret: "***"
          }
        };
        (enhancedError as any).responseDetails = {
          status: response.status,
          statusText: response.statusText,
          body: data
        };
        
        throw enhancedError;
      }
    } catch (error) {
      handleError(error, {
        showDialog: true,
        retryAction: () => handleOpenInBrowser()
      });
    }
  };

  const handleCopyToClipboard = async () => {
    if (!gameCode || !selectedAccount || !agentFields.agent || !agentFields.clientId || !agentFields.clientSecret) {
      toast({
        title: "Missing Information",
        description: "Please select a game, account, and ensure agent fields are populated.",
        variant: "destructive",
      });
      return;
    }

    try {
      const requestBody = {
        gameCode,
        account: selectedAccount,
        language: selectedLanguage,
        dataCenter: dataCenterToggle ? "JPP2" : "JPP3",
        agent: agentFields.agent,
        clientId: agentFields.clientId,
        clientSecret: agentFields.clientSecret,
      };

      const response = await fetch("/api/generate-game-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();
      if (response.ok) {
        await navigator.clipboard.writeText(data.url);
        toast({
          title: "Success",
          description: "URL copied to clipboard!",
        });
        setStatusMessage("URL copied to clipboard");
      } else {
        throw new Error(data.message || "Failed to generate game URL");
      }
    } catch (error) {
      handleError(error, {
        showDialog: true,
        retryAction: () => handleCopyToClipboard()
      });
    }
  };

  const handleDepositClick = () => {
    if (!selectedAccount || !agentFields.agent || !agentFields.clientId || !agentFields.clientSecret) {
      toast({
        title: "Missing Information",
        description: "Please select an account and ensure agent fields are populated.",
        variant: "destructive",
      });
      return;
    }
    setTransactionAmount("");
    setShowDepositDialog(true);
  };

  const handleWithdrawClick = () => {
    if (!selectedAccount || !agentFields.agent || !agentFields.clientId || !agentFields.clientSecret) {
      toast({
        title: "Missing Information",
        description: "Please select an account and ensure agent fields are populated.",
        variant: "destructive",
      });
      return;
    }
    setTransactionAmount("");
    setShowWithdrawDialog(true);
  };

  const processTransaction = async (type: "deposit" | "withdraw") => {
    if (!transactionAmount || parseFloat(transactionAmount) <= 0) {
      toast({
        title: "Invalid Amount",
        description: "Please enter a valid amount greater than 0.",
        variant: "destructive",
      });
      return;
    }

    setIsProcessingTransaction(true);
    try {
      const requestBody = {
        type,
        amount: parseFloat(transactionAmount),
        account: selectedAccount,
        agent: agentFields.agent,
        dataCenter: dataCenterToggle ? "JPP2" : "JPP3",
        clientId: agentFields.clientId,
        clientSecret: agentFields.clientSecret,
      };

      const response = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();
      
      if (response.ok) {
        toast({
          title: "Success",
          description: data.message,
        });
        setStatusMessage(`${type} of ${transactionAmount} processed successfully`);
        
        // Close dialog and reset amount
        if (type === "deposit") {
          setShowDepositDialog(false);
        } else {
          setShowWithdrawDialog(false);
        }
        setTransactionAmount("");
      } else {
        // Create enhanced error with request/response details
        const enhancedError = new Error(data.message || `Failed to process ${type}`);
        (enhancedError as any).requestDetails = {
          url: "/api/transactions",
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: {...requestBody, clientSecret: "***"}
        };
        (enhancedError as any).responseDetails = {
          status: response.status,
          statusText: response.statusText,
          body: data
        };
        
        throw enhancedError;
      }
    } catch (error) {
      handleError(error, {
        showDialog: true,
        retryAction: () => processTransaction(type)
      });
    } finally {
      setIsProcessingTransaction(false);
    }
  };

  const handleCheckBalance = async () => {
    if (!selectedAccount || !agentFields.agent || !agentFields.clientId || !agentFields.clientSecret) {
      toast({
        title: "Missing Information",
        description: "Please select an account and ensure agent fields are populated.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const requestBody = {
        account: selectedAccount,
        agent: agentFields.agent,
        dataCenter: dataCenterToggle ? "JPP2" : "JPP3",
        clientId: agentFields.clientId,
        clientSecret: agentFields.clientSecret,
      };

      const response = await fetch("/api/player-balances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();
      
      if (response.ok) {
        // Parse the balance data from the API response
        const balanceInfo = {
          playerId: data.playerId,
          total: data.balance?.total || 0,
          currency: selectedCurrency,
          isLocked: data.isLocked
        };
        
        setBalances([balanceInfo]);
        setStatusMessage(`Balance retrieved: ${balanceInfo.total} ${selectedCurrency}`);
      } else {
        // Create enhanced error with request/response details
        const enhancedError = new Error(data.message || "Failed to check balance");
        (enhancedError as any).requestDetails = {
          url: "/api/player-balances",
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: {...requestBody, clientSecret: "***"}
        };
        (enhancedError as any).responseDetails = {
          status: response.status,
          statusText: response.statusText,
          body: data
        };
        
        throw enhancedError;
      }
    } catch (error) {
      handleError(error, {
        showDialog: true,
        retryAction: () => handleCheckBalance()
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handlePlaycheck = async () => {
    if (!selectedAccount || !agentFields.agent || !agentFields.clientId || !agentFields.clientSecret) {
      toast({
        title: "Missing Information",
        description: "Please select an account and ensure agent fields are populated.",
        variant: "destructive",
      });
      return;
    }

    setIsLoadingPlaycheck(true);
    try {
      const requestBody = {
        account: selectedAccount,
        agent: agentFields.agent,
        dataCenter: dataCenterToggle ? "JPP2" : "JPP3",
        clientId: agentFields.clientId,
        clientSecret: agentFields.clientSecret,
      };

      const response = await fetch("/api/generate-playcheck-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();
      
      if (response.ok) {
        if (data.providers && data.providers.length > 0) {
          setPlaycheckProviders(data.providers);
          setShowPlaycheckDialog(true);
          setStatusMessage(`Found ${data.providers.length} active providers for playcheck`);
        } else {
          toast({
            title: "No Active Providers",
            description: "No active game providers found for playcheck.",
            variant: "destructive",
          });
        }
      } else {
        // Create enhanced error with request/response details
        const enhancedError = new Error(data.message || "Failed to generate playcheck URLs");
        (enhancedError as any).requestDetails = {
          url: "/api/generate-playcheck-url",
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: {...requestBody, clientSecret: "***"}
        };
        (enhancedError as any).responseDetails = {
          status: response.status,
          statusText: response.statusText,
          body: data
        };
        
        throw enhancedError;
      }
    } catch (error) {
      handleError(error, {
        showDialog: true,
        retryAction: () => handlePlaycheck()
      });
    } finally {
      setIsLoadingPlaycheck(false);
    }
  };

  const handlePlaycheckProvider = (provider: any) => {
    window.open(provider.url, "_blank");
    setStatusMessage(`Opened ${provider.product} playcheck in new window`);
  };

  const shouldShowEndpoint = selectedProvider === "SMG" || selectedProvider === "UPG";
  const shouldShowGameFields = selectedContentType === "Game" || !selectedContentType;
  const shouldHideGameFields = selectedProvider === "All";

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Card className="shadow-lg border border-slate-200 p-8 mb-8">
        <div className="mb-8">
          <h1 className="games-title text-slate-900 mb-2">🎮 Game Launch Center</h1>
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
                {dataCenterToggle ? "JPP2" : "JPP3"}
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
                    {(contentTypes as any[])?.map((ct: any) => (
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
                    {(platforms as any[])?.map((platform: any) => (
                      <SelectItem key={platform.id} value={platform.code}>
                        {platform.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Launch Type field removed per user request */}

              <div>
                <Label className="block text-sm font-medium text-slate-700 mb-2">Language</Label>
                <Select value={selectedLanguage} onValueChange={setSelectedLanguage}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select Language" />
                  </SelectTrigger>
                  <SelectContent>
                    {(languages as any[])?.map((lang: any) => (
                      <SelectItem key={lang.id} value={lang.code}>
                        {lang.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Endpoint and Game Section */}
            <div className="space-y-4">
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

              {shouldShowGameFields && !shouldHideGameFields && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label className="block text-sm font-medium text-slate-700">Game</Label>
                    {gameCode && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 hover:bg-slate-100"
                        onClick={() => copyToClipboard(gameCode, "Game code")}
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                  <Popover open={gameSearchOpen} onOpenChange={setGameSearchOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={gameSearchOpen}
                        className="w-full justify-between"
                      >
                        {gameCode
                          ? filteredGames.find((game: any) => game.gameCode === gameCode)?.gameName || gameCode
                          : "Search or select game..."}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-full p-0">
                      <Command>
                        <CommandInput 
                          placeholder="Search games..." 
                          value={gameSearchValue}
                          onValueChange={setGameSearchValue}
                        />
                        <CommandEmpty>No game found matching "{gameSearchValue}".</CommandEmpty>
                        <CommandGroup className="max-h-64 overflow-auto">
                          {filteredGames.map((game: any) => (
                            <CommandItem
                              key={game.id}
                              value={game.gameCode}
                              onSelect={() => {
                                setGameCode(game.gameCode);
                                setGameSearchOpen(false);
                                setGameSearchValue("");
                              }}
                            >
                              <Check
                                className={`mr-2 h-4 w-4 ${
                                  gameCode === game.gameCode ? "opacity-100" : "opacity-0"
                                }`}
                              />
                              {game.gameName} ({game.gameCode})
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
              )}
            </div>

            {/* Currency and Account - Enhanced with search */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="block text-sm font-medium text-slate-700 mb-2">Currency</Label>
                <Popover open={isCurrencyDropdownOpen} onOpenChange={setIsCurrencyDropdownOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={isCurrencyDropdownOpen}
                      className="w-full justify-between"
                    >
                      {selectedCurrency && currencies ? 
                        (() => {
                          const currency = (currencies as any[]).find((c: any) => c.isoCode === selectedCurrency);
                          return currency ? `${currency.isoCode} - ${currency.name}` : selectedCurrency;
                        })() :
                        "Select currency..."
                      }
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-0">
                    <Command>
                      <CommandInput 
                        placeholder="Search by ISO code (USD, EUR, CNY...)..." 
                        value={currencySearch}
                        onValueChange={setCurrencySearch}
                      />
                      <CommandEmpty>No currency found.</CommandEmpty>
                      <CommandGroup className="max-h-64 overflow-auto">
                        {currencies && (currencies as any[])
                          .filter((currency: any) => 
                            currency.isoCode.toLowerCase().includes(currencySearch.toLowerCase()) ||
                            currency.name.toLowerCase().includes(currencySearch.toLowerCase())
                          )
                          .map((currency: any) => (
                            <CommandItem
                              key={currency.id}
                              value={currency.isoCode}
                              onSelect={(currentValue) => {
                                setSelectedCurrency(currentValue === selectedCurrency ? "" : currentValue);
                                setIsCurrencyDropdownOpen(false);
                                setCurrencySearch("");
                              }}
                            >
                              <Check
                                className={`mr-2 h-4 w-4 ${selectedCurrency === currency.isoCode ? "opacity-100" : "opacity-0"}`}
                              />
                              {currency.isoCode} - {currency.name}
                            </CommandItem>
                          ))}
                      </CommandGroup>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label className="block text-sm font-medium text-slate-700">Account</Label>
                  {selectedAccount && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0 hover:bg-slate-100"
                      onClick={() => copyToClipboard(selectedAccount, "Account name")}
                    >
                      <Copy className="h-3 w-3" />
                    </Button>
                  )}
                </div>
                <Popover 
                  open={isAccountDropdownOpen} 
                  onOpenChange={(open) => {
                    setIsAccountDropdownOpen(open);
                    if (open) {
                      // Clear search when opening dropdown to show all accounts
                      setAccountInput("");
                    }
                  }}
                >
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={isAccountDropdownOpen}
                      className="w-full justify-between"
                    >
                      {selectedAccount || "Type or select account..."}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-0">
                    <Command>
                      <CommandInput 
                        placeholder="Type account name or search..." 
                        value={accountInput}
                        onValueChange={(value) => {
                          setAccountInput(value);
                          handleAccountChange(value);
                        }}
                      />
                      <CommandEmpty>No accounts found. Continue typing to create new account.</CommandEmpty>
                      <CommandGroup className="max-h-64 overflow-auto">
                        {(accounts as any[])?.filter((account: any) => 
                          !accountInput || account.accountName.toLowerCase().includes(accountInput.toLowerCase())
                        ).reduce((uniqueAccounts: any[], account: any) => {
                          // Remove duplicates by checking if accountName already exists
                          const isDuplicate = uniqueAccounts.some(existing => existing.accountName === account.accountName);
                          if (!isDuplicate) {
                            uniqueAccounts.push(account);
                          }
                          return uniqueAccounts;
                        }, []).map((account: any) => (
                          <CommandItem
                            key={account.id}
                            value={account.accountName}
                            onSelect={(currentValue) => {
                              handleAccountSelect(currentValue);
                              setIsAccountDropdownOpen(false);
                            }}
                          >
                            <Check
                              className={`mr-2 h-4 w-4 ${selectedAccount === account.accountName ? "opacity-100" : "opacity-0"}`}
                            />
                            {account.accountName}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            {/* Agent Fields */}
            {showAgentFields && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Label className="block text-sm font-medium text-slate-700">Agent</Label>
                      {agentFields.agent && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0 hover:bg-slate-100"
                          onClick={() => copyToClipboard(agentFields.agent, "Agent name")}
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                    <Input 
                      value={agentFields.agent} 
                      onChange={(e) => setAgentFields(prev => ({ ...prev, agent: e.target.value }))}
                      placeholder="Agent name"
                    />
                  </div>
                  <div>
                    <Label className="block text-sm font-medium text-slate-700 mb-2">Client ID</Label>
                    <Input 
                      value={agentFields.clientId} 
                      onChange={(e) => setAgentFields(prev => ({ ...prev, clientId: e.target.value }))}
                      placeholder="Client ID"
                    />
                  </div>
                  <div>
                    <Label className="block text-sm font-medium text-slate-700 mb-2">Client Secret</Label>
                    <Input 
                      type="password" 
                      value={agentFields.clientSecret} 
                      onChange={(e) => setAgentFields(prev => ({ ...prev, clientSecret: e.target.value }))}
                      placeholder="Client secret"
                    />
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
                disabled={!gameCode || !selectedAccount}
              >
                <ExternalLink className="w-4 h-4 mr-2" />
                Open In Browser
              </Button>
              
              <Button 
                onClick={handleCopyToClipboard}
                className="w-full btn-purple"
                disabled={!gameCode || !selectedAccount}
              >
                <Copy className="w-4 h-4 mr-2" />
                Copy To Clipboard
              </Button>
              
              <div className="grid grid-cols-2 gap-2">
                <Button 
                  onClick={handleDepositClick}
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                  disabled={!selectedAccount || isLoading}
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Deposit
                </Button>
                <Button 
                  onClick={handleWithdrawClick}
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
                disabled={!selectedAccount || isLoadingPlaycheck}
              >
                {isLoadingPlaycheck ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Play className="w-4 h-4 mr-2" />
                )}
                {isLoadingPlaycheck ? "Loading..." : "Playcheck"}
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
              <h3 className="text-lg font-semibold text-slate-900 mb-4">Account Balance</h3>
              <div className="space-y-2">
                {balances.length > 0 ? (
                  balances.map((balance, index) => (
                    <div key={index} className="space-y-2">
                      <div className="flex justify-between items-center p-3 bg-white rounded border">
                        <span className="text-sm text-slate-600">Player ID</span>
                        <span className="text-sm font-medium text-slate-900">{balance.playerId}</span>
                      </div>
                      <div className="flex justify-between items-center p-3 bg-green-50 rounded border border-green-200">
                        <span className="text-sm font-medium text-green-700">Total Balance</span>
                        <span className="text-lg font-bold text-green-800">
                          {balance.total} {balance.currency}
                        </span>
                      </div>
                      {balance.isLocked && (
                        <div className="flex justify-between items-center p-2 bg-red-50 rounded border border-red-200">
                          <span className="text-sm text-red-600">Account Status</span>
                          <span className="text-sm font-medium text-red-700">Locked</span>
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No balance data available. Click "Check Balance" to retrieve account balance.</p>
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

      <ErrorDialog
        open={showErrorDialog}
        onOpenChange={setShowErrorDialog}
        error={currentError || {
          title: "Error",
          message: "An unexpected error occurred"
        }}
        onRetry={retryCurrentAction}
      />

      {/* Deposit Dialog */}
      <Dialog open={showDepositDialog} onOpenChange={setShowDepositDialog}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Deposit Funds</DialogTitle>
            <DialogDescription>
              Enter the amount you want to deposit to {selectedAccount}.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="deposit-amount" className="text-right">
                Amount
              </Label>
              <Input
                id="deposit-amount"
                type="number"
                min="0"
                step="0.01"
                value={transactionAmount}
                onChange={(e) => setTransactionAmount(e.target.value)}
                className="col-span-3"
                placeholder="0.00"
              />
            </div>
          </div>
          <DialogFooter>
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => setShowDepositDialog(false)}
            >
              Cancel
            </Button>
            <Button 
              type="button" 
              onClick={() => processTransaction("deposit")}
              disabled={isProcessingTransaction}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {isProcessingTransaction ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 mr-2" />
                  Deposit
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Withdraw Dialog */}
      <Dialog open={showWithdrawDialog} onOpenChange={setShowWithdrawDialog}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Withdraw Funds</DialogTitle>
            <DialogDescription>
              Enter the amount you want to withdraw from {selectedAccount}.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="withdraw-amount" className="text-right">
                Amount
              </Label>
              <Input
                id="withdraw-amount"
                type="number"
                min="0"
                step="0.01"
                value={transactionAmount}
                onChange={(e) => setTransactionAmount(e.target.value)}
                className="col-span-3"
                placeholder="0.00"
              />
            </div>
          </div>
          <DialogFooter>
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => setShowWithdrawDialog(false)}
            >
              Cancel
            </Button>
            <Button 
              type="button" 
              onClick={() => processTransaction("withdraw")}
              disabled={isProcessingTransaction}
              className="bg-amber-600 hover:bg-amber-700"
            >
              {isProcessingTransaction ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <Minus className="w-4 h-4 mr-2" />
                  Withdraw
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Playcheck Providers Dialog */}
      <Dialog open={showPlaycheckDialog} onOpenChange={setShowPlaycheckDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Play className="w-5 h-5 text-blue-500" />
              Playcheck Providers
            </DialogTitle>
            <DialogDescription>
              Select a game provider to open playcheck in a new window
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {playcheckProviders.map((provider, index) => (
              <Button
                key={index}
                onClick={() => {
                  handlePlaycheckProvider(provider);
                  setShowPlaycheckDialog(false);
                }}
                className="w-full justify-start bg-slate-50 hover:bg-slate-100 text-slate-900 border border-slate-200"
                variant="outline"
              >
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center text-white text-sm font-bold">
                      {provider.product.substring(0, 2)}
                    </div>
                    <div className="text-left">
                      <div className="font-medium">{provider.product}</div>
                      <div className="text-xs text-slate-500">Click to launch playcheck</div>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-slate-400" />
                </div>
              </Button>
            ))}
          </div>
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setShowPlaycheckDialog(false)}
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
