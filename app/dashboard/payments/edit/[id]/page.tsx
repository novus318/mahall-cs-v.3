'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { CalendarIcon, Loader2, Save, Plus, ArrowLeft, Trash2, CreditCard } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import api from '@/lib/axios';
import { toast } from 'sonner';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog,AlertDialogDescription, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { CheckCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { isLockedCategory, LOCKED_CATEGORY_MESSAGE } from '@/lib/locked-categories';

const underlineInput = "h-auto rounded-none border-0 border-b-2 border-input bg-transparent px-0 py-3 text-base shadow-none transition-colors placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-0 md:text-base";

export default function EditPaymentPage() {
    const router = useRouter();
    const params = useParams();
    const [loading, setLoading] = useState(false);
    const [dataLoading, setDataLoading] = useState(true);
    const [isLocked, setIsLocked] = useState(false);

    const [accounts, setAccounts] = useState<any[]>([]);
    const [categories, setCategories] = useState<any[]>([]);

    // Category Creation State
    const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState('');
    const [creatingCategory, setCreatingCategory] = useState(false);

    // Form State
    // `date` always carries BOTH the calendar date and the time
    const [date, setDate] = useState<Date>();
    const [accountId, setAccountId] = useState('');
    const [categoryId, setCategoryId] = useState('');
    const [payee, setPayee] = useState('');
    const [payeeContact, setPayeeContact] = useState(''); // Added
    const [description, setDescription] = useState('');
    const [receiptNo, setReceiptNo] = useState(''); // Just for display
    const [paymentStatus, setPaymentStatus] = useState<'PENDING' | 'COMPLETED' | 'DELETED'>('PENDING');
    const [items, setItems] = useState<{ description: string, amount: string }[]>([
        { description: '', amount: '' }
    ]);

    // Action states
    const [actionLoading, setActionLoading] = useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [isRevertDialogOpen, setIsRevertDialogOpen] = useState(false);
    const [isCompleteDialogOpen, setIsCompleteDialogOpen] = useState(false);
    const [settleAccountId, setSettleAccountId] = useState('');
    const [settleDate, setSettleDate] = useState<Date | undefined>();

    const isCompleted = paymentStatus === 'COMPLETED';
    const isPending = paymentStatus === 'PENDING';

    useEffect(() => {
        const loadData = async () => {
            setDataLoading(true);
            try {
                const [accRes, catRes, payRes] = await Promise.all([
                    api.get('/accounts'),
                    api.get('/payments/categories'),
                    api.get(`/payments/${params.id}`)
                ]);

                setAccounts(accRes.data.data);
                setCategories(catRes.data.data);

                // Pre-fill Form
                const payment = payRes.data.data;

                // Security deposit refunds are system generated and cannot be edited
                if (isLockedCategory(payment.category?.name)) {
                    setIsLocked(true);
                    toast.error(LOCKED_CATEGORY_MESSAGE);
                    router.push('/dashboard/payments');
                    return;
                }

                const voucherDate = new Date(payment.date);
                setDate(voucherDate);
                setAccountId(payment.account?._id || payment.account || '');
                setCategoryId(payment.category?._id || payment.category);
                setPayee(payment.payee);
                setPayeeContact(payment.payeeContact || ''); // Added
                setDescription(payment.description || '');
                setReceiptNo(payment.receiptNo);
                setPaymentStatus((payment.status || 'PENDING') as 'PENDING' | 'COMPLETED' | 'DELETED');

                if (payment.items && payment.items.length > 0) {
                    setItems(payment.items.map((i: any) => ({
                        description: i.description,
                        amount: String(i.amount)
                    })));
                }
            } catch (error) {
                toast.error("Failed to load payment details");
                router.push('/dashboard/payments');
            } finally {
                setDataLoading(false);
            }
        };
        loadData();
    }, [params.id, router]);

    const handleCreateCategory = async () => {
        if (!newCategoryName.trim()) {
            toast.error("Category name is required");
            return;
        }
        setCreatingCategory(true);
        try {
            const res = await api.post('/payments/categories', { name: newCategoryName });
            const newCategory = res.data.data;
            setCategories([...categories, newCategory]);
            setCategoryId(newCategory._id);
            setIsCategoryDialogOpen(false);
            setNewCategoryName('');
            toast.success("Category created");
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to create category");
        } finally {
            setCreatingCategory(false);
        }
    };

    // ... (rest of UI similar to create)
    // I will write the FULL file assuming `api.get('/payments/' + params.id)` works.
    // I will add that route immediately.

    // The voucher keeps the picked date together with the current time of day
    const [dateOpen, setDateOpen] = useState(false);
    const [settleDateOpen, setSettleDateOpen] = useState(false);

    const mergeSettleDay = (day: Date) => {
        const now = new Date();
        const merged = new Date(day);
        merged.setHours(now.getHours(), now.getMinutes(), 0, 0);
        setSettleDate(merged);
    };

    // Switching the status toggle: Pending (credit) <-> Completed (paid)
    const handleStatusToggle = (checked: boolean) => {
        if (paymentStatus === 'DELETED') return;

        if (checked && isPending) {
            // Completing a pending payment requires the account it is settled from
            setSettleAccountId(accountId || '');
            setSettleDate(date);
            setIsCompleteDialogOpen(true);
            return;
        }

        if (!checked && isCompleted) {
            setIsRevertDialogOpen(true);
        }
    };

    const handleMarkAsPaid = async () => {
        if (!settleAccountId) {
            toast.error("Select the account that settles this payment");
            return;
        }

        setActionLoading(true);
        try {
            await api.put(`/payments/${params.id}/mark-paid`, {
                accountId: settleAccountId,
                date: settleDate || date,
            });
            toast.success("Payment marked as completed");
            setPaymentStatus('COMPLETED');
            setAccountId(settleAccountId);
            setIsCompleteDialogOpen(false);
            router.push('/dashboard/payments');
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to mark payment as paid");
        } finally {
            setActionLoading(false);
        }
    };

    const handleRevertToPending = async () => {
        setActionLoading(true);
        try {
            await api.put(`/payments/${params.id}/revert-pending`, {});
            toast.success("Payment reverted to pending (on credit)");
            setPaymentStatus('PENDING');
            setAccountId('');
            setIsRevertDialogOpen(false);
            router.push('/dashboard/payments');
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to revert payment");
        } finally {
            setActionLoading(false);
        }
    };

    const handleDeletePayment = async () => {
        setActionLoading(true);
        try {
            await api.delete(`/payments/${params.id}`);
            toast.success("Payment deleted successfully");
            setIsDeleteDialogOpen(false);
            router.push('/dashboard/payments');
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to delete payment");
            setActionLoading(false);
        }
    };

    // Show skeleton loading while data is loading
    if (dataLoading) {
        return (
            <div className="flex flex-1 flex-col gap-6 p-6 pt-0 max-w-5xl w-full">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Skeleton className="h-10 w-10" />
                        <div className="space-y-2">
                            <Skeleton className="h-5 w-32" />
                            <Skeleton className="h-4 w-48" />
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <Skeleton className="h-7 w-24" />
                        <Skeleton className="h-8 w-32" />
                    </div>
                </div>

                <Skeleton className="h-10 w-48" />

                <Card className="border-destructive/10 shadow-sm bg-destructive/5">
                    <div className="bg-muted/30 p-6 border-b border-border space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                            <div className="space-y-2">
                                <Skeleton className="h-4 w-24" />
                                <Skeleton className="h-10 w-full" />
                            </div>
                            <div className="space-y-2 md:col-span-2">
                                <Skeleton className="h-4 w-32" />
                                <Skeleton className="h-10 w-full" />
                            </div>
                            <div className="space-y-2">
                                <Skeleton className="h-4 w-20" />
                                <Skeleton className="h-10 w-full" />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <Skeleton className="h-4 w-24" />
                                <Skeleton className="h-10 w-full" />
                            </div>
                            <div className="space-y-2">
                                <Skeleton className="h-4 w-28" />
                                <Skeleton className="h-10 w-full" />
                            </div>
                        </div>
                    </div>
                    <div className="p-6 space-y-4">
                        <Skeleton className="h-6 w-full" />
                        <Skeleton className="h-6 w-full" />
                        <Skeleton className="h-6 w-2/3" />
                    </div>
                    <div className="bg-muted/30 p-6 border-t border-border">
                        <Skeleton className="h-10 w-32" />
                    </div>
                </Card>
            </div>
        );
    }

    if (isLocked) {
        return (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center">
                <p className="text-sm font-medium text-destructive">Editing is disabled</p>
                <p className="text-sm text-muted-foreground">{LOCKED_CATEGORY_MESSAGE}</p>
                <Button variant="outline" size="sm" onClick={() => router.push('/dashboard/payments')}>
                    Back to Payments
                </Button>
            </div>
        );
    }

    return (
        <div className="flex flex-1 flex-col gap-6 p-4 pt-8 md:p-8 bg-muted/40 min-h-[calc(100vh-4rem)] max-w-5xl  w-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3 sm:items-center sm:gap-4">
                    <Button variant="ghost" size="icon" onClick={() => router.back()} className="mt-1 sm:mt-0"><ArrowLeft className="h-5 w-5" /></Button>
                    <div>
                        <span className="inline-flex h-6 w-fit items-center rounded-full bg-accent px-3 text-xs font-semibold uppercase tracking-wider text-accent-foreground">
                            {isCompleted ? "Expense · Edit Payment" : "Expense · Credit"}
                        </span>
                        <h2 className="text-2xl sm:text-4xl font-bold tracking-tight mt-2">
                            {isCompleted ? "Update Payment" : "Update Record (On Credit)"}
                        </h2>
                        <p className="text-muted-foreground text-sm mt-1">
                            {isCompleted ? "Modify payment details." : "Modify the credit record details."}
                        </p>
                    </div>
                </div>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
                    {/* Status Badge */}
                    <Badge 
                        variant={paymentStatus === 'COMPLETED' ? 'default' : paymentStatus === 'PENDING' ? 'outline' : 'destructive'}
                        className={`px-3 py-1 text-sm ${
                            paymentStatus === 'COMPLETED' ? 'bg-chart-1/10 text-chart-1 hover:bg-chart-1/10' : 
                            paymentStatus === 'PENDING' ? 'bg-chart-2/10 text-chart-2 hover:bg-chart-2/10' : 
                            'bg-destructive/10 text-destructive hover:bg-destructive/10'
                        }`}
                    >
                        {paymentStatus === 'COMPLETED' ? '✓ Completed' : paymentStatus === 'PENDING' ? '⏳ Pending' : '🗑️ Deleted'}
                    </Badge>
                    <div className="flex flex-col items-start sm:items-end gap-1">
                        <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Voucher No</span>
                        <span className="text-xl font-mono font-bold text-destructive bg-destructive/10 px-3 py-1 rounded-md border border-destructive/20">{receiptNo || 'Loading...'}</span>
                    </div>
                </div>
            </div>

            {/* Action Buttons for Pending/Completed Payments - Hide for DELETED */}
            {paymentStatus !== 'DELETED' && (
                <div className="flex flex-wrap gap-2">
                    <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive" onClick={() => setIsDeleteDialogOpen(true)} disabled={actionLoading || isLocked} title={isLocked ? LOCKED_CATEGORY_MESSAGE : 'Delete'}>
                        <Trash2 className="h-4 w-4 mr-1" /> Delete
                    </Button>
                </div>
            )}

            <Card className="border-border shadow-sm bg-card">
                {/* Payment Status Toggle - Top of the voucher */}
                <div className="bg-muted/30 p-4 sm:p-6 border-b border-border">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5">
                            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Payment Status</Label>
                            <p className="text-xs text-muted-foreground max-w-xl">
                                {isCompleted
                                    ? "Completed — the amount was deducted from the selected account."
                                    : "Pending — recorded as a credit (goods received on credit). No account is debited until it is settled later."}
                            </p>
                        </div>
                        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 shrink-0">
                            <span className={`text-xs font-semibold ${!isCompleted ? 'text-chart-4' : 'text-muted-foreground'}`}>Pending</span>
                            <Switch
                                checked={isCompleted}
                                onCheckedChange={handleStatusToggle}
                                disabled={paymentStatus === 'DELETED'}
                                className="data-[state=checked]:bg-primary"
                            />
                            <span className={`text-xs font-semibold ${isCompleted ? 'text-chart-1' : 'text-muted-foreground'}`}>Completed</span>
                        </div>
                    </div>
                </div>

                {/* Header Section: Voucher Details */}
                <div className="bg-muted/30 p-4 sm:p-6 border-b border-border">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-x-6 gap-y-5">
                        <div className="space-y-1 md:col-span-2">
                            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                {isCompleted ? "Payment Date" : "Record Date"}
                            </Label>
                            <Popover open={dateOpen} onOpenChange={setDateOpen}>
                                <PopoverTrigger asChild>
                                    <Button
                                        variant={"ghost"}
                                        className={cn(
                                            "w-full justify-start text-left font-normal rounded-none border-0 border-b-2 border-input bg-transparent px-0 py-3 h-auto shadow-none",
                                            !date && "text-muted-foreground"
                                        )}
                                    >
                                        <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                                        {date ? format(date, "PPP") : <span>Pick a date</span>}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0">
                                    <Calendar
                                        mode="single"
                                        selected={date}
                                        onSelect={(d) => {
                                            if (d) {
                                                // Keep the current time of day on the picked date
                                                const now = new Date();
                                                const merged = new Date(d);
                                                merged.setHours(now.getHours(), now.getMinutes(), 0, 0);
                                                setDate(merged);
                                            }
                                            setDateOpen(false);
                                        }}
                                        initialFocus
                                    />
                                </PopoverContent>
                            </Popover>
                            <p className="text-[10px] text-muted-foreground pt-1">
                                {date ? `Time on voucher: ${format(date, 'h:mm a')}` : 'Time is recorded automatically as the current time.'}
                            </p>
                        </div>

                        <div className="space-y-1 md:col-span-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Category</Label>
                                <Dialog open={isCategoryDialogOpen} onOpenChange={setIsCategoryDialogOpen}>
                                    <DialogTrigger asChild>
                                        <Button variant="ghost" size="icon" className="h-5 w-5 -mr-1 text-destructive hover:text-destructive hover:bg-destructive/10">
                                            <Plus className="h-3 w-3" />
                                        </Button>
                                    </DialogTrigger>
                                    <DialogContent className="sm:max-w-[420px]">
                                        <DialogHeader>
                                            <DialogTitle>Create New Category</DialogTitle>
                                            <DialogDescription>Add a new expense category to the list.</DialogDescription>
                                        </DialogHeader>
                                        <div className="py-4 space-y-1">
                                            <Label htmlFor="catName" className="mb-1 block">Category Name</Label>
                                            <Input
                                                id="catName"
                                                className={underlineInput}
                                                value={newCategoryName}
                                                onChange={(e) => setNewCategoryName(e.target.value)}
                                                placeholder="e.g. Office Supplies"
                                            />
                                        </div>
                                        <DialogFooter className="gap-2 sm:justify-end">
                                            <Button variant="outline" onClick={() => setIsCategoryDialogOpen(false)}>Cancel</Button>
                                            <Button onClick={handleCreateCategory} disabled={creatingCategory} className="w-full sm:w-auto">
                                                {creatingCategory ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'Create'}
                                            </Button>
                                        </DialogFooter>
                                    </DialogContent>
                                </Dialog>
                            </div>
                            <Select value={categoryId} onValueChange={setCategoryId}>
                                <SelectTrigger className="w-full rounded-none border-0 border-b-2 border-input bg-transparent px-0 py-3 h-auto shadow-none">
                                    <SelectValue placeholder="Expense Category" />
                                </SelectTrigger>
                                <SelectContent>
                                    {categories.map(cat => (
                                        <SelectItem key={cat._id} value={cat._id}>{cat.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1 md:col-span-2">
                            {isCompleted ? (
                                <>
                                    <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Paid From (Account)</Label>
                                    <Select value={accountId} onValueChange={setAccountId}>
                                        <SelectTrigger className="w-full rounded-none border-0 border-b-2 border-input bg-transparent px-0 py-3 h-auto shadow-none">
                                            <SelectValue placeholder="Select Bank/Cash Account" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {accounts.map(acc => (
                                                <SelectItem key={acc._id} value={acc._id}>
                                                    <span className="flex justify-between w-full gap-4">
                                                        <span>{acc.name}</span>
                                                        <span className="text-muted-foreground font-mono">₹{acc.balance.toLocaleString()}</span>
                                                    </span>
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </>
                            ) : (
                                <>
                                    <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Settlement (On Credit)</Label>
                                    <div className="flex items-center gap-2 border-b-2 border-dashed border-input px-0 py-3 h-auto">
                                        <CreditCard className="h-4 w-4 text-muted-foreground" />
                                        <span className="text-sm text-muted-foreground">
                                            No account.
                                        </span>
                                    </div>
                                </>
                            )}
                        </div>

                        <div className="space-y-1 md:col-span-2">
                            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                {isCompleted ? "Paid To (Payee)" : "From"}
                            </Label>
                            <Input
                                placeholder={isCompleted ? "Enter Name of Person or Entity..." : "Enter Supplier / Vendor Name..."}
                                className={underlineInput}
                                value={payee}
                                onChange={(e) => setPayee(e.target.value)}
                            />
                        </div>

                        <div className="space-y-1 md:col-span-2">
                            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Contact Number</Label>
                            <Input
                                placeholder="Enter Mobile Number..."
                                className={underlineInput}
                                value={payeeContact}
                                onChange={(e) => setPayeeContact(e.target.value)}
                            />
                        </div>
                    </div>
                </div>

                {/* Ledger Table Section */}
                <div className="p-0">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left min-w-[560px]">
                            <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b border-border">
                                <tr>
                                    <th className="px-4 sm:px-6 py-3 w-12 text-center">#</th>
                                    <th className="px-4 sm:px-6 py-3">Particulars (Item Description)</th>
                                    <th className="px-4 sm:px-6 py-3 w-48 text-right">Amount (₹)</th>
                                    <th className="px-4 sm:px-6 py-3 w-16"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {items.map((item, index) => (
                                    <tr key={index} className="group hover:bg-muted/30 transition-colors">
                                        <td className="px-4 sm:px-6 py-2 text-center text-muted-foreground font-mono text-xs">{index + 1}</td>
                                        <td className="px-4 sm:px-6 py-2">
                                            <Input
                                                placeholder="Enter item description..."
                                                className="border-0 bg-transparent shadow-none focus-visible:ring-0 focus-visible:bg-muted px-2 h-8 rounded-sm border-b border-transparent focus-visible:border-primary transition-all placeholder:text-muted-foreground/50"
                                                value={item.description}
                                                onChange={(e) => {
                                                    const newItems = [...items];
                                                    newItems[index].description = e.target.value;
                                                    setItems(newItems);
                                                }}
                                            />
                                        </td>
                                        <td className="px-4 sm:px-6 py-2">
                                            <Input
                                                type="number"
                                                placeholder="0.00"
                                                className="border-0 bg-transparent shadow-none focus-visible:ring-0 focus-visible:bg-muted px-2 h-8 rounded-sm border-b border-transparent focus-visible:border-primary transition-all text-right font-mono"
                                                value={item.amount}
                                                onChange={(e) => {
                                                    const newItems = [...items];
                                                    newItems[index].amount = e.target.value;
                                                    setItems(newItems);
                                                }}
                                            />
                                        </td>
                                        <td className="px-4 sm:px-6 py-2 text-right">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-6 w-6 text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-destructive hover:bg-destructive/10"
                                                onClick={() => {
                                                    const newItems = [...items];
                                                    newItems.splice(index, 1);
                                                    setItems(newItems);
                                                }}
                                                tabIndex={-1}
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot className="bg-muted/20 border-t border-border">
                                <tr>
                                    <td colSpan={2} className="px-4 sm:px-6 py-3">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => setItems([...items, { description: '', amount: '' }])}
                                            className="text-destructive hover:text-destructive hover:bg-destructive/10 -ml-2"
                                        >
                                            <Plus className="h-4 w-4 mr-1" /> Add Expected Line
                                        </Button>
                                    </td>
                                    <td className="px-4 sm:px-6 py-3 text-right">
                                        <div className="flex flex-col">
                                            <span className="text-[10px] text-muted-foreground uppercase tracking-wide">
                                                {isCompleted ? "Total Amount" : "Amount Payable"}
                                            </span>
                                            <span className="text-lg font-bold text-foreground font-mono">
                                                ₹{items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </span>
                                        </div>
                                    </td>
                                    <td></td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>

                {/* Footer Section: Narration & Actions */}
                <div className="bg-muted/30 p-4 sm:p-6 border-t border-border space-y-4">
                    <div className="space-y-1">
                        <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                            {isCompleted ? "Narration / Remarks" : "Notes / Terms (Optional)"}
                        </Label>
                        <Input
                            placeholder={isCompleted
                                ? "Any additional notes or remarks for this voucher..."
                                : "Record terms, due date or settlement notes..."}
                            className={underlineInput}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                        />
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                        <Button variant="outline" size="lg" className="w-full sm:w-auto" onClick={() => router.back()} disabled={loading}>
                            Cancel
                        </Button>
                        <Button size="lg" className="w-full sm:w-auto shadow-sm bg-primary hover:bg-primary/90" onClick={async () => {
                            if (!date || !categoryId) {
                                toast.error("Please fill required fields (Date, Category)");
                                return;
                            }

                            if (isCompleted && !accountId) {
                                toast.error("Please select the account the payment is made from");
                                return;
                            }

                            const validItems = items.filter(i => i.amount && Number(i.amount) > 0);
                            if (validItems.length === 0) {
                                toast.error("Please add at least one valid item amount");
                                return;
                            }

                            setLoading(true);
                            try {
                                await api.put(`/payments/${params.id}`, {
                                    date,
                                    accountId: isCompleted ? accountId : undefined,
                                    categoryId,
                                    payee,
                                    payeeContact, // Added
                                    description,
                                    items: validItems
                                });
                                toast.success("Voucher Updated Successfully");
                                router.push('/dashboard/payments');
                            } catch (error: any) {
                                toast.error(error.response?.data?.message || "Failed to update payment");
                            } finally {
                                setLoading(false);
                            }
                        }} disabled={loading}>
                            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                            {isCompleted ? 'Update Payment' : 'Update record'}
                        </Button>
                    </div>
                </div>
            </Card>

            {/* Complete a pending (credit) payment */}
            <Dialog open={isCompleteDialogOpen} onOpenChange={setIsCompleteDialogOpen}>
                <DialogContent className="sm:max-w-[450px]">
                    <DialogHeader>
                        <DialogTitle>Complete Payment</DialogTitle>
                        <DialogDescription>
                            Settle this credit payment now — choose the account it is paid from and when it was paid.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-1">
                            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Paid From (Account)</Label>
                            <Select value={settleAccountId} onValueChange={setSettleAccountId}>
                                <SelectTrigger className="w-full">
                                    <SelectValue placeholder="Select Bank/Cash Account" />
                                </SelectTrigger>
                                <SelectContent>
                                    {accounts.map(acc => (
                                        <SelectItem key={acc._id} value={acc._id}>
                                            <span className="flex justify-between w-full gap-4">
                                                <span>{acc.name}</span>
                                                <span className="text-muted-foreground font-mono">₹{acc.balance.toLocaleString()}</span>
                                            </span>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Payment Date</Label>
                                <Popover open={settleDateOpen} onOpenChange={setSettleDateOpen}>
                                    <PopoverTrigger asChild>
                                        <Button variant="outline" className="w-full justify-start text-left font-normal">
                                            <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                                            {settleDate ? format(settleDate, "PPP") : <span>Pick a date</span>}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0">
                                        <Calendar
                                            mode="single"
                                            selected={settleDate}
                                            onSelect={(d) => {
                                                if (d) mergeSettleDay(d);
                                                setSettleDateOpen(false);
                                            }}
                                            initialFocus
                                        />
                                    </PopoverContent>
                                </Popover>
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Time</Label>
                                <div className="flex h-9 items-center rounded-md border border-input bg-muted/40 px-3 text-sm text-muted-foreground">
                                    {settleDate ? format(settleDate, 'h:mm a') : '--'}
                                </div>
                                <p className="text-[10px] text-muted-foreground">Current time is recorded automatically.</p>
                            </div>
                        </div>
                    </div>
                    <DialogFooter className="gap-2 sm:justify-end">
                        <Button variant="outline" onClick={() => setIsCompleteDialogOpen(false)} disabled={actionLoading}>Cancel</Button>
                        <Button onClick={handleMarkAsPaid} disabled={actionLoading}>
                            {actionLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />}
                            Mark as Paid
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Revert a completed payment back to a pending credit */}
            <AlertDialog open={isRevertDialogOpen} onOpenChange={setIsRevertDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Revert to Pending?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This voucher was completed. Reverting it will return the amount to the account it was paid from and turn it back into a credit record.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={actionLoading}>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleRevertToPending} disabled={actionLoading}>
                            {actionLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                            Revert to Pending
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Delete Payment Confirmation Dialog */}
            <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete Payment</AlertDialogTitle>
                        <AlertDialogDescription>
                            Are you sure you want to delete this payment? This action cannot be undone and will reverse the account balance if the payment was completed.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={actionLoading}>Cancel</AlertDialogCancel>
                        <AlertDialogAction 
                            onClick={handleDeletePayment} 
                            disabled={actionLoading}
                            className="bg-destructive hover:bg-destructive/90"
                        >
                            {actionLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                            Yes, Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
