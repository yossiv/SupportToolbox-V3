// Debug console utility for capturing API interactions
interface DebugData {
  action: string;
  method: string;
  url: string;
  requestHeaders?: Record<string, string>;
  requestBody?: any;
  responseStatus: number;
  responseHeaders?: Record<string, string>;
  responseBody: any;
  correlationId?: string;
  error?: string;
}

export function emitDebugEvent(data: DebugData) {
  const debugEntry = {
    id: `debug_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    timestamp: new Date(),
    ...data
  };

  // Emit custom event that the debug console will listen to
  window.dispatchEvent(new CustomEvent('debug-console', { detail: debugEntry }));
}

// Enhanced fetch wrapper that captures debug information
export async function debugFetch(
  url: string, 
  options: RequestInit = {},
  action: string = 'API Call'
): Promise<Response> {
  const startTime = Date.now();
  
  try {
    const response = await fetch(url, options);
    const responseText = await response.clone().text();
    let responseBody;
    
    try {
      responseBody = JSON.parse(responseText);
    } catch {
      responseBody = responseText;
    }

    // Emit debug event
    emitDebugEvent({
      action,
      method: options.method || 'GET',
      url,
      requestHeaders: options.headers as Record<string, string> || {},
      requestBody: options.body ? JSON.parse(options.body as string) : undefined,
      responseStatus: response.status,
      responseHeaders: Object.fromEntries(response.headers.entries()),
      responseBody,
      correlationId: `req_${startTime}`
    });

    return response;
  } catch (error) {
    // Emit debug event for errors
    emitDebugEvent({
      action,
      method: options.method || 'GET',
      url,
      requestHeaders: options.headers as Record<string, string> || {},
      requestBody: options.body ? JSON.parse(options.body as string) : undefined,
      responseStatus: 0,
      responseBody: null,
      error: error instanceof Error ? error.message : String(error),
      correlationId: `req_${startTime}`
    });

    throw error;
  }
}