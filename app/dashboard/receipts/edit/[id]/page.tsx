'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Calendar as CalendarIcon, ArrowLeft, Plus, Trash2, Save, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import api from '@/lib/axios';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { isLockedCategory, LOCKED_CATEGORY_MESSAGE } from '@/lib/locked-categories';

const underlineInput = "h-auto rounded-none border-0 border-b-2 border-input bg-transparent px-0 py-3 text-base shadow-none transition-colors placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-0 md:text-base";

export default function EditReceiptPage() {
    const router = useRouter();
    const params = useParams();
    const [loading, setLoading] = useState(false);
    const [initialLoading, setInitialLoading] = useState(true);
    const [isLocked, setIsLocked] = useState(false);
    const [accounts, setAccounts] = useState<any[]>([]);
    const [categories, setCategories] = useState<any[]>([]);

    // Form State
    const [date, setDate] = useState<Date>(new Date());
    const [dateOpen, setDateOpen] = useState(false);
    const [accountId, setAccountId] = useState('');
    const [categoryId, setCategoryId] = useState('');
    const [payer, setPayer] = useState('');
    const [payerContact, setPayerContact] = useState(''); // Added
    const [description, setDescription] = useState('');

    // Inline Category Creation
    const [isCatDialogOpen, setIsCatDialogOpen] = useState(false);
    const [newCatName, setNewCatName] = useState('');
    const [newCatDesc, setNewCatDesc] = useState('');

    const handleCreateCategory = async () => {
        if (!newCatName.trim()) {
            toast.error("Category name required");
            return;
        }
        try {
            const { data } = await api.post('/receipts/categories', { name: newCatName, description: newCatDesc });
            setCategories([...categories, data.data]);
            setCategoryId(data.data._id); // Auto-select
            toast.success("Category created");
            setIsCatDialogOpen(false);
            setNewCatName('');
            setNewCatDesc('');
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to create category");
        }
    };
    const [items, setItems] = useState<{ description: string, amount: string }[]>([
        { description: '', amount: '' }
    ]);
    const [receiptNo, setReceiptNo] = useState('');

    useEffect(() => {
        if (!params?.id) return;

        const loadData = async () => {
            try {
                const [accRes, catRes, dataRes] = await Promise.all([
                    api.get('/accounts'),
                    api.get('/receipts/categories'),
                    api.get(`/receipts/${params.id}`)
                ]);
                setAccounts(accRes.data.data);
                setCategories(catRes.data.data);

                const receipt = dataRes.data.data;

                // Security deposit receipts are system generated and cannot be edited
                if (isLockedCategory(receipt.category?.name)) {
                    setIsLocked(true);
                    toast.error(LOCKED_CATEGORY_MESSAGE);
                    router.push('/dashboard/receipts');
                    return;
                }

                setDate(new Date(receipt.date));
                setAccountId(receipt.account?._id || receipt.account);
                setCategoryId(receipt.category?._id || receipt.category);
                setPayer(receipt.payer);
                setPayerContact(receipt.payerContact || ''); // Added
                setDescription(receipt.description);
                setItems(receipt.items.map((i: any) => ({ description: i.description, amount: String(i.amount) })));
                setReceiptNo(receipt.receiptNo);

            } catch (error) {
                toast.error("Failed to load receipt data");
            } finally {
                setInitialLoading(false);
            }
        };
        loadData();
    }, [params, params?.id]);

    const handleAddItem = () => {
        setItems([...items, { description: '', amount: '' }]);
    };

    const handleRemoveItem = (index: number) => {
        if (items.length === 1) {
            setItems([{ description: '', amount: '' }]);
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

    const handleSubmit = async () => {
        if (!accountId || !categoryId || !payer) {
            toast.error("Please fill all required fields");
            return;
        }

        const validItems = items.filter(i => i.description && i.amount);
        if (validItems.length === 0) {
            toast.error("Please enter at least one item");
            return;
        }

        setLoading(true);
        try {
            await api.put(`/receipts/${params.id}`, {
                date,
                accountId,
                categoryId,
                payer,
                payerContact, // Added
                description,
                items: validItems.map(i => ({ description: i.description, amount: Number(i.amount) }))
            });
            toast.success("Receipt Updated");
            router.push('/dashboard/receipts');
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to update receipt");
        } finally {
            setLoading(false);
        }
    };

    if (initialLoading) return <div className="flex flex-1 items-center justify-center p-10"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

    if (isLocked) {
        return (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center">
                <p className="text-sm font-medium text-destructive">Editing is disabled</p>
                <p className="text-sm text-muted-foreground">{LOCKED_CATEGORY_MESSAGE}</p>
                <Button variant="outline" size="sm" onClick={() => router.push('/dashboard/receipts')}>
                    Back to Receipts
                </Button>
            </div>
        );
    }

    return (
        <div className="flex flex-1 flex-col gap-6 p-4 pt-8 md:p-8 bg-muted/40 min-h-[calc(100vh-4rem)] max-w-5xl w-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3 sm:items-center sm:gap-4">
                    <Button variant="ghost" size="icon" onClick={() => router.back()} className="mt-1 sm:mt-0"><ArrowLeft className="h-5 w-5" /></Button>
                    <div>
                        <span className="inline-flex h-6 w-fit items-center rounded-full bg-accent px-3 text-xs font-semibold uppercase tracking-wider text-accent-foreground">
                            Income · Edit Receipt
                        </span>
                        <h2 className="text-2xl sm:text-4xl font-bold tracking-tight mt-2">Update Receipt</h2>
                        <p className="text-muted-foreground text-sm mt-1">Edit the existing income entry.</p>
                    </div>
                </div>
                <div className="flex flex-col items-start sm:items-end gap-1">
                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Receipt No</span>
                    <span className="text-xl font-mono font-bold bg-chart-1/10 text-chart-1 px-3 py-1 rounded-md border border-chart-1/20">{receiptNo}</span>
                </div>
            </div>

            <Card className="border-border shadow-sm bg-card">
                <div className="bg-muted/30 p-4 sm:p-6 border-b border-border">
                    <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-4">
                        {/* Receipt Date */}
                        <div className="space-y-1 md:col-span-2">
                            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Receipt Date</Label>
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
                                                merged.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), 0);
                                                setDate(merged);
                                            }
                                            setDateOpen(false);
                                        }}
                                        initialFocus
                                    />
                                </PopoverContent>
                            </Popover>
                        </div>

                        {/* Deposit To */}
                        <div className="space-y-1 md:col-span-2">
                            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Deposit To</Label>
                            <Select value={accountId} onValueChange={setAccountId}>
                                <SelectTrigger className="w-full rounded-none border-0 border-b-2 border-input bg-transparent px-0 py-3 h-auto shadow-none">
                                    <SelectValue placeholder="Select Account" />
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

                        {/* Category */}
                        <div className="space-y-1 md:col-span-2">
                            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Category</Label>
                            <div className="flex items-end gap-2">
                                <Select value={categoryId} onValueChange={setCategoryId}>
                                    <SelectTrigger className="w-full rounded-none border-0 border-b-2 border-input bg-transparent px-0 py-3 h-auto shadow-none">
                                        <SelectValue placeholder="Category" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {categories.map(cat => (
                                            <SelectItem key={cat._id} value={cat._id}>{cat.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="mb-0.5 h-9 w-9 shrink-0 text-muted-foreground hover:text-primary"
                                    onClick={() => setIsCatDialogOpen(true)}
                                    type="button"
                                >
                                    <Plus className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>

                        {/* Received From */}
                        <div className="space-y-1 md:col-span-2">
                            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Received From</Label>
                            <Input
                                placeholder="Enter Name..."
                                className={underlineInput}
                                value={payer}
                                onChange={(e) => setPayer(e.target.value)}
                            />
                        </div>

                        {/* Contact Number */}
                        <div className="space-y-1 md:col-span-2">
                            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Contact Number</Label>
                            <Input
                                placeholder="Enter Mobile Number..."
                                className={underlineInput}
                                value={payerContact}
                                onChange={(e) => setPayerContact(e.target.value)}
                            />
                        </div>
                    </div>
                </div>

                <div className="p-0">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left min-w-[560px]">
                            <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b border-border">
                                <tr>
                                    <th className="px-4 sm:px-6 py-3 w-12 text-center">#</th>
                                    <th className="px-4 sm:px-6 py-3">Particulars</th>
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
                                                placeholder="Description..."
                                                className="border-0 bg-transparent shadow-none px-2 h-8 rounded-sm"
                                                value={item.description}
                                                onChange={(e) => handleItemChange(index, 'description', e.target.value)}
                                            />
                                        </td>
                                        <td className="px-4 sm:px-6 py-2">
                                            <Input
                                                type="number"
                                                placeholder="0.00"
                                                className="border-0 bg-transparent shadow-none px-2 h-8 rounded-sm text-right font-mono"
                                                value={item.amount}
                                                onChange={(e) => handleItemChange(index, 'amount', e.target.value)}
                                            />
                                        </td>
                                        <td className="px-4 sm:px-6 py-2 text-right">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-6 w-6 text-muted-foreground hover:text-destructive"
                                                onClick={() => handleRemoveItem(index)}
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
                                        <Button variant="ghost" size="sm" onClick={handleAddItem} className="text-chart-1 hover:text-chart-1 hover:bg-chart-1/10 -ml-2">
                                            <Plus className="h-4 w-4 mr-1" /> Add Line
                                        </Button>
                                    </td>
                                    <td className="px-4 sm:px-6 py-3 text-right">
                                        <div className="flex flex-col">
                                            <span className="text-[10px] text-muted-foreground uppercase tracking-wide">Total Amount</span>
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

                <div className="bg-muted/30 p-4 sm:p-6 border-t border-border space-y-4">
                    <div className="space-y-1">
                        <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Remarks</Label>
                        <Input
                            placeholder="Notes..."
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
                            Update Receipt
                        </Button>
                    </div>
                </div>
            </Card>

            <Dialog open={isCatDialogOpen} onOpenChange={setIsCatDialogOpen}>
                <DialogContent className="sm:max-w-[420px]">
                    <DialogHeader>
                        <DialogTitle>Add New Category</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-5 py-4">
                        <div className="space-y-1">
                            <Label>Name</Label>
                            <Input placeholder="e.g. Donation" className={underlineInput} value={newCatName} onChange={(e) => setNewCatName(e.target.value)} />
                        </div>
                        <div className="space-y-1">
                            <Label>Description</Label>
                            <Input placeholder="Optional description" className={underlineInput} value={newCatDesc} onChange={(e) => setNewCatDesc(e.target.value)} />
                        </div>
                    </div>
                    <DialogFooter className="gap-2 sm:justify-end">
                        <Button variant="outline" onClick={() => setIsCatDialogOpen(false)}>Cancel</Button>
                        <Button onClick={handleCreateCategory} className="w-full sm:w-auto">Create Category</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
