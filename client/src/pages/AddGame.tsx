import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { insertGameSchema } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useLocation } from "wouter";
import { Plus, CheckCircle, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { z } from "zod";

type AddGameFormData = z.infer<typeof insertGameSchema>;

export default function AddGame() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [success, setSuccess] = useState(false);

  const { data: gameProviders } = useQuery({
    queryKey: ["/api/game-providers"],
  });

  const form = useForm<AddGameFormData>({
    resolver: zodResolver(insertGameSchema),
    defaultValues: {
      gameName: "",
      gameCode: "",
      provider: "",
    },
  });

  const addGameMutation = useMutation({
    mutationFn: async (data: AddGameFormData) => {
      const response = await fetch("/api/games", {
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
      queryClient.invalidateQueries({ queryKey: ["/api/games"] });
      setSuccess(true);
      form.reset();
      toast({
        title: "Success",
        description: "Game added successfully",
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

  const onSubmit = (data: AddGameFormData) => {
    addGameMutation.mutate(data);
  };

  const handleCancel = () => {
    setLocation("/games");
  };

  // Filter out "All" provider as it's not a real provider for creating games
  const filteredProviders = gameProviders?.filter((provider: any) => provider.code !== "All") || [];

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Card className="shadow-lg border border-slate-200 p-8">
        <CardHeader>
          <CardTitle className="text-2xl font-bold text-slate-900">Add New Game</CardTitle>
          <p className="text-slate-600 mt-1">Create a new game entry in the system</p>
        </CardHeader>

        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div>
              <Label htmlFor="gameName" className="block text-sm font-medium text-slate-700 mb-2">
                Game Name
              </Label>
              <Input
                id="gameName"
                placeholder="Enter game name"
                {...form.register("gameName")}
                className="w-full"
              />
              {form.formState.errors.gameName && (
                <p className="text-sm text-red-600 mt-1">
                  {form.formState.errors.gameName.message}
                </p>
              )}
            </div>
            
            <div>
              <Label htmlFor="gameCode" className="block text-sm font-medium text-slate-700 mb-2">
                Game Code
              </Label>
              <Input
                id="gameCode"
                placeholder="Enter unique game code"
                {...form.register("gameCode")}
                className="w-full"
              />
              {form.formState.errors.gameCode && (
                <p className="text-sm text-red-600 mt-1">
                  {form.formState.errors.gameCode.message}
                </p>
              )}
            </div>
            
            <div>
              <Label htmlFor="provider" className="block text-sm font-medium text-slate-700 mb-2">
                Provider
              </Label>
              <Select onValueChange={(value) => form.setValue("provider", value)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select Provider" />
                </SelectTrigger>
                <SelectContent>
                  {filteredProviders.map((provider: any) => (
                    <SelectItem key={provider.id} value={provider.code}>
                      {provider.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.formState.errors.provider && (
                <p className="text-sm text-red-600 mt-1">
                  {form.formState.errors.provider.message}
                </p>
              )}
            </div>

            {success && (
              <Alert className="bg-green-50 border-green-200">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <AlertDescription className="text-green-800">
                  Game added successfully! Redirecting to games page...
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
                disabled={addGameMutation.isPending}
              >
                {addGameMutation.isPending ? (
                  "Adding..."
                ) : (
                  <>
                    <Plus className="w-4 h-4 mr-2" />
                    Add Game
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
