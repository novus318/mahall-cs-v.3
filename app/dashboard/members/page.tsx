"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Input } from "@/components/ui/input"
import { Plus, Trash2, UserPlus, Loader2, Search, ChevronLeft, ChevronRight, Pencil, Download, Upload, FileDown, Eye, Settings2, Filter, X } from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { MemberDialog } from "@/components/dashboard/MemberDialog"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
// Ensure updateSubscription is imported
import { getMembers, deleteMember, importMembers, updateSubscription, getMemberPlaces } from "@/lib/api"
import { Badge } from "@/components/ui/badge"

interface Member {
    _id: string;
    customId: string;
    name: string;
    gender: string;
    dateOfBirth: string;
    house?: { name: string; customId: string };
    family?: { name: string; customId: string };
    mobile: string;
    place?: string;
    status?: string;
}

interface ImportResult {
    successCount: number;
    errorCount: number;
    errors: string[];
    warnings: string[];
}

export default function MembersPage() {
    const [members, setMembers] = useState<Member[]>([])
    const [loading, setLoading] = useState(true)
    const [isAddMemberOpen, setIsAddMemberOpen] = useState(false)
    const [editingMember, setEditingMember] = useState<Member | null>(null)

    // Import State
    const [isImportOpen, setIsImportOpen] = useState(false)
    const [importFile, setImportFile] = useState<File | null>(null)
    const [importing, setImporting] = useState(false)
    const [importResult, setImportResult] = useState<ImportResult | null>(null)

    // Pagination & Search
    const [page, setPage] = useState(1)
    const [totalPages, setTotalPages] = useState(1)
    const [search, setSearch] = useState("")
    const [total, setTotal] = useState(0)
    const [limit, setLimit] = useState(10)

    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
    const [deletingMemberId, setDeletingMemberId] = useState<string | null>(null)

    // Subscription State
    const [isSubscriptionOpen, setIsSubscriptionOpen] = useState(false)
    const [subscriptionMember, setSubscriptionMember] = useState<any>(null) // using any to bypass type strictness for now
    const [subscriptionData, setSubscriptionData] = useState({ frequency: "None", amount: 0 })

    // Filters
    const [frequencyFilter, setFrequencyFilter] = useState("ALL")
    const [educationFilter, setEducationFilter] = useState("ALL")
    const [bloodGroupFilter, setBloodGroupFilter] = useState("ALL")
    const [genderFilter, setGenderFilter] = useState("ALL")
    const [maritalStatusFilter, setMaritalStatusFilter] = useState("ALL")
    const [ageMinFilter, setAgeMinFilter] = useState<string>("")
    const [ageMaxFilter, setAgeMaxFilter] = useState<string>("")
    const [placeFilter, setPlaceFilter] = useState("ALL")
    const [places, setPlaces] = useState<string[]>([])

    // Load the configured member places (Settings → Member Places)
    useEffect(() => {
        const loadPlaces = async () => {
            try {
                const res: any = await getMemberPlaces()
                setPlaces(Array.isArray(res?.data) ? res.data : [])
            } catch (error) {
                console.error(error)
            }
        }
        loadPlaces()
    }, [])

    // Clear all filters
    const clearFilters = () => {
        setFrequencyFilter("ALL")
        setEducationFilter("ALL")
        setBloodGroupFilter("ALL")
        setGenderFilter("ALL")
        setMaritalStatusFilter("ALL")
        setAgeMinFilter("")
        setAgeMaxFilter("")
        setPlaceFilter("ALL")
        setSearch("")
    }

    // Check if any filter is active
    const hasActiveFilters = frequencyFilter !== "ALL" ||
        educationFilter !== "ALL" ||
        bloodGroupFilter !== "ALL" ||
        genderFilter !== "ALL" ||
        maritalStatusFilter !== "ALL" ||
        ageMinFilter !== "" ||
        ageMaxFilter !== "" ||
        placeFilter !== "ALL"

    const fetchMembers = async () => {
        setLoading(true)
        try {
            // Updated to pass pagination params and all filters
            const data = await getMembers({
                page,
                limit,
                search,
                frequency: frequencyFilter,
                education: educationFilter,
                bloodGroup: bloodGroupFilter,
                gender: genderFilter,
                maritalStatus: maritalStatusFilter,
                ageMin: ageMinFilter,
                ageMax: ageMaxFilter,
                place: placeFilter
            })
            if (Array.isArray(data)) {
                // Handle legacy response if backend ignores params or returns plain array
                setMembers(data as Member[])
                setTotal(data.length)
                setTotalPages(1) // No pagination info
            } else {
                // Expecting { members, page, pages, total }
                setMembers((data.members || []) as Member[])
                setPage(data.page || 1)
                setTotalPages(data.pages || 1)
                setTotal(data.total || 0)
            }
        } catch (error: any) {
            toast.error("Failed to fetch members")
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        const delayDebounceFn = setTimeout(() => {
            fetchMembers()
        }, 300)
        return () => clearTimeout(delayDebounceFn)
    }, [page, search, limit, frequencyFilter, educationFilter, bloodGroupFilter, genderFilter, maritalStatusFilter, ageMinFilter, ageMaxFilter, placeFilter])

    const confirmDelete = (id: string) => {
        setDeletingMemberId(id)
        setIsDeleteDialogOpen(true)
    }

    const handleDelete = async () => {
        if (!deletingMemberId) return
        try {
            await deleteMember(deletingMemberId)
            toast.success("Member deleted successfully")
            setDeletingMemberId(null)
            setIsDeleteDialogOpen(false)
            fetchMembers()
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to delete member")
        }
    }



    const handleSubscriptionUpdate = async () => {
        if (!subscriptionMember) return;
        try {
            await updateSubscription('member', subscriptionMember._id, subscriptionData);
            toast.success("Member subscription updated");
            setIsSubscriptionOpen(false);
            fetchMembers();
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to update subscription");
        }
    }

    const openSubscriptionDialog = (member: any) => {
        setSubscriptionMember(member);
        setSubscriptionData({
            frequency: member.subscription?.frequency || "None",
            amount: member.subscription?.amount || 0
        });
        setIsSubscriptionOpen(true);
    }

    // ... imports ...

    const handleImport = async () => {
        if (!importFile) return;

        setImporting(true);
        setImportResult(null);
        try {
            const formData = new FormData();
            formData.append('file', importFile);

            // Assuming we need a new API method 'importMembers' in lib/api.ts
            // But for now let's use a direct fetch or assume it exists. 
            // Better to update api.ts next.
            const res = await importMembers(importFile); // Will implement this in api.ts

            setImportResult(res);

            if (res.successCount > 0) {
                toast.success(`Imported ${res.successCount} members.`);
                fetchMembers();
                // Do not close automatically so user can see results
            } else {
                toast.error("Import failed or no members added.");
            }
        } catch (error: any) {
            toast.error(error.message || "Import failed");
        } finally {
            setImporting(false);
        }
    }

    const downloadSample = () => {
        const headers = ["Name", "Gender", "HouseID", "FamilyID", "Mobile", "WhatsApp", "DOB", "BloodGroup", "MaritalStatus", "Education", "Madrassa", "Occupation", "Place", "ID_Aadhaar", "ID_DrivingLicense", "ID_VoterID", "ID_PAN", "ID_HealthCard", "RelatedMemberID", "Relationship"];
        const rows = [
            // SMP001: Standard Family (Head, Wife, Son)
            ["Ahmed SMP", "Male", "SMP001", "SMP", "0501111111", "0501111111", "1980-01-01", "A+", "Married", "Bachelors", "Other", "Engineer", "Dubai", "Yes", "Yes", "Yes", "Yes", "No", "", ""],
            ["Fatima SMP", "Female", "SMP001", "SMP", "0502222222", "", "1985-05-05", "O+", "Married", "Masters", "12", "Teacher", "Home", "Yes", "No", "Yes", "No", "No", "SMP00101", "Wife"],
            ["Ali SMP", "Male", "SMP001", "SMP", "0502222222", "", "2010-03-15", "A+", "Single", "Below 10", "Below 5", "Student", "Home", "No", "No", "No", "No", "No", "SMP00101", "Son"],

            // SMP002: Another Branch
            ["Yusuf SMP", "Male", "SMP002", "SMP", "0503333333", "", "1990-07-20", "B+", "Married", "Diploma", "10", "Technician", "Riyadh", "Yes", "Yes", "Yes", "No", "No", "", ""],

            // ANF001: Joint Family (Head, Brother, Father)
            ["Kareem ANF", "Male", "ANF001", "ANF", "0504444444", "", "1988-11-11", "AB+", "Married", "SSLC", "10", "Driver", "Local", "Yes", "Yes", "Yes", "No", "Yes", "", ""],
            ["Rahim ANF", "Male", "ANF001", "ANF", "0505555555", "", "1992-02-14", "O-", "Single", "Bachelors", "Other", "Accountant", "Local", "Yes", "Yes", "Yes", "Yes", "No", "ANF00101", "Brother"],
            ["Old Man ANF", "Male", "ANF001", "ANF", "0502222222", "", "1960-01-01", "A+", "Widowed", "Below 10", "Other", "Retired", "Home", "Yes", "No", "Yes", "No", "Yes", "ANF00101", "Father"],

            // ANF002
            ["Sameer ANF", "Male", "ANF002", "ANF", "0506666666", "", "1995-09-09", "B-", "Single", "Bachelors", "12", "Sales", "Doha", "Yes", "Yes", "Yes", "No", "No", "", ""],

            // 0IN001 & 0IN002: Independent Houses
            ["Independent John", "Male", "0IN001", "0IN", "0507777777", "", "1982-12-12", "O+", "Single", "Masters", "Other", "Doctor", "UK", "Yes", "Yes", "No", "Yes", "No", "", ""],
            ["Independent Jane", "Female", "0IN002", "0IN", "0508888888", "", "1990-04-04", "A-", "Divorced", "Bachelors", "10", "Nurse", "Local", "Yes", "No", "Yes", "No", "Yes", "", ""]
        ];
        const csvContent = [
            headers.join(","),
            ...rows.map(row => row.join(","))
        ].join("\n");

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", "members_import_template.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    return (
        <div className="flex flex-1 flex-col gap-6 p-4 pt-8 md:p-8 bg-muted/40 min-h-[calc(100vh-4rem)]">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <span className="inline-flex h-6 w-fit items-center rounded-full bg-accent px-3 text-xs font-semibold uppercase tracking-wider text-accent-foreground">
                        Management · Members
                    </span>
                    <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Members</h2>
                    <p className="mt-2 text-sm text-muted-foreground">Directory of all community members.</p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => {
                        setIsImportOpen(true)
                        setImportResult(null)
                        setImportFile(null)
                    }}>
                        <Upload className="mr-2 h-4 w-4" /> Import
                    </Button>
                    <Button variant="outline" size="sm" onClick={async () => {
                        try {
                            toast.info("Preparing export...")
                            const data = await getMembers({ page: 1, limit: 10000, search: "" })
                            const membersToExport = Array.isArray(data) ? data : (data.members || [])

                            if (membersToExport.length === 0) {
                                toast.warning("No members to export")
                                return
                            }

                            const headers = [
                                "ID", "Name", "Gender", "House", "Family", "Mobile", "WhatsApp", "DOB",
                                "BloodGroup", "MaritalStatus", "Education", "Madrassa", "Occupation", "Place",
                                "ID_Aadhaar", "ID_DrivingLicense", "ID_VoterID", "ID_PAN", "ID_HealthCard"
                            ]
                            const rows = membersToExport.map((m: any) => [
                                m.customId || "",
                                `"${m.name}"`,
                                m.gender || "",
                                `"${m.house?.name || ""}"`,
                                `"${m.family?.name || "Independent"}"`,
                                `"${m.mobile || ""}"`,
                                `"${m.whatsapp || ""}"`,
                                m.dateOfBirth ? new Date(m.dateOfBirth).toISOString().split('T')[0] : "",
                                m.bloodGroup || "",
                                m.maritalStatus || "",
                                m.education || "",
                                m.madrassa || "",
                                m.occupation || "",
                                m.place || "",
                                m.idCards?.aadhaar ? "Yes" : "No",
                                m.idCards?.drivingLicense ? "Yes" : "No",
                                m.idCards?.voterId ? "Yes" : "No",
                                m.idCards?.panCard ? "Yes" : "No",
                                m.idCards?.healthCard ? "Yes" : "No"
                            ])

                            const csvContent = [
                                headers.join(","),
                                ...rows.map((row: any[]) => row.join(","))
                            ].join("\n")

                            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
                            const link = document.createElement("a")
                            const url = URL.createObjectURL(blob)
                            link.setAttribute("href", url)
                            link.setAttribute("download", `members_export_${new Date().toISOString().split('T')[0]}.csv`)
                            document.body.appendChild(link)
                            link.click()
                            document.body.removeChild(link)
                            toast.success("Export started")
                        } catch (error) {
                            toast.error("Failed to export members")
                        }
                    }}>
                        <Download className="mr-2 h-4 w-4" /> Export
                    </Button>
                    <Button onClick={() => {
                        setEditingMember(null)
                        setIsAddMemberOpen(true)
                    }} size="sm">
                        <UserPlus className="mr-2 h-4 w-4" /> Add Member
                    </Button>
                </div>
            </div>

            <MemberDialog
                open={isAddMemberOpen}
                onOpenChange={(val) => {
                    setIsAddMemberOpen(val)
                    if (!val) setEditingMember(null)
                }}
                onSuccess={() => fetchMembers()}
                memberToEdit={editingMember}
            />

            {/* Import Dialog */}
            <Dialog open={isImportOpen} onOpenChange={setIsImportOpen}>
                <DialogContent className="sm:max-w-[600px]">
                    <DialogHeader>
                        <DialogTitle>Bulk Import Members</DialogTitle>
                        <DialogDescription>
                            Upload an Excel/CSV file. Use Member Custom IDs for relationships (FatherID, MotherID, SpouseID).
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-6 py-4">
                        <div className="flex flex-col gap-2">
                            <Label>1. Download Template</Label>
                            <Button variant="outline" onClick={downloadSample} className="w-full sm:w-auto self-start">
                                <FileDown className="mr-2 h-4 w-4" /> Download Sample CSV
                            </Button>
                        </div>
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="import-file">2. Upload File</Label>
                            <Input
                                id="import-file"
                                type="file"
                                accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
                                onChange={(e) => {
                                    setImportFile(e.target.files?.[0] || null)
                                    setImportResult(null)
                                }}
                            />
                        </div>
                        {importResult && (
                            <div className={cn(
                                "rounded-md px-4 py-3 text-sm border",
                                (importResult.errorCount > 0 || (importResult.warnings && importResult.warnings.length > 0)) ? "bg-muted/40 border-border" : "bg-chart-1/10 border-chart-1/20"
                            )}>
                                <div className="flex items-center justify-between mb-2">
                                    <div className="font-semibold flex items-center gap-2 text-sm">
                                        {(importResult.errorCount > 0 || (importResult.warnings && importResult.warnings.length > 0)) ? (
                                            <span className="text-chart-2">Completed with Issues</span>
                                        ) : (
                                            <span className="text-chart-1">Import Successful</span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-3 text-xs">
                                        <div className="flex items-center gap-1">
                                            <span className="text-muted-foreground">Added:</span>
                                            <span className="font-mono font-bold text-chart-1">{importResult.successCount || 0}</span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <span className="text-muted-foreground">Skipped:</span>
                                            <span className="font-mono font-bold text-destructive">{importResult.errorCount || 0}</span>
                                        </div>
                                    </div>
                                </div>

                                <ScrollArea className="h-[120px]">
                                    <div className="space-y-1">
                                        {importResult.errors?.map((e: string, i: number) => (
                                            <div key={`err-${i}`} className="text-[11px] text-destructive font-mono flex items-start gap-1.5 leading-tight">
                                                <span>•</span> <span>{e}</span>
                                            </div>
                                        ))}
                                        {importResult.warnings?.map((w: string, i: number) => (
                                            <div key={`warn-${i}`} className="text-[11px] text-chart-2 font-mono flex items-start gap-1.5 leading-tight">
                                                <span>•</span> <span>{w}</span>
                                            </div>
                                        ))}
                                    </div>
                                </ScrollArea>
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        {importResult ? (
                            <Button onClick={() => setIsImportOpen(false)}>Done</Button>
                        ) : (
                            <Button onClick={handleImport} disabled={!importFile || importing}>
                                {importing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                {importing ? "Importing..." : "Start Import"}
                            </Button>
                        )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete the member from the system.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <Card className="border shadow-sm">
                <CardHeader className="p-4 border-b bg-muted/40">
                    <div className="flex flex-col gap-4">
                        {/* Top row: Title and Search */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <CardTitle className="text-base font-semibold">All Members</CardTitle>
                                <CardDescription className="text-xs">
                                    Showing {members.length} of {total} records
                                </CardDescription>
                            </div>
                            <div className="relative w-full sm:w-64">
                                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    placeholder="Search by name, house, place..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="h-9 bg-background pl-9 text-sm"
                                />
                            </div>
                        </div>

                        {/* Filters Row */}
                        <div className="flex flex-wrap gap-2 items-center">
                            {/* Gender Filter */}
                            <Select value={genderFilter} onValueChange={setGenderFilter}>
                                <SelectTrigger className="h-8 w-[100px] text-xs bg-background">
                                    <SelectValue placeholder="Gender" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ALL">All Genders</SelectItem>
                                    <SelectItem value="Male">Male</SelectItem>
                                    <SelectItem value="Female">Female</SelectItem>
                                </SelectContent>
                            </Select>

                            {/* Blood Group Filter */}
                            <Select value={bloodGroupFilter} onValueChange={setBloodGroupFilter}>
                                <SelectTrigger className="h-8 w-[110px] text-xs bg-background">
                                    <SelectValue placeholder="Blood Group" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ALL">All Blood Groups</SelectItem>
                                    {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(bg => (
                                        <SelectItem key={bg} value={bg}>{bg}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            {/* Education Filter */}
                            <Select value={educationFilter} onValueChange={setEducationFilter}>
                                <SelectTrigger className="h-8 w-[110px] text-xs bg-background">
                                    <SelectValue placeholder="Education" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ALL">All Education</SelectItem>
                                    {["Below 10", "SSLC", "Pre-Degree", "Bachelors", "Diploma", "Masters", "Other"].map(edu => (
                                        <SelectItem key={edu} value={edu}>{edu}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            {/* Marital Status Filter */}
                            <Select value={maritalStatusFilter} onValueChange={setMaritalStatusFilter}>
                                <SelectTrigger className="h-8 w-[110px] text-xs bg-background">
                                    <SelectValue placeholder="Marital Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ALL">All Status</SelectItem>
                                    {["Single", "Married", "Divorced", "Widowed"].map(status => (
                                        <SelectItem key={status} value={status}>{status}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            {/* Age Filter */}
                            <div className="flex items-center gap-1">
                                <Input
                                    type="number"
                                    placeholder="Min Age"
                                    value={ageMinFilter}
                                    onChange={(e) => setAgeMinFilter(e.target.value)}
                                    className="h-8 w-[70px] text-xs"
                                    min="0"
                                />
                                <span className="text-muted-foreground text-xs">-</span>
                                <Input
                                    type="number"
                                    placeholder="Max Age"
                                    value={ageMaxFilter}
                                    onChange={(e) => setAgeMaxFilter(e.target.value)}
                                    className="h-8 w-[70px] text-xs"
                                    min="0"
                                />
                            </div>

                            {/* Subscription Filter */}
                            <Select value={frequencyFilter} onValueChange={setFrequencyFilter}>
                                <SelectTrigger className="h-8 w-[120px] text-xs bg-background">
                                    <SelectValue placeholder="Subscription" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ALL">All Subscriptions</SelectItem>
                                    <SelectItem value="Monthly">Monthly</SelectItem>
                                    <SelectItem value="Yearly">Yearly</SelectItem>
                                    <SelectItem value="None">None</SelectItem>
                                </SelectContent>
                            </Select>

                            {/* Current Place Filter */}
                            <Select value={placeFilter} onValueChange={setPlaceFilter}>
                                <SelectTrigger className="h-8 w-[140px] text-xs bg-background">
                                    <SelectValue placeholder="Place" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ALL">All Places</SelectItem>
                                    {places.map((p) => (
                                        <SelectItem key={p} value={p}>{p}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            {/* Clear Filters Button */}
                            {hasActiveFilters && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={clearFilters}
                                    className="h-8 text-xs"
                                >
                                    <X className="h-3 w-3 mr-1" /> Clear
                                </Button>
                            )}
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader className="bg-muted/40">
                            <TableRow className="hover:bg-transparent">
                                <TableHead className="w-[100px] h-9 text-xs font-semibold uppercase tracking-wider">ID</TableHead>
                                <TableHead className="h-9 text-xs font-semibold uppercase tracking-wider">Name</TableHead>
                                <TableHead className="h-9 text-xs font-semibold uppercase tracking-wider">House</TableHead>
                                <TableHead className="h-9 text-xs font-semibold uppercase tracking-wider">Family</TableHead>
                                <TableHead className="h-9 text-xs font-semibold uppercase tracking-wider">Mobile</TableHead>
                                <TableHead className="h-9 text-xs font-semibold uppercase tracking-wider">Place</TableHead>
                                <TableHead className="h-9 text-xs font-semibold uppercase tracking-wider">Subscription</TableHead>
                                <TableHead className="text-right h-9 text-xs font-semibold w-[140px] uppercase tracking-wider">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="h-24 text-center">
                                        <div className="flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
                                    </TableCell>
                                </TableRow>
                            ) : members.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="h-24 text-center text-sm text-muted-foreground">
                                        No members found.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                members.map((member) => {
                                    const isMovedOut = member.status === 'Moved Out';

                                    return (
                                        <TableRow key={member._id} className={cn(
                                            "hover:bg-muted/50 transition-colors",
                                            isMovedOut && "opacity-60 grayscale-[0.5] bg-muted/40"
                                        )}>
                                            <TableCell className="py-2 text-sm font-mono font-medium">{member.customId || "-"}</TableCell>
                                            <TableCell className="py-2">
                                                <div className="flex flex-col">
                                                    <div className="flex items-center gap-2">
                                                        <Link href={`/dashboard/members/${member._id}`} className={cn("text-sm font-medium hover:underline hover:text-primary transition-colors", isMovedOut && "line-through text-muted-foreground")}>
                                                            {member.name}
                                                        </Link>
                                                        {isMovedOut && (
                                                            <Badge variant="destructive" className="text-[9px] px-1 py-0 h-4 uppercase">Moved Out</Badge>
                                                        )}
                                                    </div>
                                                    <span className="text-[10px] text-muted-foreground">
                                                        {member.gender}, {new Date(member.dateOfBirth).getFullYear()}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="py-2 text-sm text-muted-foreground">
                                                {member.house ? (
                                                    <Link href={`/dashboard/houses/${(member.house as any)._id}`} className="hover:underline hover:text-primary transition-colors">
                                                        {member.house.name}
                                                    </Link>
                                                ) : (
                                                    "-"
                                                )}
                                            </TableCell>
                                            <TableCell className="py-2 text-sm text-muted-foreground">
                                                {member.family?.name || "Independent"}
                                            </TableCell>
                                            <TableCell className="py-2 text-sm text-muted-foreground font-mono">
                                                {member.mobile || "-"}
                                            </TableCell>
                                            <TableCell className="py-2 text-sm text-muted-foreground">
                                                {member.place || <span className="text-xs italic">-</span>}
                                            </TableCell>
                                            <TableCell className="py-2 text-sm">
                                                {(member as any).subscription?.frequency && (member as any).subscription?.frequency !== 'None' ? (
                                                    <div className="flex flex-col">
                                                        <span className={cn(
                                                            "text-xs font-medium px-1.5 py-0.5 rounded w-fit",
                                                            (member as any).subscription.frequency === 'Monthly' ? "bg-chart-3/10 text-chart-3" : "bg-chart-2/10 text-chart-2"
                                                        )}>
                                                            {(member as any).subscription.frequency}
                                                        </span>
                                                        <span className="text-[10px] text-muted-foreground font-mono mt-0.5">
                                                            ₹{(member as any).subscription.amount}
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground italic">None</span>
                                                )}
                                            </TableCell>
                                            <TableCell className="py-2 text-right">
                                                <div className="flex justify-end gap-1">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-7 w-7"
                                                        onClick={() => openSubscriptionDialog(member)}
                                                        disabled={isMovedOut}
                                                        title="Configure Subscription"
                                                    >
                                                        <Settings2 className="h-3.5 w-3.5 text-muted-foreground" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-7 w-7"
                                                        onClick={() => {
                                                            setEditingMember(member)
                                                            setIsAddMemberOpen(true)
                                                        }}
                                                        disabled={isMovedOut}
                                                        title="Edit Member"
                                                    >
                                                        <Pencil className="h-3.5 w-3.5 text-chart-2" />
                                                    </Button>
                                                    <Link href={`/dashboard/members/${member._id}`}>
                                                        <Button variant="ghost" size="icon" className="h-7 w-7 text-primary hover:text-primary">
                                                            <Eye className="h-3.5 w-3.5" />
                                                        </Button>
                                                    </Link>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-7 w-7 text-destructive hover:text-destructive"
                                                        onClick={() => confirmDelete(member._id)}
                                                        disabled={isMovedOut}
                                                        title="Delete Member"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    )
                                })
                            )}
                        </TableBody>
                    </Table>
                </CardContent>

                {/* Subscription Dialog */}
                <Dialog open={isSubscriptionOpen} onOpenChange={setIsSubscriptionOpen}>
                    <DialogContent className="sm:max-w-[425px]">
                        <DialogHeader>
                            <DialogTitle>Configure Subscription</DialogTitle>
                            <DialogDescription>
                                Set subscription frequency and amount for {subscriptionMember?.name}
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label className="text-right">Frequency</Label>
                                <div className="col-span-3">
                                    <Select
                                        value={subscriptionData.frequency}
                                        onValueChange={(val) => setSubscriptionData({ ...subscriptionData, frequency: val })}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select Frequency" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Monthly">Monthly</SelectItem>
                                            <SelectItem value="Yearly">Yearly</SelectItem>
                                            <SelectItem value="None">None</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label className="text-right">Amount</Label>
                                <div className="col-span-3 relative">
                                    <span className="absolute left-3 top-2.5 text-muted-foreground text-sm">₹</span>
                                    <Input
                                        type="number"
                                        value={subscriptionData.amount}
                                        onChange={(e) => setSubscriptionData({ ...subscriptionData, amount: parseFloat(e.target.value) || 0 })}
                                        className="pl-7"
                                    />
                                </div>
                            </div>
                        </div>
                        <DialogFooter>
                            <Button variant="outline" onClick={() => setIsSubscriptionOpen(false)}>Cancel</Button>
                            <Button onClick={handleSubscriptionUpdate}>Save Changes</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {/* Pagination Footer */}
                <div className="p-4 border-t grid grid-cols-3 sm:grid-cols-3 items-center gap-4 bg-muted/40">
                    <div className="flex items-center gap-2 justify-center sm:justify-start">
                        <p className="text-xs text-muted-foreground whitespace-nowrap">
                            Rows
                        </p>
                        <Input
                            type="number"
                            min="1"
                            className="h-8 w-[70px] bg-background"
                            value={limit}
                            onChange={(e) => {
                                const val = parseInt(e.target.value)
                                if (val > 0) {
                                    setLimit(val)
                                    setPage(1)
                                }
                            }}
                        />
                    </div>

                    <div className="hidden md:flex items-center justify-center text-xs text-muted-foreground">
                        Page {page} of {totalPages}
                    </div>

                    <div className="flex items-center gap-2 justify-center sm:justify-end">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setPage(p => Math.max(1, p - 1))}
                            disabled={page === 1 || loading}
                            className="h-8 w-8 p-0"
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                            disabled={page === totalPages || loading}
                            className="h-8 w-8 p-0"
                        >
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            </Card>
        </div>
    )
}
