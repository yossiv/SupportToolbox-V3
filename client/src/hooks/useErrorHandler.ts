import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

interface ErrorDetails {
  title: string;
  message: string;
  code?: string;
  suggestions?: string[];
  canRetry?: boolean;
  needsSupport?: boolean;
  requestDetails?: {
    url: string;
    method: string;
    headers?: Record<string, string>;
    body?: any;
  };
  responseDetails?: {
    status: number;
    statusText: string;
    headers?: Record<string, string>;
    body?: any;
  };
}

interface ErrorHandlerOptions {
  showToast?: boolean;
  showDialog?: boolean;
  retryAction?: () => void;
}

export function useErrorHandler() {
  const { toast } = useToast();
  const [currentError, setCurrentError] = useState<ErrorDetails | null>(null);
  const [showErrorDialog, setShowErrorDialog] = useState(false);

  const parseError = (error: any): ErrorDetails => {
    // Handle different error types
    if (typeof error === 'string') {
      return {
        title: "Error",
        message: error,
        canRetry: false,
        needsSupport: false
      };
    }

    // Network/API errors
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      return {
        title: "Connection Error",
        message: "Unable to connect to the server. Please check your internet connection.",
        code: "NETWORK_ERROR",
        suggestions: [
          "Check your internet connection",
          "Try refreshing the page",
          "Contact support if the problem persists"
        ],
        canRetry: true,
        needsSupport: false,
        requestDetails: error.requestDetails,
        responseDetails: error.responseDetails
      };
    }

    // Authentication errors
    if (error.status === 401 || error.message?.includes('Unauthorized')) {
      return {
        title: "Authentication Required",
        message: "Your session has expired. Please log in again.",
        code: "AUTH_ERROR",
        suggestions: [
          "Click the login button to sign in again",
          "Clear your browser cache if issues persist"
        ],
        canRetry: false,
        needsSupport: false,
        requestDetails: error.requestDetails,
        responseDetails: error.responseDetails
      };
    }

    // Permission errors
    if (error.status === 403 || error.message?.includes('Forbidden')) {
      return {
        title: "Access Denied",
        message: "You don't have permission to perform this action.",
        code: "PERMISSION_ERROR",
        suggestions: [
          "Contact your administrator for access",
          "Verify you're using the correct account"
        ],
        canRetry: false,
        needsSupport: true,
        requestDetails: error.requestDetails,
        responseDetails: error.responseDetails
      };
    }

    // Validation errors
    if (error.status === 400 || error.message?.includes('validation')) {
      return {
        title: "Invalid Data",
        message: error.message || "The information provided is not valid.",
        code: "VALIDATION_ERROR",
        suggestions: [
          "Check all required fields are filled",
          "Verify the format of your data",
          "Review any highlighted errors"
        ],
        canRetry: false,
        needsSupport: false
      };
    }

    // Server errors
    if (error.status >= 500) {
      return {
        title: "Server Error",
        message: "Something went wrong on our end. We're working to fix it.",
        code: `SERVER_ERROR_${error.status}`,
        suggestions: [
          "Try again in a few minutes",
          "Refresh the page",
          "Contact support if the error persists"
        ],
        canRetry: true,
        needsSupport: true
      };
    }

    // Database constraint errors
    if (error.message?.includes('violates foreign key constraint') || 
        error.message?.includes('duplicate key')) {
      return {
        title: "Data Conflict",
        message: "This action conflicts with existing data in the system.",
        code: "CONSTRAINT_ERROR",
        suggestions: [
          "Check if the item is being used elsewhere",
          "Remove related items first",
          "Contact support for assistance"
        ],
        canRetry: false,
        needsSupport: true
      };
    }

    // File upload errors
    if (error.message?.includes('file') || error.message?.includes('upload')) {
      return {
        title: "File Upload Error",
        message: "There was a problem uploading your file.",
        code: "UPLOAD_ERROR",
        suggestions: [
          "Check the file size (must be under 10MB)",
          "Ensure the file format is supported",
          "Try uploading a different file"
        ],
        canRetry: true,
        needsSupport: false
      };
    }

    // Generic fallback
    return {
      title: "Unexpected Error",
      message: error.message || "An unexpected error occurred.",
      code: "UNKNOWN_ERROR",
      suggestions: [
        "Try refreshing the page",
        "Clear your browser cache",
        "Contact support with the error code"
      ],
      canRetry: true,
      needsSupport: true,
      requestDetails: error.requestDetails,
      responseDetails: error.responseDetails
    };
  };

  const handleError = (error: any, options: ErrorHandlerOptions = {}) => {
    const errorDetails = parseError(error);
    
    console.error('Error handled:', error, errorDetails);

    // Show toast notification by default
    if (options.showToast !== false) {
      toast({
        title: errorDetails.title,
        description: errorDetails.message,
        variant: "destructive",
      });
    }

    // Show detailed dialog if requested
    if (options.showDialog) {
      setCurrentError({
        ...errorDetails,
        canRetry: errorDetails.canRetry && !!options.retryAction
      });
      setShowErrorDialog(true);
    }
  };

  const retryCurrentAction = () => {
    setShowErrorDialog(false);
    setCurrentError(null);
  };

  return {
    handleError,
    currentError,
    showErrorDialog,
    setShowErrorDialog,
    retryCurrentAction
  };
}