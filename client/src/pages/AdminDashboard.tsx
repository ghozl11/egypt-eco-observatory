import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import DashboardLayout from "@/components/DashboardLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from "recharts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import {
  CheckCircle2,
  XCircle,
  Trash2,
  Edit2,
  Users,
  Eye,
  Clock,
  RefreshCw,
} from "lucide-react";

const CATEGORY_COLORS: Record<string, string> = {
  "NGO": "#22c55e",
  "Eco-Startup": "#3b82f6",
  "Research & Academia": "#a855f7",
  "Government Body": "#f59e0b",
  "Student Activity": "#f97316",
};

function AdminContent() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("pending");
  const [selectedOrg, setSelectedOrg] = useState<any>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectId, setRejectId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editOrg, setEditOrg] = useState<any>(null);

  const { data: pending, isLoading: pendingLoading } = trpc.admin.getPending.useQuery();
  const { data: allOrgs, refetch } = trpc.admin.listAll.useQuery();
  const { data: analytics } = trpc.admin.getAnalytics.useQuery();

  const approveMutation = trpc.admin.approve.useMutation();
  const rejectMutation = trpc.admin.reject.useMutation();

  // Role gating: redirect non-admin and unauthenticated users
  if (!user || user.role !== "admin") {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-destructive mb-2">Access Denied</h2>
            <p className="text-muted-foreground mb-4">
              {user
                ? "You do not have permission to access the admin dashboard."
                : "Please sign in with an admin account to access this page."}
            </p>
            <Button onClick={() => setLocation("/")}>Go Home</Button>
          </div>
        </div>
      </DashboardLayout>
    );
  }
  const deleteMutation = trpc.admin.deleteOrg.useMutation();
  const renewMutation = trpc.admin.renewOrg.useMutation();
  const updateMutation = trpc.admin.updateOrg.useMutation();

  const statusColor = (status: string) => {
    switch (status) {
      case "Approved": return "#22c55e";
      case "Rejected": return "#ef4444";
      case "Pending": return "#f59e0b";
      default: return "#6b7280";
    }
  };

  const handleApprove = async (id: number) => {
    try {
      await approveMutation.mutateAsync({ id });
      toast.success("Organization approved!");
      refetch();
    } catch (error: any) {
      toast.error(error.message || "Failed to approve");
    }
  };

  const handleReject = async () => {
    if (!rejectId) return;
    try {
      await rejectMutation.mutateAsync({ id: rejectId, reason: rejectReason });
      toast.success("Organization rejected");
      setRejectDialogOpen(false);
      setRejectReason("");
      refetch();
    } catch (error: any) {
      toast.error(error.message || "Failed to reject");
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteMutation.mutateAsync({ id });
      toast.success("Organization deleted");
      refetch();
    } catch (error: any) {
      toast.error(error.message || "Failed to delete");
    }
  };

  const handleRenew = async (id: number) => {
    try {
      await renewMutation.mutateAsync({ id });
      toast.success("Organization renewed for another year!");
      refetch();
    } catch (error: any) {
      toast.error(error.message || "Failed to renew");
    }
  };

  const handleUpdateOrg = async () => {
    if (!editOrg) return;
    try {
      await updateMutation.mutateAsync({
        id: editOrg.id,
        data: {
          name: editOrg.name,
          type: editOrg.type,
          governorate: editOrg.governorate || undefined,
        },
      });
      toast.success("Organization updated");
      setEditDialogOpen(false);
      refetch();
    } catch (error: any) {
      toast.error(error.message || "Failed to update");
    }
  };

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab}>
      <TabsList className="mb-6">
        <TabsTrigger value="pending">
          Pending ({pending?.length ?? 0})
        </TabsTrigger>
        <TabsTrigger value="all">All Organizations</TabsTrigger>
        <TabsTrigger value="analytics">Analytics</TabsTrigger>
      </TabsList>

      {/* Pending Tab */}
      <TabsContent value="pending">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-amber-500" />
              Pending Approvals
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pendingLoading ? (
              <div className="text-center py-8 text-muted-foreground">Loading...</div>
            ) : !pending || pending.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                No pending submissions
              </div>
            ) : (
              <div className="space-y-4">
                {pending.map(org => (
                  <div
                    key={org.id}
                    className="flex items-start justify-between gap-4 p-4 rounded-lg border border-border/50 bg-secondary/30"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-semibold text-card-foreground truncate">
                          {org.name}
                        </h3>
                        <Badge
                          style={{
                            backgroundColor: CATEGORY_COLORS[org.type] || "#6b7280",
                            color: "#fff",
                          }}
                          className="text-xs"
                        >
                          {org.type}
                        </Badge>
                      </div>
                      <div className="text-sm text-muted-foreground space-y-1">
                        <p>{org.governorate} Governorate</p>
                        {org.submitterEmail && <p>Submitter: {org.submitterName} ({org.submitterEmail})</p>}
                        <p className="text-xs">Submitted: {new Date(org.createdAt).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedOrg(org);
                          setDetailOpen(true);
                        }}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        Details
                      </Button>
                      <Button
                        size="sm"
                        className="bg-green-600 hover:bg-green-700 text-white"
                        onClick={() => handleApprove(org.id)}
                      >
                        <CheckCircle2 className="h-4 w-4 mr-1" />
                        Approve
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-red-500 border-red-500/50"
                        onClick={() => {
                          setRejectId(org.id);
                          setRejectDialogOpen(true);
                        }}
                      >
                        <XCircle className="h-4 w-4 mr-1" />
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* All Organizations Tab */}
      <TabsContent value="all">
        <Card>
          <CardHeader>
            <CardTitle>All Organizations</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Governorate</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Expiry</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {allOrgs?.map(org => (
                  <TableRow key={org.id}>
                    <TableCell className="font-medium">{org.name}</TableCell>
                    <TableCell>
                      <Badge
                        style={{
                          backgroundColor: CATEGORY_COLORS[org.type] || "#6b7280",
                          color: "#fff",
                        }}
                        className="text-xs"
                      >
                        {org.type}
                      </Badge>
                    </TableCell>
                    <TableCell>{org.governorate || "-"}</TableCell>
                    <TableCell>
                      <span
                        className="inline-flex items-center gap-1 text-sm"
                        style={{ color: statusColor(org.status) }}
                      >
                        {org.status === "Approved" && <CheckCircle2 className="h-3.5 w-3.5" />}
                        {org.status === "Rejected" && <XCircle className="h-3.5 w-3.5" />}
                        {org.status === "Pending" && <Clock className="h-3.5 w-3.5" />}
                        {org.status}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">
                      {org.expiryDate ? new Date(org.expiryDate).toLocaleDateString() : "-"}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setEditOrg({
                              id: org.id,
                              name: org.name,
                              type: org.type,
                              governorate: org.governorate,
                            });
                            setEditDialogOpen(true);
                          }}
                          title="Edit"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        {org.status === "Approved" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleRenew(org.id)}
                            title="Renew (extend 1 year)"
                          >
                            <RefreshCw className="h-4 w-4" />
                          </Button>
                        )}
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="text-red-500" title="Delete">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Confirm Deletion</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to delete "{org.name}"? This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDelete(org.id)}
                                className="bg-red-600 hover:bg-red-700 text-white"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {(!allOrgs || allOrgs.length === 0) && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                      No organizations found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Analytics Tab */}
      <TabsContent value="analytics">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Entities</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold font-display">{analytics?.total ?? 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Approved</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-500 font-display">
                {analytics?.byStatus?.["Approved"] ?? 0}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Pending</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-amber-500 font-display">
                {analytics?.byStatus?.["Pending"] ?? 0}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Rejected</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-red-500 font-display">
                {analytics?.byStatus?.["Rejected"] ?? 0}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* By Type Chart */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Entities by Category</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={Object.entries(analytics?.byType ?? {}).map(([name, count]) => ({
                      name: name.length > 15 ? name.split(" & ")[1] || name : name,
                      count,
                      fill: CATEGORY_COLORS[name] || "#6b7280",
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="name" tick={{ fill: "#9ca3af", fontSize: 11 }} />
                    <YAxis tick={{ fill: "#9ca3af", fontSize: 11 }} allowDecimals={false} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: "#1e1b4b",
                        border: "1px solid #374151",
                        borderRadius: "0.5rem",
                      }}
                    />
                    <Bar dataKey="count" name="Count" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* By Governorate Chart */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Entities by Governorate</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64 overflow-y-auto">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics?.governorateCounts?.slice(0, 15).map(g => ({
                      name: g.governorate,
                      count: g.count,
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="name" tick={{ fill: "#9ca3af", fontSize: 10 }} />
                    <YAxis tick={{ fill: "#9ca3af", fontSize: 11 }} allowDecimals={false} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: "#1e1b4b",
                        border: "1px solid #374151",
                        borderRadius: "0.5rem",
                      }}
                    />
                    <Bar dataKey="count" name="Count" fill="#6366f1" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      </TabsContent>
    </Tabs>
  );
}

export default function AdminDashboard() {
  const [, setLocation] = useLocation();

  return (
    <DashboardLayout>
      <div className="p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold font-display text-card-foreground">
            Admin Dashboard
          </h1>
          <p className="text-muted-foreground text-sm">
            Manage entity registrations and view analytics
          </p>
        </div>
        <AdminContent />
      </div>
    </DashboardLayout>
  );
}
