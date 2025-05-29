import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Filter, ChevronLeft, ChevronRight } from "lucide-react";

export default function AuditLog() {
  const [filters, setFilters] = useState({
    actionType: "all",
    entityType: "all",
    userEmail: "",
    limit: 10,
    offset: 0,
  });

  const { data: auditData, isLoading } = useQuery({
    queryKey: ["/api/audit-logs", filters.actionType, filters.entityType, filters.userEmail, filters.limit, filters.offset],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.actionType && filters.actionType !== "all") params.set("actionType", filters.actionType);
      if (filters.entityType && filters.entityType !== "all") params.set("entityType", filters.entityType);
      if (filters.userEmail) params.set("userEmail", filters.userEmail);
      params.set("limit", filters.limit.toString());
      params.set("offset", filters.offset.toString());

      const response = await fetch(`/api/audit-logs?${params}`, {
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to fetch audit logs");
      }

      return response.json();
    },
  });

  const applyFilters = () => {
    setFilters(prev => ({ ...prev, offset: 0 }));
  };

  const nextPage = () => {
    setFilters(prev => ({ ...prev, offset: prev.offset + prev.limit }));
  };

  const previousPage = () => {
    setFilters(prev => ({ ...prev, offset: Math.max(0, prev.offset - prev.limit) }));
  };

  const getActionBadgeColor = (action: string) => {
    switch (action) {
      case "CREATE": return "bg-green-100 text-green-800";
      case "UPDATE": return "bg-blue-100 text-blue-800";
      case "DELETE": return "bg-red-100 text-red-800";
      case "LOGIN": return "bg-purple-100 text-purple-800";
      case "LOGOUT": return "bg-gray-100 text-gray-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  if (isLoading) {
    return <div>Loading...</div>;
  }

  const logs = auditData?.logs || [];
  const total = auditData?.total || 0;
  const currentPage = Math.floor(filters.offset / filters.limit) + 1;
  const totalPages = Math.ceil(total / filters.limit);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Card className="shadow-lg border border-slate-200 p-8">
        <CardHeader>
          <CardTitle className="text-2xl font-bold text-slate-900">Audit Log</CardTitle>
          <p className="text-slate-600 mt-1">View all system activities and changes</p>
        </CardHeader>

        <CardContent>
          {/* Filters */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div>
              <Label className="block text-sm font-medium text-slate-700 mb-2">Action Type</Label>
              <Select value={filters.actionType} onValueChange={(value) => setFilters(prev => ({ ...prev, actionType: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="All Actions" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  <SelectItem value="CREATE">Create</SelectItem>
                  <SelectItem value="UPDATE">Update</SelectItem>
                  <SelectItem value="DELETE">Delete</SelectItem>
                  <SelectItem value="LOGIN">Login</SelectItem>
                  <SelectItem value="LOGOUT">Logout</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="block text-sm font-medium text-slate-700 mb-2">Entity Type</Label>
              <Select value={filters.entityType} onValueChange={(value) => setFilters(prev => ({ ...prev, entityType: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="All Entities" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Entities</SelectItem>
                  <SelectItem value="User">User</SelectItem>
                  <SelectItem value="Game">Game</SelectItem>
                  <SelectItem value="Account">Account</SelectItem>
                  <SelectItem value="Transaction">Transaction</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="block text-sm font-medium text-slate-700 mb-2">User Email</Label>
              <Input
                placeholder="Filter by user..."
                value={filters.userEmail}
                onChange={(e) => setFilters(prev => ({ ...prev, userEmail: e.target.value }))}
              />
            </div>

            <div className="flex items-end">
              <Button onClick={applyFilters} className="bg-primary text-white hover:bg-primary/90">
                <Filter className="w-4 h-4 mr-2" />
                Apply Filters
              </Button>
            </div>
          </div>

          {/* Audit Log Table */}
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log: any) => (
                  <TableRow key={log.id} className="hover:bg-slate-50">
                    <TableCell className="text-slate-600 text-sm">
                      {formatTimestamp(log.timestamp)}
                    </TableCell>
                    <TableCell>
                      <Badge className={getActionBadgeColor(log.actionType)}>
                        {log.actionType}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-slate-600">{log.entityType}</TableCell>
                    <TableCell className="text-slate-600">{log.userEmail}</TableCell>
                    <TableCell className="text-slate-600 max-w-xs truncate" title={log.details}>
                      {log.details}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="flex justify-between items-center mt-6">
            <div className="text-sm text-slate-600">
              Showing {filters.offset + 1}-{Math.min(filters.offset + filters.limit, total)} of {total} entries
            </div>
            <div className="flex space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={previousPage}
                disabled={filters.offset === 0}
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Previous
              </Button>
              
              <div className="flex items-center px-3 py-1 text-sm">
                Page {currentPage} of {totalPages}
              </div>
              
              <Button
                variant="outline"
                size="sm"
                onClick={nextPage}
                disabled={filters.offset + filters.limit >= total}
              >
                Next
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
