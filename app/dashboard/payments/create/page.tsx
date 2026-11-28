'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Calendar as CalendarIcon, ArrowLeft, Plus, Trash2, Save, Loader2, IndianRupee, CreditCard } from 'lucide-react';
import { format } from 'date-fns';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import api from '@/lib/axios';
import { toast } from 'sonner';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

const underlineInput = "h-auto rounded-none border-0 border-b-2 border-input bg-transparent px-0 py-3 text-base shadow-none transition-colors placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-0 md:text-base";

export default function CreatePaymentPage() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [accounts, setAccounts] = useState<any[]>([]);
    const [categories, setCategories] = useState<any[]>([]);

    // Category Creation State
    const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState('');
    const [creatingCategory, setCreatingCategory] = useState(false);

    // Form State
    // `date` always carries BOTH the calendar date and the time (defaults to now)
    const [date, setDate] = useState<Date>(new Date());
    const [accountId, setAccountId] = useState('');
    const [categoryId, setCategoryId] = useState('');
    const [payee, setPayee] = useState('');
    const [payeeContact, setPayeeContact] = useState(''); // Added
    const [description, setDescription] = useState(''); // Narration
    const [isPaid, setIsPaid] = useState<boolean>(true); // Default: payment is completed immediately
    const [items, setItems] = useState<{ description: string, amount: string }[]>([
        { description: '', amount: '' },
        { description: '', amount: '' },
        { description: '', amount: '' }
    ]);
    const [nextReceipt, setNextReceipt] = useState('');

    useEffect(() => {
        const loadData = async () => {
            try {
                const [accRes, catRes, setRes] = await Promise.all([
                    api.get('/accounts'),
                    api.get('/payments/categories'),
                    api.get('/settings/payments')
                ]);
                setAccounts(accRes.data.data);
                setCategories(catRes.data.data);

                // Calculate Next Receipt for display
                const settings = setRes.data.data?.paymentSettings;
                if (settings) {
                    const nextStr = `${settings.receiptPrefix}${String(settings.receiptCurrentNumber).padStart(3, '0')}`;
                    setNextReceipt(nextStr);
                }
            } catch (error) {
                toast.error("Failed to load dependency data");
            }
        };
        loadData();
    }, []);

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

    const handleAddItem = () => {
        setItems([...items, { description: '', amount: '' }]);
    };

    const handleRemoveItem = (index: number) => {
        if (items.length === 1) {
            setItems([{ description: '', amount: '' }]); // Reset if last one
            return;
        }
        const newItems = items.filter((_, i) => i !== index);
        setItems(newItems);
    };

    const handleItemChange = (index: number, field: 'description' | 'amount', value: string) => {
        const newItems = [...items];
        newItems[index][field] = value;
        setItems(newItems);
    };

    const calculateTotal = () => {
        return items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    };

    // The voucher keeps the picked date together with the current time of day
    const [dateOpen, setDateOpen] = useState(false);

    const handleSubmit = async () => {
        if (!categoryId || !payee) {
            toast.error("Please fill all required fields (Category, Payee)");
            return;
        }

        // The account is only needed when the payment is settled (completed)
        if (isPaid && !accountId) {
            toast.error("Please select the account the payment is made from");
            return;
        }

        const validItems = items.filter(i => i.description && i.amount);
        if (validItems.length === 0) {
            toast.error("Please enter at least one item");
            return;
        }

        setLoading(true);
        try {
            await api.post('/payments', {
                date,
                accountId: isPaid ? accountId : undefined,
                categoryId,
                payee,
                payeeContact,
                description,
                isPaid,
                items: validItems.map(i => ({ description: i.description, amount: Number(i.amount) }))
            });
            toast.success(isPaid ? "Payment completed successfully" : "Purchase recorded as pending (on credit)");
            router.push('/dashboard/payments');
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to create payment");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex flex-1 flex-col gap-6 p-4 pt-8 md:p-8 bg-muted/40 min-h-[calc(100vh-4rem)] max-w-5xl w-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3 sm:items-center sm:gap-4">
                    <Button variant="ghost" size="icon" onClick={() => router.back()} className="mt-1 sm:mt-0"><ArrowLeft className="h-5 w-5" /></Button>
                    <div>
                        <span className="inline-flex h-6 w-fit items-center rounded-full bg-accent px-3 text-xs font-semibold uppercase tracking-wider text-accent-foreground">
                            {isPaid ? "Expense · New Payment" : "Expense · Credit Purchase"}
                        </span>
                        <h2 className="text-2xl sm:text-4xl font-bold tracking-tight mt-2">
                            {isPaid ? "Record Payment" : "Record Purchase (On Credit)"}
                        </h2>
                        <p className="text-muted-foreground text-sm mt-1">
                            {isPaid
                                ? "Capture a new expense or payment entry."
                                : "Capture goods or services received on credit — settle it later from an account."}
                        </p>
                    </div>
                </div>
                {nextReceipt && (
                    <div className="flex flex-col items-start sm:items-end gap-1">
                        <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Voucher No</span>
                        <span className="text-xl font-mono font-bold bg-destructive/10 text-destructive px-3 py-1 rounded-md border border-destructive/20">{nextReceipt}</span>
                    </div>
                )}
            </div>

            <Card className="border-border shadow-sm bg-card">
                {/* Payment Status Toggle - Top of the voucher */}
                <div className="bg-muted/30 p-4 sm:p-6 border-b border-border">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5">
                            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Payment Status</Label>
                            <p className="text-xs text-muted-foreground max-w-xl">
                                {isPaid
                                    ? "Completed — the amount is deducted from the selected account right away."
                                    : "Pending — recorded as a credit purchase (goods received on credit). No account is debited until it is settled later."}
                            </p>
                        </div>
                        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 shrink-0">
                            <span className={`text-xs font-semibold ${!isPaid ? 'text-chart-4' : 'text-muted-foreground'}`}>Pending</span>
                            <Switch
                                checked={isPaid}
                                onCheckedChange={setIsPaid}
                                className="data-[state=checked]:bg-primary"
                            />
                            <span className={`text-xs font-semibold ${isPaid ? 'text-chart-1' : 'text-muted-foreground'}`}>Completed</span>
                        </div>
                    </div>
                </div>

                {/* Header Section: Voucher Details */}
                <div className="bg-muted/30 p-4 sm:p-6 border-b border-border">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-x-6 gap-y-5">
                        <div className="space-y-1 md:col-span-2">
                            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                {isPaid ? "Payment Date" : "Purchase Date"}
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
                                Time is recorded automatically as the current time ({date ? format(date, 'h:mm a') : '--'}).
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
                            {isPaid ? (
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
                                            No account — the account is selected when this purchase is paid later.
                                        </span>
                                    </div>
                                </>
                            )}
                        </div>

                        <div className="space-y-1 md:col-span-2">
                            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                {isPaid ? "Paid To (Payee)" : "Purchased From (Supplier)"}
                            </Label>
                            <Input
                                placeholder={isPaid ? "Enter Name of Person or Entity..." : "Enter Supplier / Vendor Name..."}
                                className={underlineInput}
                                value={payee}
                                onChange={(e) => setPayee(e.target.value)}
                            />
                        </div>

                        <div className="space-y-1 md:col-span-2">
                            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Contact Number (Optional)</Label>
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
                                                onChange={(e) => handleItemChange(index, 'description', e.target.value)}
                                            />
                                        </td>
                                        <td className="px-4 sm:px-6 py-2">
                                            <Input
                                                type="number"
                                                placeholder="0.00"
                                                className="border-0 bg-transparent shadow-none focus-visible:ring-0 focus-visible:bg-muted px-2 h-8 rounded-sm border-b border-transparent focus-visible:border-primary transition-all text-right font-mono"
                                                value={item.amount}
                                                onChange={(e) => handleItemChange(index, 'amount', e.target.value)}
                                            />
                                        </td>
                                        <td className="px-4 sm:px-6 py-2 text-right">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-6 w-6 text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-destructive hover:bg-destructive/10"
                                                onClick={() => handleRemoveItem(index)}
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
                                            onClick={handleAddItem}
                                            className="text-destructive hover:text-destructive hover:bg-destructive/10 -ml-2"
                                        >
                                            <Plus className="h-4 w-4 mr-1" /> Add Expected Line
                                        </Button>
                                    </td>
                                    <td className="px-4 sm:px-6 py-3 text-right">
                                        <div className="flex flex-col">
                                            <span className="text-[10px] text-muted-foreground uppercase tracking-wide">
                                                {isPaid ? "Total Amount" : "Amount Payable"}
                                            </span>
                                            <span className="text-lg font-bold text-foreground font-mono">
                                                ₹{calculateTotal().toLocaleString(undefined, { minimumFractionDigits: 2 })}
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
                            {isPaid ? "Narration / Remarks" : "Notes / Terms (Optional)"}
                        </Label>
                        <Input
                            placeholder={isPaid
                                ? "Any additional notes or remarks for this voucher..."
                                : "Purchase terms, due date or settlement notes..."}
                            className={underlineInput}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                        />
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                        <Button variant="outline" size="lg" className="w-full sm:w-auto" onClick={() => router.back()} disabled={loading}>
                            Cancel
                        </Button>
                        <Button size="lg" className="w-full sm:w-auto shadow-sm bg-primary hover:bg-primary/90" onClick={handleSubmit} disabled={loading}>
                            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                            {isPaid ? 'Complete Payment' : 'Save as Pending (Credit)'}
                        </Button>
                    </div>
                </div>
            </Card>
        </div>
    );
}
