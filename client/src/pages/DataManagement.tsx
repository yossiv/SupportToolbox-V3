import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { Upload, Plus, Edit, Trash2, Download, Database } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { ConfirmationModal } from "@/components/ConfirmationModal";

interface DataEntity {
  id: number;
  [key: string]: any;
}

interface EntityConfig {
  name: string;
  endpoint: string;
  displayName: string;
  fields: {
    key: string;
    label: string;
    type: 'text' | 'select' | 'number';
    required?: boolean;
    options?: { value: string; label: string; }[];
  }[];
}

const entityConfigs: EntityConfig[] = [
  {
    name: 'languages',
    endpoint: '/api/data/languages',
    displayName: 'Languages',
    fields: [
      { key: 'code', label: 'Language Code', type: 'text', required: true },
      { key: 'name', label: 'Language Name', type: 'text', required: true }
    ]
  },
  {
    name: 'currencies',
    endpoint: '/api/data/currencies',
    displayName: 'Currencies',
    fields: [
      { key: 'isoCode', label: 'ISO Code', type: 'text', required: true },
      { key: 'name', label: 'Currency Name', type: 'text', required: true }
    ]
  },
  {
    name: 'gameProviders',
    endpoint: '/api/data/game-providers',
    displayName: 'Game Providers',
    fields: [
      { key: 'code', label: 'Provider Code', type: 'text', required: true },
      { key: 'name', label: 'Provider Name', type: 'text', required: true }
    ]
  },
  {
    name: 'platforms',
    endpoint: '/api/data/platforms',
    displayName: 'Platforms',
    fields: [
      { key: 'code', label: 'Platform Code', type: 'text', required: true },
      { key: 'name', label: 'Platform Name', type: 'text', required: true }
    ]
  },
  {
    name: 'endpoints',
    endpoint: '/api/data/endpoints',
    displayName: 'Endpoints',
    fields: [
      { key: 'description', label: 'Description', type: 'text', required: true },
      { key: 'providerId', label: 'Provider ID', type: 'number', required: true },
      { key: 'dataCenter', label: 'Data Center', type: 'select', required: true, options: [
        { value: 'JPP2', label: 'JPP2' },
        { value: 'JPP3', label: 'JPP3' }
      ]}
    ]
  },
  {
    name: 'contentTypes',
    endpoint: '/api/data/content-types',
    displayName: 'Content Types',
    fields: [
      { key: 'name', label: 'Content Type Name', type: 'text', required: true }
    ]
  },
  {
    name: 'games',
    endpoint: '/api/data/games',
    displayName: 'Games',
    fields: [
      { key: 'gameName', label: 'Game Name', type: 'text', required: true },
      { key: 'gameCode', label: 'Game Code', type: 'text', required: true },
      { key: 'provider', label: 'Provider', type: 'text', required: true }
    ]
  },
  {
    name: 'accounts',
    endpoint: '/api/data/accounts',
    displayName: 'Player Accounts',
    fields: [
      { key: 'accountName', label: 'Account Name', type: 'text', required: true },
      { key: 'accountAgent', label: 'Account Agent', type: 'text' },
      { key: 'accountAgentClient', label: 'Account Agent Client', type: 'text' },
      { key: 'currency', label: 'Currency', type: 'text', required: true },
      { key: 'endpointId', label: 'Endpoint', type: 'select', options: [] },
      { key: 'dataCenter', label: 'Data Center', type: 'select', options: [
        { value: 'JPP2', label: 'JPP2' },
        { value: 'JPP3', label: 'JPP3' }
      ] },
      { key: 'gameProviderID', label: 'Game Provider ID', type: 'text' },
      { key: 'accountType', label: 'Account Type', type: 'text' },
      { key: 'dc', label: 'DC (Legacy)', type: 'text' },
      { key: 'mgPlayerID', label: 'MG Player ID', type: 'text' },
      { key: 'registeredCasinoID', label: 'Registered Casino ID', type: 'text' },
      { key: 'networkID', label: 'Network ID', type: 'text' },
      { key: 'baseUrl', label: 'Base URL', type: 'text' },
      { key: 'playerID', label: 'Player ID', type: 'text' },
      { key: 'agentID', label: 'Agent ID', type: 'text' }
    ]
  }
];

export default function DataManagement() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('languages');
  const [editingItem, setEditingItem] = useState<DataEntity | null>(null);
  const [deleteItem, setDeleteItem] = useState<DataEntity | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [bulkImportFile, setBulkImportFile] = useState<File | null>(null);
  const [importProgress, setImportProgress] = useState<string>('');
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  
  // Cascading view state
  const [showCascadeView, setShowCascadeView] = useState(false);
  const [selectedDataCenter, setSelectedDataCenter] = useState<string>("");
  const [selectedProvider, setSelectedProvider] = useState<string>("");
  const [selectedEndpoint, setSelectedEndpoint] = useState<string>("");

  // Fetch providers for cascade view and endpoint dropdowns
  const { data: providers } = useQuery({
    queryKey: ["/api/data/game-providers"],
    enabled: showCascadeView || activeTab === 'endpoints',
  });

  // Fetch all endpoints for account dropdowns
  const { data: allEndpoints } = useQuery({
    queryKey: ["/api/data/endpoints"],
    enabled: activeTab === 'accounts',
  });

  // Get current config and populate dynamic options
  const currentConfig = entityConfigs.find(config => config.name === activeTab)!;
  
  // Update field options dynamically for endpoint dropdowns only
  if (currentConfig && activeTab === 'accounts') {
    const endpointField = currentConfig.fields.find(f => f.key === 'endpointId');
    if (endpointField && allEndpoints) {
      endpointField.options = allEndpoints.map((e: any) => ({
        value: e.id.toString(),
        label: e.description
      }));
    }
  }

  // Fetch data for current entity
  const { data: entityData, isLoading } = useQuery({
    queryKey: [currentConfig.endpoint],
    queryFn: async () => {
      const response = await fetch(currentConfig.endpoint, {
        credentials: "include",
      });
      if (!response.ok) throw new Error('Failed to fetch data');
      return response.json();
    },
  });

  // Fetch endpoints for selected provider and data center
  const { data: endpoints } = useQuery({
    queryKey: ["/api/data/endpoints", selectedProvider, selectedDataCenter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedProvider) params.append('providerId', selectedProvider);
      if (selectedDataCenter) params.append('dataCenter', selectedDataCenter);
      
      const response = await fetch(`/api/data/endpoints?${params.toString()}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error('Failed to fetch endpoints');
      return response.json();
    },
    enabled: showCascadeView && (!!selectedProvider || !!selectedDataCenter),
  });

  // Add state for currency selection
  const [selectedCurrency, setSelectedCurrency] = useState<string>("");

  // Fetch filtered accounts based on data center, endpoint, and currency
  const { data: filteredAccounts } = useQuery({
    queryKey: ["/api/data/accounts", selectedDataCenter, selectedEndpoint, selectedCurrency],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedDataCenter) params.append('dataCenter', selectedDataCenter);
      if (selectedEndpoint) params.append('endpointId', selectedEndpoint);
      if (selectedCurrency) params.append('currency', selectedCurrency);
      
      const response = await fetch(`/api/data/accounts?${params.toString()}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error('Failed to fetch accounts');
      return response.json();
    },
    enabled: showCascadeView && (!!selectedDataCenter || !!selectedEndpoint || !!selectedCurrency),
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: async (data: Record<string, string>) => {
      const response = await fetch(currentConfig.endpoint, {
        method: "POST",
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
      queryClient.invalidateQueries({ queryKey: [currentConfig.endpoint] });
      setShowCreateDialog(false);
      setFormData({});
      toast({
        title: "Success",
        description: `${currentConfig.displayName.slice(0, -1)} created successfully`,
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

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Record<string, string> }) => {
      const response = await fetch(`${currentConfig.endpoint}/${id}`, {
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
      queryClient.invalidateQueries({ queryKey: [currentConfig.endpoint] });
      setEditingItem(null);
      setFormData({});
      toast({
        title: "Success",
        description: `${currentConfig.displayName.slice(0, -1)} updated successfully`,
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

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`${currentConfig.endpoint}/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message);
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [currentConfig.endpoint] });
      setDeleteItem(null);
      toast({
        title: "Success",
        description: `${currentConfig.displayName.slice(0, -1)} deleted successfully`,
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

  // Bulk import mutation
  const bulkImportMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await fetch(`/api/bulk-import/${activeTab}`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message);
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [currentConfig.endpoint] });
      setBulkImportFile(null);
      setImportProgress(`Successfully imported ${data.imported} records`);
      toast({
        title: "Import Successful",
        description: `${data.imported} records imported successfully`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Import Failed",
        description: error.message,
        variant: "destructive",
      });
      setImportProgress('');
    },
  });

  const handleCreate = () => {
    createMutation.mutate(formData);
  };

  const handleUpdate = () => {
    if (editingItem) {
      updateMutation.mutate({ id: editingItem.id, data: formData });
    }
  };

  const handleDelete = () => {
    if (deleteItem) {
      deleteMutation.mutate(deleteItem.id);
    }
  };

  const handleEdit = (item: DataEntity) => {
    setEditingItem(item);
    const initialData: Record<string, string> = {};
    currentConfig.fields.forEach(field => {
      initialData[field.key] = item[field.key] || '';
    });
    setFormData(initialData);
  };

  const handleBulkImport = () => {
    if (bulkImportFile) {
      setImportProgress('Importing...');
      bulkImportMutation.mutate(bulkImportFile);
    }
  };

  const downloadTemplate = () => {
    const headers = currentConfig.fields.map(field => field.key).join(',');
    const sampleRow = currentConfig.fields.map(field => `sample_${field.key}`).join(',');
    const csvContent = `${headers}\n${sampleRow}`;
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTab}_template.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const resetForm = () => {
    setFormData({});
    setEditingItem(null);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Card className="shadow-lg border border-slate-200 p-8">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl font-bold text-slate-900 flex items-center">
                <Database className="w-6 h-6 mr-3" />
                Data Management
              </CardTitle>
              <p className="text-slate-600 mt-1">Manage system data entities and bulk imports</p>
            </div>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <Switch
                  checked={showCascadeView}
                  onCheckedChange={setShowCascadeView}
                />
                <Label className="text-sm font-medium">Cascade View</Label>
              </div>
              <Badge variant="secondary" className="text-sm">
                Admin Console
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {showCascadeView ? (
            <div className="space-y-6">
              <div className="text-lg font-semibold text-slate-800 mb-4">
                Hierarchical Data Management: Data Center → Provider → Endpoints → Accounts
              </div>
              
              {/* Cascading Selectors */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-slate-50 rounded-lg">
                <div>
                  <Label className="text-sm font-medium mb-2">Data Center</Label>
                  <Select value={selectedDataCenter} onValueChange={setSelectedDataCenter}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select Data Center" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="JPP2">JPP2</SelectItem>
                      <SelectItem value="JPP3">JPP3</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label className="text-sm font-medium mb-2">Provider</Label>
                  <Select value={selectedProvider} onValueChange={setSelectedProvider} disabled={!selectedDataCenter}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select Provider" />
                    </SelectTrigger>
                    <SelectContent>
                      {providers?.map((provider: any) => (
                        <SelectItem key={provider.id} value={provider.id.toString()}>
                          {provider.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label className="text-sm font-medium mb-2">Endpoint</Label>
                  <Select value={selectedEndpoint} onValueChange={setSelectedEndpoint} disabled={!selectedProvider}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select Endpoint" />
                    </SelectTrigger>
                    <SelectContent>
                      {endpoints?.map((endpoint: any) => (
                        <SelectItem key={endpoint.id} value={endpoint.id.toString()}>
                          {endpoint.description}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-sm font-medium mb-2">Currency</Label>
                  <Select value={selectedCurrency} onValueChange={setSelectedCurrency}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select Currency" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="USD">USD</SelectItem>
                      <SelectItem value="EUR">EUR</SelectItem>
                      <SelectItem value="GBP">GBP</SelectItem>
                      <SelectItem value="AUD">AUD</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              {/* Filtered Accounts Table */}
              {filteredAccounts && filteredAccounts.length > 0 && (
                <div className="border rounded-lg">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Account Name</TableHead>
                        <TableHead>Currency</TableHead>
                        <TableHead>Agent</TableHead>
                        <TableHead>Data Center</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAccounts.map((account: any) => (
                        <TableRow key={account.id}>
                          <TableCell>{account.accountName}</TableCell>
                          <TableCell>{account.currency}</TableCell>
                          <TableCell>{account.accountAgent}</TableCell>
                          <TableCell>{account.dc}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          ) : (
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid grid-cols-4 lg:grid-cols-8 mb-6">
                {entityConfigs.map((config) => (
                  <TabsTrigger key={config.name} value={config.name} className="text-xs">
                    {config.displayName}
                  </TabsTrigger>
                ))}
              </TabsList>

              {entityConfigs.map((config) => (
                <TabsContent key={config.name} value={config.name}>
                  <div className="space-y-6">
                  {/* Action Bar */}
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="flex items-center space-x-4">
                      <Button 
                        onClick={() => setShowCreateDialog(true)}
                        className="bg-primary text-white hover:bg-primary/90"
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        Add {config.displayName.slice(0, -1)}
                      </Button>
                      <Button 
                        variant="outline"
                        onClick={downloadTemplate}
                      >
                        <Download className="w-4 h-4 mr-2" />
                        CSV Template
                      </Button>
                    </div>

                    {/* Bulk Import */}
                    <div className="flex items-center space-x-2">
                      <Input
                        type="file"
                        accept=".csv"
                        onChange={(e) => setBulkImportFile(e.target.files?.[0] || null)}
                        className="w-48"
                      />
                      <Button
                        onClick={handleBulkImport}
                        disabled={!bulkImportFile || bulkImportMutation.isPending}
                        variant="outline"
                      >
                        <Upload className="w-4 h-4 mr-2" />
                        Import CSV
                      </Button>
                    </div>
                  </div>

                  {/* Import Progress */}
                  {importProgress && (
                    <Alert>
                      <AlertDescription>{importProgress}</AlertDescription>
                    </Alert>
                  )}

                  {/* Data Table */}
                  <div className="border rounded-lg">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50">
                          <TableHead>ID</TableHead>
                          {config.fields.map((field) => (
                            <TableHead key={field.key}>{field.label}</TableHead>
                          ))}
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {isLoading ? (
                          <TableRow>
                            <TableCell colSpan={config.fields.length + 2} className="text-center py-8">
                              Loading...
                            </TableCell>
                          </TableRow>
                        ) : entityData?.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={config.fields.length + 2} className="text-center py-8 text-slate-500">
                              No {config.displayName.toLowerCase()} found
                            </TableCell>
                          </TableRow>
                        ) : (
                          entityData?.map((item: DataEntity) => (
                            <TableRow key={item.id} className="hover:bg-slate-50">
                              <TableCell>{item.id}</TableCell>
                              {config.fields.map((field) => (
                                <TableCell key={field.key}>
                                  {item[field.key] || '-'}
                                </TableCell>
                              ))}
                              <TableCell>
                                <div className="flex space-x-2">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleEdit(item)}
                                  >
                                    <Edit className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setDeleteItem(item)}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </TabsContent>
            ))}
            </Tabs>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={showCreateDialog || !!editingItem} onOpenChange={(open) => {
        if (!open) {
          setShowCreateDialog(false);
          resetForm();
        }
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingItem ? 'Edit' : 'Create'} {currentConfig.displayName.slice(0, -1)}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {currentConfig.fields.map((field) => (
              <div key={field.key}>
                <Label htmlFor={field.key}>
                  {field.label}
                  {field.required && <span className="text-red-500 ml-1">*</span>}
                </Label>
                {field.type === 'select' ? (
                  <Select 
                    value={formData[field.key] || ''}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, [field.key]: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={`Select ${field.label}`} />
                    </SelectTrigger>
                    <SelectContent>
                      {field.options?.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    id={field.key}
                    value={formData[field.key] || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, [field.key]: e.target.value }))}
                    placeholder={`Enter ${field.label.toLowerCase()}`}
                  />
                )}
              </div>
            ))}
            <div className="flex space-x-2">
              <Button variant="outline" onClick={resetForm}>
                Cancel
              </Button>
              <Button 
                onClick={editingItem ? handleUpdate : handleCreate}
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {editingItem ? 'Update' : 'Create'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmationModal
        open={!!deleteItem}
        onClose={() => setDeleteItem(null)}
        onConfirm={handleDelete}
        title="Delete Item"
        message={`Are you sure you want to delete this ${currentConfig.displayName.slice(0, -1).toLowerCase()}? This action cannot be undone.`}
        confirmText="Delete"
        isLoading={deleteMutation.isPending}
        variant="destructive"
      />
    </div>
  );
}