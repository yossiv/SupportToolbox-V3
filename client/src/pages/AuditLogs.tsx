import AuditLog from "./AuditLog";

export default function AuditLogs() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="container max-w-7xl mx-auto py-8 px-4 lg:px-8" data-testid="audit-logs-page">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900" data-testid="page-title">Audit Logs</h1>
          <p className="text-slate-600 mt-2" data-testid="page-description">
            View and analyze system activity and user actions
          </p>
        </div>
        
        <AuditLog />
      </div>
    </div>
  );
}
