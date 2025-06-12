import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { AlertTriangle, X, RefreshCw, ExternalLink, ChevronDown, ChevronUp, Eye } from "lucide-react";
import { useState } from "react";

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
  };
  onRetry?: () => void;
}

export function ErrorDialog({ open, onOpenChange, error, onRetry }: ErrorDialogProps) {
  const [showDebugDetails, setShowDebugDetails] = useState(false);
  
  // Debug logging to see if technical details are available
  console.log('ErrorDialog - error object:', error);
  console.log('ErrorDialog - has requestDetails:', !!error.requestDetails);
  console.log('ErrorDialog - has responseDetails:', !!error.responseDetails);
  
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

          {(error.requestDetails || error.responseDetails) && (
            <Collapsible open={showDebugDetails} onOpenChange={setShowDebugDetails}>
              <CollapsibleTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="sm"
                  className="w-full justify-between text-sm"
                >
                  <span className="flex items-center gap-2">
                    <Eye className="h-4 w-4" />
                    View Technical Details
                  </span>
                  {showDebugDetails ? 
                    <ChevronUp className="h-4 w-4" /> : 
                    <ChevronDown className="h-4 w-4" />
                  }
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="space-y-3 mt-3">
                {error.requestDetails && (
                  <div className="bg-slate-50 rounded-lg p-3 border">
                    <h5 className="font-medium text-sm text-slate-700 mb-2">Request Details</h5>
                    <div className="space-y-2 text-xs">
                      <div><strong>URL:</strong> {error.requestDetails.url}</div>
                      <div><strong>Method:</strong> {error.requestDetails.method}</div>
                      {error.requestDetails.headers && (
                        <div>
                          <strong>Headers:</strong>
                          <pre className="mt-1 bg-white p-2 rounded border text-xs overflow-x-auto">
                            {JSON.stringify(error.requestDetails.headers, null, 2)}
                          </pre>
                        </div>
                      )}
                      {error.requestDetails.body && (
                        <div>
                          <strong>Body:</strong>
                          <pre className="mt-1 bg-white p-2 rounded border text-xs overflow-x-auto">
                            {typeof error.requestDetails.body === 'string' 
                              ? error.requestDetails.body 
                              : JSON.stringify(error.requestDetails.body, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                
                {error.responseDetails && (
                  <div className="bg-red-50 rounded-lg p-3 border border-red-200">
                    <h5 className="font-medium text-sm text-red-700 mb-2">Response Details</h5>
                    <div className="space-y-2 text-xs">
                      <div><strong>Status:</strong> {error.responseDetails.status} {error.responseDetails.statusText}</div>
                      {error.responseDetails.headers && (
                        <div>
                          <strong>Headers:</strong>
                          <pre className="mt-1 bg-white p-2 rounded border text-xs overflow-x-auto">
                            {JSON.stringify(error.responseDetails.headers, null, 2)}
                          </pre>
                        </div>
                      )}
                      {error.responseDetails.body && (
                        <div>
                          <strong>Body:</strong>
                          <pre className="mt-1 bg-white p-2 rounded border text-xs overflow-x-auto">
                            {typeof error.responseDetails.body === 'string' 
                              ? error.responseDetails.body 
                              : JSON.stringify(error.responseDetails.body, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </CollapsibleContent>
            </Collapsible>
          )}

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