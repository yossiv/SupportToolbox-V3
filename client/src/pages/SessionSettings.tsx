import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { Clock } from "lucide-react";

export default function SessionSettings() {
  const { toast } = useToast();
  const [sessionTimeout, setSessionTimeout] = useState<number>(30);

  const { data: settings, isLoading } = useQuery<{ sessionTimeout: number }>({
    queryKey: ["/api/admin/session-settings"],
  });

  useEffect(() => {
    if (settings) {
      setSessionTimeout(settings.sessionTimeout || 30);
    }
  }, [settings]);

  const updateSettingsMutation = useMutation({
    mutationFn: async (data: { sessionTimeout: number }) => {
      const response = await fetch("/api/admin/session-settings", {
        method: "PUT",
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
      queryClient.invalidateQueries({ queryKey: ["/api/admin/session-settings"] });
      toast({
        title: "Success",
        description: "Session settings updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    updateSettingsMutation.mutate({ sessionTimeout });
  };

  const timeoutOptions = [
    { value: 5, label: "5 minutes" },
    { value: 10, label: "10 minutes" },
    { value: 15, label: "15 minutes" },
    { value: 30, label: "30 minutes" },
    { value: 60, label: "60 minutes" },
  ];

  if (isLoading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Session Settings</h2>
        <p className="text-slate-600">Configure session timeout for user inactivity</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Idle Session Timeout
          </CardTitle>
          <CardDescription>
            Set how long users can remain inactive before being automatically logged out
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="timeout">Session Timeout Duration</Label>
            <Select
              value={sessionTimeout.toString()}
              onValueChange={(value) => setSessionTimeout(parseInt(value))}
            >
              <SelectTrigger id="timeout" className="w-[200px]">
                <SelectValue placeholder="Select timeout" />
              </SelectTrigger>
              <SelectContent>
                {timeoutOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value.toString()}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-slate-500">
              Users will be logged out after {sessionTimeout} minutes of inactivity
            </p>
          </div>

          <div className="pt-4">
            <Button
              onClick={handleSave}
              disabled={updateSettingsMutation.isPending}
            >
              {updateSettingsMutation.isPending ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
