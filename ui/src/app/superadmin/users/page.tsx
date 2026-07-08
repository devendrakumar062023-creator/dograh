"use client";

import { AlertCircle, ChevronLeft, ChevronRight, Lock, Unlock, CreditCard } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth";

export default function SuperadminUsersPage() {
    const [users, setUsers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalCount, setTotalCount] = useState(0);
    const { getAccessToken, loading: authLoading, isAuthenticated } = useAuth();
    
    const [billingModalOpen, setBillingModalOpen] = useState(false);
    const [selectedUser, setSelectedUser] = useState<any>(null);
    const [billingLoading, setBillingLoading] = useState(false);
    const [billingData, setBillingData] = useState<any>(null);
    const [topupAmount, setTopupAmount] = useState<number | "">("");
    const [isToppingUp, setIsToppingUp] = useState(false);
    
    // New states for platform charge and dates
    const [platformCharge, setPlatformCharge] = useState<number | "">("");
    const [isSavingPlatformCharge, setIsSavingPlatformCharge] = useState(false);
    
    const [planExpiryDate, setPlanExpiryDate] = useState<string>("");
    const [planRenewDate, setPlanRenewDate] = useState<string>("");
    const [isSavingDates, setIsSavingDates] = useState(false);

    const fetchUsers = async () => {
        if (authLoading || !isAuthenticated) return;
        setLoading(true);
        try {
            const token = await getAccessToken();
            if (!token) return;
            const url = new URL("/api/v1/superuser/users", window.location.origin);
            url.searchParams.set("page", page.toString());
            url.searchParams.set("limit", "50");
            if (search) {
                url.searchParams.set("search", search);
            }
            
            const response = await fetch(url.toString(), {
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            });
            if (!response.ok) throw new Error("Failed to fetch users");
            
            const data = await response.json();
            setUsers(data.users);
            setTotalPages(data.total_pages);
            setTotalCount(data.total_count);
        } catch (err) {
            console.error(err);
            toast.error("Failed to load users");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUsers();
    }, [page, search, authLoading, isAuthenticated]);

    const toggleLock = async (userId: number, isLocked: boolean) => {
        try {
            const token = await getAccessToken();
            const action = isLocked ? "unlock" : "lock";
            const response = await fetch(`/api/v1/superuser/users/${userId}/${action}`, {
                method: "PATCH",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            });
            
            if (!response.ok) {
                const err = await response.json();
                throw new Error(err.detail || `Failed to ${action} user`);
            }
            
            toast.success(`User successfully ${action}ed`);
            fetchUsers();
        } catch (err: any) {
            toast.error(err.message);
        }
    };
    
    const openBilling = async (user: any) => {
        setSelectedUser(user);
        setBillingModalOpen(true);
        setBillingLoading(true);
        setBillingData(null);
        
        try {
            const token = await getAccessToken();
            const response = await fetch(`/api/v1/superuser/users/${user.id}/billing`, {
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            });
            if (!response.ok) throw new Error("Failed to load billing");
            const data = await response.json();
            setBillingData(data);
            
            // Populate fields
            setPlatformCharge(data.platform_charge_per_call_credits || 0);
            if (data.plan_expiry_date) {
                setPlanExpiryDate(data.plan_expiry_date.split('T')[0]);
            } else {
                setPlanExpiryDate("");
            }
            if (data.plan_renew_date) {
                setPlanRenewDate(data.plan_renew_date.split('T')[0]);
            } else {
                setPlanRenewDate("");
            }
            
        } catch (err) {
            console.error(err);
            toast.error("Failed to load billing details");
            setBillingModalOpen(false);
        } finally {
            setBillingLoading(false);
        }
    };
    
    const handleTopup = async () => {
        if (!selectedUser || !topupAmount || topupAmount <= 0) return;
        setIsToppingUp(true);
        try {
            const token = await getAccessToken();
            const response = await fetch(`/api/v1/superuser/users/${selectedUser.id}/billing/topup`, {
                method: "PATCH",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ amount: Number(topupAmount) })
            });
            if (!response.ok) {
                const err = await response.json();
                throw new Error(err.detail || "Failed to top up user");
            }
            toast.success("Successfully added credits");
            setTopupAmount("");
            // Refresh billing data
            await openBilling(selectedUser);
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setIsToppingUp(false);
        }
    };
    
    const handleSavePlatformCharge = async () => {
        if (!selectedUser || platformCharge === "") return;
        setIsSavingPlatformCharge(true);
        try {
            const token = await getAccessToken();
            const response = await fetch(`/api/v1/superuser/users/${selectedUser.id}/billing/platform-charge`, {
                method: "PATCH",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ amount: Number(platformCharge) })
            });
            if (!response.ok) throw new Error("Failed to update platform charge");
            toast.success("Platform charge updated successfully");
            await openBilling(selectedUser);
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setIsSavingPlatformCharge(false);
        }
    };

    const handleSavePlanDates = async () => {
        if (!selectedUser) return;
        setIsSavingDates(true);
        try {
            const token = await getAccessToken();
            const response = await fetch(`/api/v1/superuser/users/${selectedUser.id}/billing/plan-dates`, {
                method: "PATCH",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ 
                    plan_expiry_date: planExpiryDate ? new Date(planExpiryDate).toISOString() : null,
                    plan_renew_date: planRenewDate ? new Date(planRenewDate).toISOString() : null,
                })
            });
            if (!response.ok) throw new Error("Failed to update plan dates");
            toast.success("Plan dates updated successfully");
            await openBilling(selectedUser);
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setIsSavingDates(false);
        }
    };

    return (
        <div className="container mx-auto p-6 space-y-6">
            <div className="flex justify-between items-center">
                <h1 className="text-3xl font-bold">User Management</h1>
                <div className="flex items-center gap-2">
                    <Input 
                        placeholder="Search by email or provider ID" 
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                        }}
                        className="w-64"
                    />
                </div>
            </div>

            <div className="bg-card border rounded-lg overflow-x-auto shadow-sm">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/50">
                            <TableHead>ID</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead>Provider ID</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Created At</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {loading ? (
                            <TableRow>
                                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                                    Loading...
                                </TableCell>
                            </TableRow>
                        ) : users.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                                    No users found
                                </TableCell>
                            </TableRow>
                        ) : (
                            users.map((u) => (
                                <TableRow key={u.id}>
                                    <TableCell className="font-medium">{u.id}</TableCell>
                                    <TableCell>{u.email || "-"}</TableCell>
                                    <TableCell className="font-mono text-xs">{u.provider_id}</TableCell>
                                    <TableCell>
                                        {u.is_locked ? (
                                            <Badge variant="destructive">Locked</Badge>
                                        ) : (
                                            <Badge className="bg-green-500">Active</Badge>
                                        )}
                                    </TableCell>
                                    <TableCell>{new Date(u.created_at).toLocaleString()}</TableCell>
                                    <TableCell className="text-right space-x-2">
                                        <Button variant="outline" size="sm" onClick={() => openBilling(u)}>
                                            <CreditCard className="h-4 w-4 mr-1" />
                                            Billing
                                        </Button>
                                        <Button 
                                            variant={u.is_locked ? "default" : "destructive"} 
                                            size="sm"
                                            onClick={() => toggleLock(u.id, u.is_locked)}
                                        >
                                            {u.is_locked ? (
                                                <><Unlock className="h-4 w-4 mr-1" /> Unlock</>
                                            ) : (
                                                <><Lock className="h-4 w-4 mr-1" /> Lock</>
                                            )}
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>
            
            {totalPages > 1 && (
                <div className="flex justify-between items-center">
                    <p className="text-sm text-muted-foreground">
                        Page {page} of {totalPages} ({totalCount} total)
                    </p>
                    <div className="flex gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={page <= 1 || loading}
                            onClick={() => setPage(page - 1)}
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={page >= totalPages || loading}
                            onClick={() => setPage(page + 1)}
                        >
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            )}
            
            <Dialog open={billingModalOpen} onOpenChange={setBillingModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Billing Details</DialogTitle>
                        <DialogDescription>
                            Usage for {selectedUser?.email || selectedUser?.provider_id}
                        </DialogDescription>
                    </DialogHeader>
                    {billingLoading ? (
                        <p className="text-center py-4">Loading billing details...</p>
                    ) : billingData ? (
                        <div className="space-y-6">
                            <div className="space-y-4">
                                <h3 className="font-medium text-sm text-muted-foreground uppercase tracking-wider">Current Usage</h3>
                                <div className="flex justify-between border-b pb-2">
                                    <span className="font-semibold">Remaining Credits:</span>
                                    <span>{billingData.remaining_credits.toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between border-b pb-2">
                                    <span className="font-semibold">Credits Used:</span>
                                    <span>{billingData.total_credits_used.toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between border-b pb-2">
                                    <span className="font-semibold">Total Quota:</span>
                                    <span>{billingData.total_quota.toLocaleString()}</span>
                                </div>
                                <p className="text-xs text-muted-foreground mt-2">
                                    1 credit = 1 cent. Billing usage is fetched from MPS.
                                </p>
                            </div>
                            
                            <div className="space-y-4 pt-4 border-t">
                                <h3 className="font-medium text-sm text-muted-foreground uppercase tracking-wider">Manual Top-Up</h3>
                                <div className="flex items-center space-x-2">
                                    <Input
                                        type="number"
                                        placeholder="Amount (e.g. 5000)"
                                        value={topupAmount}
                                        onChange={(e) => setTopupAmount(e.target.value ? Number(e.target.value) : "")}
                                        disabled={isToppingUp}
                                    />
                                    <Button 
                                        onClick={handleTopup} 
                                        disabled={isToppingUp || !topupAmount || topupAmount <= 0}
                                    >
                                        {isToppingUp ? "Granting..." : "Grant Credits"}
                                    </Button>
                                </div>
                            </div>

                            <div className="space-y-4 pt-4 border-t">
                                <h3 className="font-medium text-sm text-muted-foreground uppercase tracking-wider">Platform & Plan Settings</h3>
                                
                                <div className="space-y-2">
                                    <label className="text-sm font-medium">Platform Charge (Per Minute)</label>
                                    <div className="flex items-center space-x-2">
                                        <Input
                                            type="number"
                                            placeholder="Credits per minute"
                                            value={platformCharge}
                                            onChange={(e) => setPlatformCharge(e.target.value ? Number(e.target.value) : "")}
                                            disabled={isSavingPlatformCharge}
                                        />
                                        <Button 
                                            variant="secondary"
                                            onClick={handleSavePlatformCharge} 
                                            disabled={isSavingPlatformCharge || platformCharge === ""}
                                        >
                                            {isSavingPlatformCharge ? "Saving..." : "Save Charge"}
                                        </Button>
                                    </div>
                                    <p className="text-xs text-muted-foreground">Credits to automatically deduct per minute of call duration.</p>
                                </div>

                                <div className="space-y-2 mt-4">
                                    <label className="text-sm font-medium">Plan Dates</label>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-1">
                                            <span className="text-xs text-muted-foreground">Expiry Date</span>
                                            <Input
                                                type="date"
                                                value={planExpiryDate}
                                                onChange={(e) => setPlanExpiryDate(e.target.value)}
                                                disabled={isSavingDates}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <span className="text-xs text-muted-foreground">Renewal Date</span>
                                            <Input
                                                type="date"
                                                value={planRenewDate}
                                                onChange={(e) => setPlanRenewDate(e.target.value)}
                                                disabled={isSavingDates}
                                            />
                                        </div>
                                    </div>
                                    <Button 
                                        className="w-full mt-2"
                                        variant="secondary"
                                        onClick={handleSavePlanDates} 
                                        disabled={isSavingDates}
                                    >
                                        {isSavingDates ? "Saving Dates..." : "Save Dates"}
                                    </Button>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <p className="text-center py-4 text-red-500">Failed to load billing</p>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
