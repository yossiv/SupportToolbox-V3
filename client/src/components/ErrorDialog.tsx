import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertTriangle, X, RefreshCw, ExternalLink } from "lucide-react";

interface ErrorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  error: {
    title: string;
    message: string;
    code?: string;
    suggestions?: string[];
    canRetry?: boolean;
    needsSupport?: boolean;
  };
  onRetry?: () => void;
}

export function ErrorDialog({ open, onOpenChange, error, onRetry }: ErrorDialogProps) {
  const handleClose = () => {
    onOpenChange(false);
  };

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
    }
    handleClose();
  };

  const getErrorIcon = () => {
    return <AlertTriangle className="h-6 w-6 text-red-500" />;
  };

  const getSupportMessage = () => {
    if (error.needsSupport) {
      return (
        <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
          <p className="text-sm text-blue-800">
            <strong>Need help?</strong> Contact our support team with the error code above.
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <div className="flex items-center gap-3">
            {getErrorIcon()}
            <DialogTitle className="text-lg font-semibold text-gray-900">
              {error.title}
            </DialogTitle>
          </div>
          <DialogDescription className="text-gray-600 mt-2">
            {error.message}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {error.code && (
            <div className="bg-gray-50 rounded-lg p-3 border">
              <p className="text-sm text-gray-600">
                <strong>Error Code:</strong> {error.code}
              </p>
            </div>
          )}

          {error.suggestions && error.suggestions.length > 0 && (
            <div>
              <h4 className="font-medium text-gray-900 mb-2">Suggested Solutions:</h4>
              <ul className="space-y-2">
                {error.suggestions.map((suggestion, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm text-gray-700">
                    <span className="w-1.5 h-1.5 bg-blue-500 rounded-full mt-2 flex-shrink-0"></span>
                    {suggestion}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {getSupportMessage()}

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={handleClose}
              className="flex items-center gap-2"
            >
              <X className="h-4 w-4" />
              Close
            </Button>
            
            {error.canRetry && onRetry && (
              <Button
                onClick={handleRetry}
                className="flex items-center gap-2"
              >
                <RefreshCw className="h-4 w-4" />
                Try Again
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}