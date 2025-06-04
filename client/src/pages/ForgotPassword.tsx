import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Link } from "wouter";
import { Mail, AlertCircle, CheckCircle, ArrowLeft } from "lucide-react";
import { z } from "zod";

const forgotPasswordSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
});

const resetPasswordSchema = z.object({
  newPassword: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;
type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;

export default function ForgotPassword() {
  const [step, setStep] = useState<"request" | "reset" | "success">("request");
  const [error, setError] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [resetData, setResetData] = useState<{ email: string; resetToken: string } | null>(null);

  const forgotForm = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const resetForm = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      newPassword: "",
      confirmPassword: "",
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

      // For demo purposes, we receive the reset token directly
      // In production, this would be sent via email
      if (result.resetToken) {
        setResetData({ email: result.email, resetToken: result.resetToken });
        setStep("reset");
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmitReset = async (data: ResetPasswordFormData) => {
    if (!resetData) return;
    
    setIsLoading(true);
    setError("");
    
    try {
      const response = await fetch("/api/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email: resetData.email,
          resetToken: resetData.resetToken,
          newPassword: data.newPassword,
        }),
      });

      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.message);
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
            <CardTitle className="text-2xl font-bold text-slate-900">Password Reset Successful</CardTitle>
            <p className="text-slate-600 mt-2">Your password has been updated successfully</p>
          </CardHeader>
          <CardContent>
            <div className="text-center">
              <p className="text-slate-600 mb-6">
                You can now log in with your new password.
              </p>
              <Link href="/login">
                <Button className="w-full bg-primary text-white hover:bg-primary/90">
                  Return to Login
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (step === "reset") {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <Mail className="text-primary text-4xl mb-4 mx-auto" />
            <CardTitle className="text-2xl font-bold text-slate-900">Reset Your Password</CardTitle>
            <p className="text-slate-600 mt-2">Enter your new password below</p>
            {resetData && (
              <p className="text-sm text-slate-500 mt-2">
                Reset token: <code className="bg-slate-100 px-2 py-1 rounded">{resetData.resetToken}</code>
              </p>
            )}
          </CardHeader>
          <CardContent>
            <form onSubmit={resetForm.handleSubmit(onSubmitReset)} className="space-y-6">
              <div>
                <Label htmlFor="newPassword" className="block text-sm font-medium text-slate-700 mb-2">
                  New Password
                </Label>
                <Input
                  id="newPassword"
                  type="password"
                  placeholder="Enter new password (min 8 characters)"
                  {...resetForm.register("newPassword")}
                  className="w-full"
                />
                {resetForm.formState.errors.newPassword && (
                  <p className="text-sm text-red-600 mt-1">
                    {resetForm.formState.errors.newPassword.message}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="confirmPassword" className="block text-sm font-medium text-slate-700 mb-2">
                  Confirm New Password
                </Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder="Confirm new password"
                  {...resetForm.register("confirmPassword")}
                  className="w-full"
                />
                {resetForm.formState.errors.confirmPassword && (
                  <p className="text-sm text-red-600 mt-1">
                    {resetForm.formState.errors.confirmPassword.message}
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
                {isLoading ? "Resetting Password..." : "Reset Password"}
              </Button>
            </form>

            <div className="mt-6 text-center">
              <Button 
                variant="ghost" 
                onClick={() => setStep("request")}
                className="text-slate-600 hover:text-slate-800"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Email Entry
              </Button>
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
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Login
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}