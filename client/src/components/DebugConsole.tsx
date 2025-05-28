import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronUp, Terminal, Trash2, Copy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface DebugEntry {
  id: string;
  timestamp: Date;
  action: string;
  method: string;
  url: string;
  requestHeaders: Record<string, string>;
  requestBody?: any;
  responseStatus: number;
  responseHeaders: Record<string, string>;
  responseBody: any;
  correlationId?: string;
  error?: string;
}

interface DebugConsoleProps {
  isVisible: boolean;
  onToggle: () => void;
}

export function DebugConsole({ isVisible, onToggle }: DebugConsoleProps) {
  const { toast } = useToast();
  const [entries, setEntries] = useState<DebugEntry[]>([]);
  const [expandedEntry, setExpandedEntry] = useState<string | null>(null);

  // Listen for debug events from the window
  useEffect(() => {
    const handleDebugEvent = (event: CustomEvent) => {
      const debugData = event.detail as DebugEntry;
      setEntries(prev => [debugData, ...prev].slice(0, 50)); // Keep last 50 entries
    };

    window.addEventListener('debug-console' as any, handleDebugEvent);
    return () => window.removeEventListener('debug-console' as any, handleDebugEvent);
  }, []);

  const clearEntries = () => {
    setEntries([]);
    toast({
      title: "Debug Console Cleared",
      description: "All debug entries have been cleared",
    });
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Copied",
        description: "Content copied to clipboard",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy to clipboard",
        variant: "destructive",
      });
    }
  };

  const formatJson = (obj: any) => {
    if (!obj) return "N/A";
    return JSON.stringify(obj, null, 2);
  };

  const getStatusColor = (status: number) => {
    if (status >= 200 && status < 300) return "bg-green-100 text-green-800";
    if (status >= 400 && status < 500) return "bg-yellow-100 text-yellow-800";
    if (status >= 500) return "bg-red-100 text-red-800";
    return "bg-gray-100 text-gray-800";
  };

  const maskSensitiveHeaders = (headers: Record<string, string>) => {
    const masked = { ...headers };
    Object.keys(masked).forEach(key => {
      if (key.toLowerCase().includes('authorization') || key.toLowerCase().includes('token')) {
        masked[key] = masked[key].substring(0, 10) + '***MASKED***';
      }
    });
    return masked;
  };

  if (!isVisible) {
    return (
      <div className="fixed bottom-4 right-4 z-50">
        <Button
          onClick={onToggle}
          className="bg-slate-800 text-white hover:bg-slate-700 shadow-lg"
          size="sm"
        >
          <Terminal className="w-4 h-4 mr-2" />
          Debug Console
        </Button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-0 right-0 w-full max-w-4xl h-96 bg-white border-t border-l border-slate-200 shadow-2xl z-50">
      <Card className="h-full border-0 rounded-none">
        <CardHeader className="flex flex-row items-center justify-between bg-slate-50 py-3">
          <CardTitle className="text-lg font-semibold flex items-center">
            <Terminal className="w-5 h-5 mr-2" />
            Debug Console
            {entries.length > 0 && (
              <Badge variant="secondary" className="ml-2">
                {entries.length}
              </Badge>
            )}
          </CardTitle>
          <div className="flex items-center space-x-2">
            <Button variant="outline" size="sm" onClick={clearEntries}>
              <Trash2 className="w-4 h-4 mr-1" />
              Clear
            </Button>
            <Button variant="outline" size="sm" onClick={onToggle}>
              <ChevronDown className="w-4 h-4" />
              Hide
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0 h-full">
          <ScrollArea className="h-80">
            {entries.length === 0 ? (
              <div className="flex items-center justify-center h-full text-slate-500">
                <div className="text-center">
                  <Terminal className="w-8 h-8 mx-auto mb-2 text-slate-400" />
                  <p>No debug entries yet</p>
                  <p className="text-sm">API requests will appear here</p>
                </div>
              </div>
            ) : (
              <div className="space-y-2 p-4">
                {entries.map((entry) => (
                  <Collapsible
                    key={entry.id}
                    open={expandedEntry === entry.id}
                    onOpenChange={(open) => setExpandedEntry(open ? entry.id : null)}
                  >
                    <CollapsibleTrigger asChild>
                      <div className="flex items-center justify-between p-3 bg-slate-50 hover:bg-slate-100 cursor-pointer rounded-lg border">
                        <div className="flex items-center space-x-3">
                          <Badge className={getStatusColor(entry.responseStatus)}>
                            {entry.responseStatus}
                          </Badge>
                          <span className="font-mono text-sm text-slate-600">
                            {entry.method}
                          </span>
                          <span className="font-medium">{entry.action}</span>
                          <span className="text-xs text-slate-500">
                            {entry.timestamp.toLocaleTimeString()}
                          </span>
                        </div>
                        {expandedEntry === entry.id ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </div>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="mt-2 p-4 bg-slate-900 text-green-400 rounded-lg font-mono text-xs space-y-3">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-blue-400 font-semibold">Request URL:</span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => copyToClipboard(entry.url)}
                              className="text-green-400 hover:text-green-300"
                            >
                              <Copy className="w-3 h-3" />
                            </Button>
                          </div>
                          <div className="bg-slate-800 p-2 rounded">{entry.url}</div>
                        </div>

                        {entry.requestHeaders && Object.keys(entry.requestHeaders).length > 0 && (
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-blue-400 font-semibold">Request Headers:</span>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => copyToClipboard(formatJson(maskSensitiveHeaders(entry.requestHeaders)))}
                                className="text-green-400 hover:text-green-300"
                              >
                                <Copy className="w-3 h-3" />
                              </Button>
                            </div>
                            <div className="bg-slate-800 p-2 rounded whitespace-pre-wrap">
                              {formatJson(maskSensitiveHeaders(entry.requestHeaders))}
                            </div>
                          </div>
                        )}

                        {entry.requestBody && (
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-blue-400 font-semibold">Request Body:</span>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => copyToClipboard(formatJson(entry.requestBody))}
                                className="text-green-400 hover:text-green-300"
                              >
                                <Copy className="w-3 h-3" />
                              </Button>
                            </div>
                            <div className="bg-slate-800 p-2 rounded whitespace-pre-wrap">
                              {formatJson(entry.requestBody)}
                            </div>
                          </div>
                        )}

                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-yellow-400 font-semibold">Response Status:</span>
                          </div>
                          <div className="bg-slate-800 p-2 rounded">{entry.responseStatus}</div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-yellow-400 font-semibold">Response Body:</span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => copyToClipboard(formatJson(entry.responseBody))}
                              className="text-green-400 hover:text-green-300"
                            >
                              <Copy className="w-3 h-3" />
                            </Button>
                          </div>
                          <div className="bg-slate-800 p-2 rounded whitespace-pre-wrap max-h-32 overflow-y-auto">
                            {formatJson(entry.responseBody)}
                          </div>
                        </div>

                        {entry.correlationId && (
                          <div>
                            <span className="text-purple-400 font-semibold">Correlation ID:</span>
                            <div className="bg-slate-800 p-2 rounded">{entry.correlationId}</div>
                          </div>
                        )}

                        {entry.error && (
                          <div>
                            <span className="text-red-400 font-semibold">Error:</span>
                            <div className="bg-slate-800 p-2 rounded text-red-300">{entry.error}</div>
                          </div>
                        )}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                ))}
              </div>
            )}
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}