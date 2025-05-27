import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { insertAccountSchema } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useLocation } from "wouter";
import { UserPlus, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { z } from "zod";

type AddPlayerFormData = z.infer<typeof insertAccountSchema>;

const accountTypes = ["Real", "Demo", "Bonus"];
const dataCenters = ["TNG", "JPP2"];

export default function AddPlayer() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [success, setSuccess] = useState(false);

  const { data: currencies } = useQuery({
    queryKey: ["/api/currencies"],
  });

  const form = useForm<AddPlayerFormData>({
    resolver: zodResolver(insertAccountSchema),
    defaultValues: {
      accountName: "",
      accountAgent: "",
      accountAgentClient: "",
      currency: "",
      gameProviderID: "",
      accountType: "",
      dc: "",
      mgPlayerID: "",
      registeredCasinoID: "",
      networkID: "",
      baseUrl: "",
      playerID: "",
      agentID: "",
    },
  });

  const addPlayerMutation = useMutation({
    mutationFn: async (data: AddPlayerFormData) => {
      const response = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message);
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/accounts"] });
      setSuccess(true);
      form.reset();
      toast({
        title: "Success",
        description: "Player account added successfully",
      });
      setTimeout(() => {
        setLocation("/games");
      }, 2000);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: AddPlayerFormData) => {
    addPlayerMutation.mutate(data);
  };

  const handleCancel = () => {
    setLocation("/games");
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Card className="shadow-lg border border-slate-200 p-8">
        <CardHeader>
          <CardTitle className="text-2xl font-bold text-slate-900">Add New Player Account</CardTitle>
          <p className="text-slate-600 mt-1">Create a new player account in the system</p>
        </CardHeader>

        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <Label htmlFor="accountName" className="block text-sm font-medium text-slate-700 mb-2">
                  Account Name *
                </Label>
                <Input
                  id="accountName"
                  placeholder="Enter account name"
                  {...form.register("accountName")}
                  className="w-full"
                />
                {form.formState.errors.accountName && (
                  <p className="text-sm text-red-600 mt-1">
                    {form.formState.errors.accountName.message}
                  </p>
                )}
              </div>
              
              <div>
                <Label htmlFor="accountAgent" className="block text-sm font-medium text-slate-700 mb-2">
                  Account Agent
                </Label>
                <Input
                  id="accountAgent"
                  placeholder="Enter agent"
                  {...form.register("accountAgent")}
                  className="w-full"
                />
                {form.formState.errors.accountAgent && (
                  <p className="text-sm text-red-600 mt-1">
                    {form.formState.errors.accountAgent.message}
                  </p>
                )}
              </div>
              
              <div>
                <Label htmlFor="currency" className="block text-sm font-medium text-slate-700 mb-2">
                  Currency *
                </Label>
                <Select onValueChange={(value) => form.setValue("currency", value)}>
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
                {form.formState.errors.currency && (
                  <p className="text-sm text-red-600 mt-1">
                    {form.formState.errors.currency.message}
                  </p>
                )}
              </div>
              
              <div>
                <Label htmlFor="gameProviderID" className="block text-sm font-medium text-slate-700 mb-2">
                  Game Provider ID
                </Label>
                <Input
                  id="gameProviderID"
                  placeholder="Enter provider ID"
                  {...form.register("gameProviderID")}
                  className="w-full"
                />
                {form.formState.errors.gameProviderID && (
                  <p className="text-sm text-red-600 mt-1">
                    {form.formState.errors.gameProviderID.message}
                  </p>
                )}
              </div>
              
              <div>
                <Label htmlFor="accountType" className="block text-sm font-medium text-slate-700 mb-2">
                  Account Type
                </Label>
                <Select onValueChange={(value) => form.setValue("accountType", value)}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select Account Type" />
                  </SelectTrigger>
                  <SelectContent>
                    {accountTypes.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.formState.errors.accountType && (
                  <p className="text-sm text-red-600 mt-1">
                    {form.formState.errors.accountType.message}
                  </p>
                )}
              </div>
              
              <div>
                <Label htmlFor="dc" className="block text-sm font-medium text-slate-700 mb-2">
                  Data Center
                </Label>
                <Select onValueChange={(value) => form.setValue("dc", value)}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select DC" />
                  </SelectTrigger>
                  <SelectContent>
                    {dataCenters.map((dc) => (
                      <SelectItem key={dc} value={dc}>
                        {dc}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.formState.errors.dc && (
                  <p className="text-sm text-red-600 mt-1">
                    {form.formState.errors.dc.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <Label htmlFor="playerID" className="block text-sm font-medium text-slate-700 mb-2">
                  Player ID
                </Label>
                <Input
                  id="playerID"
                  placeholder="Enter player ID"
                  {...form.register("playerID")}
                  className="w-full"
                />
                {form.formState.errors.playerID && (
                  <p className="text-sm text-red-600 mt-1">
                    {form.formState.errors.playerID.message}
                  </p>
                )}
              </div>
              
              <div>
                <Label htmlFor="agentID" className="block text-sm font-medium text-slate-700 mb-2">
                  Agent ID
                </Label>
                <Input
                  id="agentID"
                  placeholder="Enter agent ID"
                  {...form.register("agentID")}
                  className="w-full"
                />
                {form.formState.errors.agentID && (
                  <p className="text-sm text-red-600 mt-1">
                    {form.formState.errors.agentID.message}
                  </p>
                )}
              </div>
              
              <div>
                <Label htmlFor="networkID" className="block text-sm font-medium text-slate-700 mb-2">
                  Network ID
                </Label>
                <Input
                  id="networkID"
                  placeholder="Enter network ID"
                  {...form.register("networkID")}
                  className="w-full"
                />
                {form.formState.errors.networkID && (
                  <p className="text-sm text-red-600 mt-1">
                    {form.formState.errors.networkID.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <Label htmlFor="mgPlayerID" className="block text-sm font-medium text-slate-700 mb-2">
                  MG Player ID
                </Label>
                <Input
                  id="mgPlayerID"
                  placeholder="Enter MG player ID"
                  {...form.register("mgPlayerID")}
                  className="w-full"
                />
                {form.formState.errors.mgPlayerID && (
                  <p className="text-sm text-red-600 mt-1">
                    {form.formState.errors.mgPlayerID.message}
                  </p>
                )}
              </div>
              
              <div>
                <Label htmlFor="registeredCasinoID" className="block text-sm font-medium text-slate-700 mb-2">
                  Registered Casino ID
                </Label>
                <Input
                  id="registeredCasinoID"
                  placeholder="Enter casino ID"
                  {...form.register("registeredCasinoID")}
                  className="w-full"
                />
                {form.formState.errors.registeredCasinoID && (
                  <p className="text-sm text-red-600 mt-1">
                    {form.formState.errors.registeredCasinoID.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <Label htmlFor="accountAgentClient" className="block text-sm font-medium text-slate-700 mb-2">
                  Account Agent Client
                </Label>
                <Input
                  id="accountAgentClient"
                  placeholder="Enter agent client"
                  {...form.register("accountAgentClient")}
                  className="w-full"
                />
                {form.formState.errors.accountAgentClient && (
                  <p className="text-sm text-red-600 mt-1">
                    {form.formState.errors.accountAgentClient.message}
                  </p>
                )}
              </div>
              
              <div>
                <Label htmlFor="baseUrl" className="block text-sm font-medium text-slate-700 mb-2">
                  Base URL
                </Label>
                <Input
                  id="baseUrl"
                  type="url"
                  placeholder="Enter base URL"
                  {...form.register("baseUrl")}
                  className="w-full"
                />
                {form.formState.errors.baseUrl && (
                  <p className="text-sm text-red-600 mt-1">
                    {form.formState.errors.baseUrl.message}
                  </p>
                )}
              </div>
            </div>

            {success && (
              <Alert className="bg-green-50 border-green-200">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <AlertDescription className="text-green-800">
                  Player account added successfully! Redirecting to games page...
                </AlertDescription>
              </Alert>
            )}

            <div className="flex space-x-4">
              <Button 
                type="button" 
                variant="outline" 
                onClick={handleCancel}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                className="flex-1 bg-primary text-white hover:bg-primary/90"
                disabled={addPlayerMutation.isPending}
              >
                {addPlayerMutation.isPending ? (
                  "Adding..."
                ) : (
                  <>
                    <UserPlus className="w-4 h-4 mr-2" />
                    Add Player Account
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
