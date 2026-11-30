"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getPublicEntityDues, getPublicEntityDetails, createRazorpayOrder } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, ExternalLink, ArrowLeft, Home, User, Building2, Phone, MapPin, Droplets, Briefcase, Cake, CreditCard } from "lucide-react";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { toast } from "sonner";

export default function PayDuesPage() {
    const params = useParams();
    const type = params.type as string;
    const id = params.id as string;

    const [entity, setEntity] = useState<any>(null);
    const [dues, setDues] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [payingDue, setPayingDue] = useState<any>(null);
    const [paymentAmount, setPaymentAmount] = useState(0);
    const [submitting, setSubmitting] = useState(false);
    const [processingDues, setProcessingDues] = useState<string[]>([]);
    
    // Multi-select state
    const [selectedDues, setSelectedDues] = useState<Set<string>>(new Set());
    const [showMultiPayDialog, setShowMultiPayDialog] = useState(false);
    const [multiPayAmount, setMultiPayAmount] = useState(0);
    const [multiPaySubmitting, setMultiPaySubmitting] = useState(false);
    const [multiPayProgress, setMultiPayProgress] = useState<{ current: number; total: number; currentPeriod: string } | null>(null);

    useEffect(() => {
        if (!id) return;
        setLoading(true);
        Promise.all([
            getPublicEntityDetails(type, id).then((r: any) => r?.data || r),
            getPublicEntityDues(type, id).then((r: any) => (Array.isArray(r) ? r : r?.data || []))
        ])
            .then(([entityData, duesData]) => {
                setEntity(entityData);
                setDues(duesData);
            })
            .catch((err: any) => setError(err?.message || "Failed to load data"))
            .finally(() => setLoading(false));
    }, [type, id]);

    const pollDueStatus = async (dueId: string) => {
        const maxAttempts = 10;
        for (let i = 0; i < maxAttempts; i++) {
            await new Promise(r => setTimeout(r, 3000));
            const data = await getPublicEntityDues(type, id);
            const duesData: any[] = Array.isArray(data) ? data : data?.data || [];
            setDues(duesData);
            const updated = duesData.find((d: any) => d._id === dueId);
            if (updated && (updated.status === "PAID" || updated.status === "PARTIAL" || updated.status === "REJECTED")) {
                setProcessingDues(prev => prev.filter(id => id !== dueId));
                toast.success("Payment confirmed!");
                return;
            }
        }
        setProcessingDues(prev => prev.filter(id => id !== dueId));
        toast.info("Payment received! It may take a moment to reflect.");
    };

    const openPayDialog = (due: any) => {
        setProcessingDues(prev => prev.filter(id => id !== due._id));
        setPayingDue(due);
        setPaymentAmount(due.amount - (due.paidAmount || 0));
    };

    const handlePay = async () => {
        if (!payingDue || !entity) return;
        const dueId = payingDue._id;
        setProcessingDues(prev => [...prev, dueId]);
        setSubmitting(true);
        try {
            const contact = type === "hou"
                ? (entity.head?.whatsapp || entity.head?.mobile || "")
                : (entity.whatsapp || entity.mobile || "");
            const data = await createRazorpayOrder({
                amount: paymentAmount,
                dueId,
                entityId: (type === "hou" ? "hou/" : "mem/") + id,
                name: entity.name,
                contact,
                receipt_note: `Due Payment - ${payingDue.period}`
            });

            if (!data.success) {
                throw new Error("Failed to create order");
            }

            const options = {
                key: data.key,
                amount: data.order.amount,
                currency: data.order.currency,
                name: "Mahall Management System",
                description: `Due Payment - ${payingDue.period}`,
                order_id: data.order.id,
                handler: function () {
                    setPayingDue(null);
                    toast.success("Payment initiated! Verifying...");
                    pollDueStatus(dueId);
                },
                prefill: {
                    name: entity.name,
                    contact
                },
                notes: {
                    dueId,
                    entityId: (type === "hou" ? "hou/" : "mem/") + id,
                    entityCustomId: entity.customId,
                    name: entity.name,
                    contact
                },
                theme: { color: "#16a34a" }
            };

            const rzp = new (window as any).Razorpay(options);
            rzp.on("payment.failed", function (response: any) {
                setProcessingDues(prev => prev.filter(id => id !== dueId));
                toast.error(response.error?.description || "Payment failed");
            });
            rzp.open();
        } catch (err: any) {
            setProcessingDues(prev => prev.filter(id => id !== dueId));
            toast.error(err?.message || "Something went wrong");
        } finally {
            setSubmitting(false);
        }
    };

    // Multi-pay functionality
    const handleSelectAll = () => {
        const payableDues = dues.filter(d => d.status !== "PAID" && d.status !== "REJECTED");
        if (selectedDues.size === payableDues.length) {
            setSelectedDues(new Set());
        } else {
            setSelectedDues(new Set(payableDues.map(d => d._id)));
        }
    };

    const toggleSelect = (dueId: string) => {
        setSelectedDues(prev => {
            const next = new Set(prev);
            if (next.has(dueId)) next.delete(dueId);
            else next.add(dueId);
            return next;
        });
    };

    const openMultiPayDialog = () => {
        if (selectedDues.size === 0) return;
        const totalDue = Array.from(selectedDues).reduce((sum, dueId) => {
            const due = dues.find(d => d._id === dueId);
            return sum + (due ? due.amount - (due.paidAmount || 0) : 0);
        }, 0);
        setMultiPayAmount(totalDue);
        setShowMultiPayDialog(true);
    };

    const handleMultiPay = async () => {
        if (selectedDues.size === 0 || !entity) return;
        setMultiPaySubmitting(true);
        setShowMultiPayDialog(false);
        
        const selectedDuesArray = Array.from(selectedDues).map(dueId => dues.find(d => d._id === dueId)).filter(Boolean);
        const totalSelected = selectedDuesArray.length;
        let successCount = 0;

        for (let i = 0; i < selectedDuesArray.length; i++) {
            const due = selectedDuesArray[i];
            if (!due) continue;

            setMultiPayProgress({ current: i + 1, total: totalSelected, currentPeriod: due.period });
            
            try {
                const contact = type === "hou"
                    ? (entity.head?.whatsapp || entity.head?.mobile || "")
                    : (entity.whatsapp || entity.mobile || "");
                
                const amount = due.amount - (due.paidAmount || 0);
                
                const data = await createRazorpayOrder({
                    amount,
                    dueId: due._id,
                    entityId: (type === "hou" ? "hou/" : "mem/") + id,
                    name: entity.name,
                    contact,
                    receipt_note: `Due Payment - ${due.period}`
                });

                if (!data.success) {
                    throw new Error("Failed to create order");
                }

                // Wait for payment to complete
                await new Promise<void>((resolve, reject) => {
                    const options = {
                        key: data.key,
                        amount: data.order.amount,
                        currency: data.order.currency,
                        name: "Mahall Management System",
                        description: `Due Payment - ${due.period}`,
                        order_id: data.order.id,
                        handler: function () {
                            resolve();
                        },
                        prefill: {
                            name: entity.name,
                            contact
                        },
                        notes: {
                            dueId: due._id,
                            entityId: (type === "hou" ? "hou/" : "mem/") + id,
                            entityCustomId: entity.customId,
                            name: entity.name,
                            contact
                        },
                        theme: { color: "#16a34a" }
                    };

                    const rzp = new (window as any).Razorpay(options);
                    rzp.on("payment.failed", function (response: any) {
                        reject(new Error(response.error?.description || "Payment failed"));
                    });
                    rzp.open();
                });

                // Poll for status update
                await pollDueStatus(due._id);
                successCount++;
            } catch (err: any) {
                toast.error(`Failed for ${due.period}: ${err?.message || "Something went wrong"}`);
            }
        }

        setMultiPayProgress(null);
        setSelectedDues(new Set());
        setMultiPaySubmitting(false);
        
        if (successCount > 0) {
            toast.success(`${successCount} of ${totalSelected} payments completed successfully!`);
        } else {
            toast.error("No payments were completed");
        }
    };

    const isHouse = type === "hou";
    const payableDues = dues.filter(d => d.status !== "PAID" && d.status !== "REJECTED");
    const totalDueAmount = payableDues.reduce((sum, d) => sum + (d.amount - (d.paidAmount || 0)), 0);
    const selectedTotalAmount = Array.from(selectedDues).reduce((sum, dueId) => {
        const due = dues.find(d => d._id === dueId);
        return sum + (due ? due.amount - (due.paidAmount || 0) : 0);
    }, 0);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-muted to-background">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-gradient-to-b from-muted to-background">
                <p className="text-sm text-destructive">{error}</p>
                <Link href="/" className="text-xs text-muted-foreground underline">Go home</Link>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-b from-muted to-background">
            <div className="max-w-3xl mx-auto px-2 py-10">
                <div className="mb-6">
                    <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
                        <ArrowLeft className="h-4 w-4" />
                        Home
                    </Link>
                </div>

                {entity && (
                    <Card className="shadow-sm border-border mb-6">
                        <CardHeader className="p-3 border-b border-border">
                            <CardTitle className="text-lg font-semibold flex items-center gap-2">
                                {isHouse ? (
                                    <Building2 className="h-5 w-5 text-chart-3" />
                                ) : (
                                    <User className="h-5 w-5 text-chart-1" />
                                )}
                                {isHouse ? "House Details" : "Member Details"}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-4">
                            {isHouse ? (
                                <div className="space-y-4">
                                    <div className="grid grid-cols-2 gap-4 text-sm">
                                        <div>
                                            <p className="text-xs text-muted-foreground/70">House ID</p>
                                            <p className="font-medium">{entity.customId}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-muted-foreground/70">House No.</p>
                                            <p className="font-medium">{entity.houseNumber || "-"}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-muted-foreground/70">Name</p>
                                            <p className="font-medium">{entity.name}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-muted-foreground/70">Family</p>
                                            <p className="font-medium">{entity.family?.name || "-"}</p>
                                        </div>
                                    </div>
                                    
                                    {entity.address && (
                                        <div className="pt-2 border-t border-border">
                                            <p className="text-xs text-muted-foreground/70 mb-1">Address</p>
                                            <div className="flex items-start gap-2 text-sm">
                                                <MapPin className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                                                <p className="font-medium">{entity.address}</p>
                                            </div>
                                        </div>
                                    )}

                                    {entity.head && (
                                        <div className="pt-2 border-t border-border bg-muted/30 rounded-lg p-3">
                                            <p className="text-xs text-muted-foreground/70 mb-1">Head of House</p>
                                            <div className="flex items-center gap-3">
                                                <div className="h-10 w-10 rounded-full bg-chart-3/10 flex items-center justify-center shrink-0">
                                                    <User className="h-5 w-5 text-chart-3" />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="font-medium truncate">{entity.head.name}</p>
                                                    <p className="text-xs text-muted-foreground">Member ID: {entity.head.customId}</p>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <div className="grid grid-cols-2 gap-4 text-sm">
                                        <div>
                                            <p className="text-xs text-muted-foreground/70">Member ID</p>
                                            <p className="font-medium">{entity.customId}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-muted-foreground/70">Name</p>
                                            <p className="font-medium">{entity.name}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-muted-foreground/70">Gender</p>
                                            <p className="font-medium">{entity.gender}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-muted-foreground/70">Age</p>
                                            <p className="font-medium">{entity.dateOfBirth ? new Date().getFullYear() - new Date(entity.dateOfBirth).getFullYear() + " years" : "-"}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-muted-foreground/70">Blood Group</p>
                                            <p className="font-medium">{entity.bloodGroup}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-muted-foreground/70">Occupation</p>
                                            <p className="font-medium">{entity.occupation || "-"}</p>
                                        </div>
                                    </div>

                                    {entity.house && (
                                        <div className="pt-2 border-t border-border">
                                            <p className="text-xs text-muted-foreground/70 mb-1">House</p>
                                            <div className="flex items-center gap-2 text-sm">
                                                <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
                                                <p className="font-medium">{entity.house.name} ({entity.house.customId})</p>
                                            </div>
                                        </div>
                                    )}

                                    {entity.family && (
                                        <div className="pt-2 border-t border-border">
                                            <p className="text-xs text-muted-foreground/70 mb-1">Family</p>
                                            <div className="flex items-center gap-2 text-sm">
                                                <User className="h-4 w-4 text-muted-foreground shrink-0" />
                                                <p className="font-medium">{entity.family.name}</p>
                                            </div>
                                        </div>
                                    )}

                                    <div className="pt-2 border-t border-border">
                                        <p className="text-xs text-muted-foreground/70 mb-1">Contact & Location</p>
                                        <div className="space-y-1 text-sm">
                                            {entity.mobile && (
                                                <div className="flex items-center gap-2">
                                                    <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
                                                    <span className="font-medium">Mobile: </span>{entity.mobile}
                                                </div>
                                            )}
                                            {entity.whatsapp && (
                                                <div className="flex items-center gap-2">
                                                    <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
                                                    <span className="font-medium">WhatsApp: </span>{entity.whatsapp}
                                                </div>
                                            )}
                                            {entity.place && (
                                                <div className="flex items-center gap-2">
                                                    <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
                                                    <span className="font-medium">Address: </span>{entity.place}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}

                <Card className="shadow-sm border-border">
                    <CardHeader className="p-3 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <CardTitle className="text-lg font-semibold">Collection Dues</CardTitle>
                        <div className="flex items-center gap-3 flex-wrap">
                            {payableDues.length > 0 && (
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <span>Total Due:</span>
                                    <span className="font-semibold text-chart-1">₹{totalDueAmount.toLocaleString("en-IN")}</span>
                                </div>
                            )}
                            {selectedDues.size > 0 && payableDues.length > 0 && (
                                <Button 
                                    variant="default" 
                                    size="sm" 
                                    className="bg-chart-3 text-white hover:bg-chart-3/90"
                                    onClick={openMultiPayDialog}
                                    disabled={multiPaySubmitting}
                                >
                                    <CreditCard className="h-4 w-4 mr-1.5" />
                                    Pay Selected ({selectedDues.size}) - ₹{selectedTotalAmount.toLocaleString("en-IN")}
                                </Button>
                            )}
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        {dues.length === 0 ? (
                            <div className="text-center text-sm text-muted-foreground py-10">No dues found.</div>
                        ) : (
                            <Table>
                                <TableHeader className="bg-muted/40">
                                    <TableRow className="hover:bg-transparent border-b">
                                        <TableHead className="h-9 w-[48px] text-center">
                                            {payableDues.length > 0 && (
                                                <Checkbox
                                                    checked={selectedDues.size === payableDues.length && selectedDues.size > 0}
                                                    onCheckedChange={handleSelectAll}
                                                    className="h-4 w-4"
                                                />
                                            )}
                                        </TableHead>
                                        <TableHead className="h-9 text-xs font-semibold">Period</TableHead>
                                        <TableHead className="h-9 text-xs font-semibold">Status</TableHead>
                                        <TableHead className="h-9 text-xs font-semibold text-right">Amount</TableHead>
                                        <TableHead className="h-9 text-xs font-semibold text-right">Balance</TableHead>
                                        <TableHead className="h-9 w-[80px]"></TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {dues.map((due: any) => {
                                        const receiptId =
                                            due.transactions?.length > 0
                                                ? due.transactions[due.transactions.length - 1]?.collectionReceipt ||
                                                  (typeof due.transactions[due.transactions.length - 1]?.receiptId === "object"
                                                      ? due.transactions[due.transactions.length - 1]?.receiptId?._id
                                                      : due.transactions[due.transactions.length - 1]?.receiptId)
                                                : null;

                                        const isPayable = due.status !== "PAID" && due.status !== "REJECTED";
                                        const balance = due.amount - (due.paidAmount || 0);
                                        const isSelected = selectedDues.has(due._id);

                                        return (
                                            <TableRow 
                                                key={due._id} 
                                                className={cn(
                                                    "hover:bg-muted/50 border-b last:border-0 transition-colors",
                                                    isSelected && "bg-chart-3/5"
                                                )}
                                            >
                                                <TableCell className="py-2.5 text-center">
                                                    {isPayable && (
                                                        <Checkbox
                                                            checked={isSelected}
                                                            onCheckedChange={() => toggleSelect(due._id)}
                                                            className="h-4 w-4"
                                                        />
                                                    )}
                                                </TableCell>
                                                <TableCell className="py-2.5 text-xs font-medium">{due.period}</TableCell>
                                                <TableCell className="py-2.5">
                                                    <Badge variant="outline" className={cn(
                                                        "text-[10px] px-1.5 py-0 h-5 border-0 font-medium",
                                                        due.status === "PAID"
                                                            ? "bg-chart-1/10 text-chart-1"
                                                            : due.status === "PARTIAL"
                                                                ? "bg-chart-2/10 text-chart-2"
                                                                : due.status === "REJECTED"
                                                                    ? "bg-destructive/10 text-destructive"
                                                                    : "bg-muted text-muted-foreground"
                                                    )}>
                                                        {due.status}
                                                    </Badge>
                                                    {receiptId && (
                                                        <Button variant="ghost" size="icon" className="h-6 w-6 ml-1.5" title="View Receipt"
                                                            onClick={() => window.open(`https://api.VKJ.org.in/collections/receipts/${receiptId}/pdf`, "_blank")}>
                                                            <ExternalLink className="h-3 w-3 text-muted-foreground" />
                                                        </Button>
                                                    )}
                                                </TableCell>
                                                <TableCell className="py-2.5 text-xs font-mono text-right">
                                                    <span className="text-muted-foreground">₹{due.amount}</span>
                                                    {due.paidAmount > 0 && (
                                                        <span className="ml-1 text-muted-foreground/60">/ ₹{due.paidAmount}</span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="py-2.5 text-xs font-mono text-right font-medium text-chart-1">
                                                    ₹{balance}
                                                </TableCell>
                                                <TableCell className="py-2.5 text-right">
                                                    {processingDues.includes(due._id) ? (
                                                        <span className="inline-flex items-center gap-1 text-[10px] text-chart-2 font-medium whitespace-nowrap">
                                                            <Loader2 className="h-3 w-3 animate-spin" /> Verifying
                                                        </span>
                                                    ) : isPayable && (
                                                        <Button size="sm" variant="secondary"
                                                            className="h-7 text-[10px] px-2 bg-chart-3/10 text-chart-3 hover:bg-chart-3/20"
                                                            onClick={() => openPayDialog(due)}>
                                                            <CreditCard className="h-3 w-3 mr-1" /> Pay
                                                        </Button>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Single Payment Dialog */}
            <Dialog open={!!payingDue} onOpenChange={(open) => !open && setPayingDue(null)}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle className="text-base">Pay Due</DialogTitle>
                        <DialogDescription className="text-xs">Make payment for the selected period</DialogDescription>
                    </DialogHeader>
                    {payingDue && (
                        <div className="space-y-4 py-2">
                            <div className="text-sm space-y-1">
                                <p><span className="text-muted-foreground">Period:</span> <span className="font-medium">{payingDue.period}</span></p>
                                <p><span className="text-muted-foreground">Frequency:</span> <span className="font-medium">{payingDue.frequency}</span></p>
                                <p><span className="text-muted-foreground">Total:</span> <span className="font-medium">₹{payingDue.amount}</span></p>
                                {payingDue.paidAmount > 0 && (
                                    <p><span className="text-muted-foreground">Paid:</span> <span className="font-medium">₹{payingDue.paidAmount}</span></p>
                                )}
                                <p><span className="text-muted-foreground">Due:</span> <span className="font-semibold text-chart-1">₹{payingDue.amount - (payingDue.paidAmount || 0)}</span></p>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs text-muted-foreground">Payment Amount</label>
                                <Input type="number" value={paymentAmount}
                                    onChange={(e) => setPaymentAmount(Number(e.target.value))}
                                    min={1} max={payingDue.amount - (payingDue.paidAmount || 0)} />
                            </div>
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="outline" size="sm" onClick={() => setPayingDue(null)}>Cancel</Button>
                        <Button size="sm" onClick={handlePay} disabled={submitting || paymentAmount <= 0}>
                            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                            Pay ₹{paymentAmount}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Multi Payment Dialog */}
            <Dialog open={showMultiPayDialog} onOpenChange={(open) => !open && setShowMultiPayDialog(false)}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle className="text-base">Pay Selected Dues</DialogTitle>
                        <DialogDescription className="text-xs">
                            Pay {selectedDues.size} selected period(s) at once
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="text-sm space-y-1 p-3 bg-muted/50 rounded-lg">
                            <p className="flex justify-between">
                                <span className="text-muted-foreground">Selected Periods:</span>
                                <span className="font-medium">{selectedDues.size}</span>
                            </p>
                            <p className="flex justify-between">
                                <span className="text-muted-foreground">Total Due:</span>
                                <span className="font-medium text-chart-1">₹{selectedTotalAmount.toLocaleString("en-IN")}</span>
                            </p>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs text-muted-foreground">Payment Amount</label>
                            <Input type="number" value={multiPayAmount}
                                onChange={(e) => setMultiPayAmount(Number(e.target.value))}
                                min={1} max={selectedTotalAmount} />
                            <p className="text-[10px] text-muted-foreground">Max: ₹{selectedTotalAmount.toLocaleString("en-IN")}</p>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" size="sm" onClick={() => setShowMultiPayDialog(false)} disabled={multiPaySubmitting}>Cancel</Button>
                        <Button size="sm" onClick={handleMultiPay} disabled={multiPaySubmitting || multiPayAmount <= 0}>
                            {multiPaySubmitting ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                    {multiPayProgress && (
                                        <span className="text-[11px]">
                                            {multiPayProgress.current}/{multiPayProgress.total} - {multiPayProgress.currentPeriod}
                                        </span>
                                    )}
                                </>
                            ) : null}
                            Pay ₹{multiPayAmount}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}