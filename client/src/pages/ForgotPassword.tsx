import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Link } from "wouter";
import { Mail, AlertCircle, CheckCircle } from "lucide-react";
import { z } from "zod";

const forgotPasswordSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
});

type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPassword() {
  const [step, setStep] = useState<"request" | "success">("request");
  const [error, setError] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [resetData, setResetData] = useState<{ resetToken?: string; resetUrl?: string } | null>(null);

  const forgotForm = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const onSubmitForgot = async (data: ForgotPasswordFormData) => {
    setIsLoading(true);
    setError("");
    
    try {
      const response = await fetch("/api/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });

      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.message);
      }

      // Store reset data if provided (fallback when email fails)
      if (result.resetToken || result.resetUrl) {
        setResetData({
          resetToken: result.resetToken,
          resetUrl: result.resetUrl
        });
      }

      setStep("success");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };



  if (step === "success") {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CheckCircle className="text-green-500 text-4xl mb-4 mx-auto" />
            <CardTitle className="text-2xl font-bold text-slate-900">Request Submitted</CardTitle>
            <p className="text-slate-600 mt-2">Check your email for reset instructions</p>
          </CardHeader>
          <CardContent>
            <div className="text-center">
              {resetData?.resetToken ? (
                <div className="space-y-4">
                  <p className="text-slate-600 mb-4">
                    Email delivery is currently unavailable. Use the information below to reset your password:
                  </p>
                  <div className="bg-slate-50 p-4 rounded-lg border">
                    <p className="text-sm text-slate-600 mb-2">Reset Token:</p>
                    <code className="bg-slate-100 px-2 py-1 rounded text-sm break-all">
                      {resetData.resetToken}
                    </code>
                  </div>
                  {resetData.resetUrl && (
                    <div className="mt-4">
                      <Link href={resetData.resetUrl}>
                        <Button className="w-full bg-primary text-white hover:bg-primary/90 mb-3">
                          Reset Password Now
                        </Button>
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-slate-600 mb-6">
                  If an account exists with that email address, you will receive password reset instructions within a few minutes. Please check your email and follow the instructions to reset your password.
                </p>
              )}
              <Link href="/login">
                <Button variant="outline" className="w-full">
                  Return to Login
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }



  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <Mail className="text-primary text-4xl mb-4 mx-auto" />
          <CardTitle className="text-2xl font-bold text-slate-900">Forgot Password</CardTitle>
          <p className="text-slate-600 mt-2">Enter your email to reset your password</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={forgotForm.handleSubmit(onSubmitForgot)} className="space-y-6">
            <div>
              <Label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-2">
                Email Address
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="Enter your email address"
                {...forgotForm.register("email")}
                className="w-full"
              />
              {forgotForm.formState.errors.email && (
                <p className="text-sm text-red-600 mt-1">
                  {forgotForm.formState.errors.email.message}
                </p>
              )}
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Button 
              type="submit" 
              className="w-full bg-primary text-white hover:bg-primary/90"
              disabled={isLoading}
            >
              {isLoading ? "Sending Instructions..." : "Send Reset Instructions"}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <Link href="/login">
              <Button variant="ghost" className="text-slate-600 hover:text-slate-800">
                Back to Login
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}