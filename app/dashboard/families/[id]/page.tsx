"use client"
// Imports
import { useEffect, useState, useCallback } from "react"
import { getFamily, getAllHouses, getAllMembers, createHouse, createMember, updateHouse } from "@/lib/api"
import { useParams, useRouter } from "next/navigation"
import { toast } from "sonner"
import { Plus, ArrowLeft, Home, Users, AlignJustify, Network, Pencil, Crown, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { MemberDialog } from "@/components/dashboard/MemberDialog"
import { MemberDetailsDialog } from "@/components/dashboard/MemberDetailsDialog"
import { FamilyTree } from "@/components/dashboard/FamilyTree"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion"

export default function FamilyDetailDashboard() {
    const { id } = useParams()
    const router = useRouter()

    // Data State
    const [loading, setLoading] = useState(true)
    const [family, setFamily] = useState<any>(null)
    const [houses, setHouses] = useState<any[]>([])
    const [members, setMembers] = useState<any[]>([])

    // Dialog States
    const [isAddHouseOpen, setIsAddHouseOpen] = useState(false)
    const [isAddMemberOpen, setIsAddMemberOpen] = useState(false)
    const [selectedHouseIdForAdd, setSelectedHouseIdForAdd] = useState<string | undefined>(undefined) // Track which house triggered add

    // State for Edits (Moved UP)
    const [editingMember, setEditingMember] = useState<any>(null)
    const [editingHouse, setEditingHouse] = useState<any>(null)
    const [isEditHouseOpen, setIsEditHouseOpen] = useState(false)

    // Forms State
    const [houseForm, setHouseForm] = useState({ name: "", address: "" })

    // Details View State
    const [selectedMember, setSelectedMember] = useState<any>(null)
    const [isDetailsOpen, setIsDetailsOpen] = useState(false)



    const fetchData = useCallback(async () => {
        try {
            const [famData, housesData, membersData] = await Promise.all([
                getFamily(id as string),
                getAllHouses({ family: id }),
                getAllMembers({ family: id })
            ])
            setFamily(famData)

            // Handle potentially paginated responses
            const housesList = Array.isArray(housesData) ? housesData : (housesData.houses || [])
            const membersList = Array.isArray(membersData) ? membersData : (membersData.members || [])

            setHouses(housesList)
            setMembers(membersList)

        } catch (error) {
            console.error(error)
            toast.error("Failed to load family data")
        } finally {
            setLoading(false)
        }
    }, [id])

    useEffect(() => {
        if (id) fetchData()
    }, [id, fetchData])

    // -- Handlers --
    const handleCreateHouse = async (e: React.FormEvent) => {
        e.preventDefault()
        try {
            await createHouse({
                ...houseForm,
                familyId: id // Pre-filled
            })
            toast.success("House created successfully")
            setIsAddHouseOpen(false)
            setHouseForm({ name: "", address: "" })
            fetchData() // Refresh
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to create house")
        }
    }



    // Handlers (Moved UP)
    const handleSetHeadOfHouse = async (houseId: string, memberId: string) => {
        try {
            await updateHouse(houseId, { head: memberId })
            toast.success("Head of House updated")
            fetchData()
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to set Head of House")
        }
    }

    const handleUpdateHouse = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!editingHouse) return
        try {
            await updateHouse(editingHouse._id, {
                name: houseForm.name,
                address: houseForm.address
            })
            toast.success("House updated")
            setIsEditHouseOpen(false)
            setEditingHouse(null)
            fetchData()
        } catch (error: any) {
            toast.error("Failed to update house")
        }
    }

    const handleMemberClick = useCallback((memberId: string) => {
        router.push(`/dashboard/members/${memberId}`)
    }, [router])

    const handleTreeNodeClick = useCallback((node: any) => {
        if (node?.data?.kind === 'house' && node?.data?.houseId) {
            router.push(`/dashboard/houses/${node.data.houseId}`)
        }
    }, [router])

    if (loading) {
        return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin text-muted-foreground" /></div>
    }

    if (!family) return <div className="p-8 text-center">Family not found</div>

    // --- Computed Data for Directory ---
    const membersByHouse: Record<string, any[]> = {}
    const independentMembers: any[] = []

    members.forEach(m => {
        if (m.house && m.house._id) {
            if (!membersByHouse[m.house._id]) membersByHouse[m.house._id] = []
            membersByHouse[m.house._id].push(m)
        } else {
            independentMembers.push(m)
        }
    })

    const visualTree = (
        <FamilyTree
            mode="family"
            family={family}
            houses={houses}
            members={members}
            onMemberClick={handleMemberClick}
            onNodeClick={handleTreeNodeClick}
            className="bg-muted/40"
        />
    )

    // Prepare content variables or just render inline
    const familyDirectoryContent = (
        <div className="flex-1 flex flex-col min-h-0 border-b overflow-hidden">
            <div className="p-3 border-b bg-muted/40 flex items-center justify-between shrink-0">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Home className="h-3.5 w-3.5 text-muted-foreground" /> Structure ({houses.length} Houses)
                </h3>
                <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => {
                    setHouseForm({ name: "", address: "" })
                    setEditingHouse(null)
                    setIsAddHouseOpen(true)
                }}>
                    <Plus className="h-3.5 w-3.5" />
                </Button>
            </div>
            <ScrollArea className="flex-1 h-full w-full">
                <div className="p-2 pb-20">
                    <Accordion type="multiple" className="w-full space-y-2">
                        {houses.map(house => {
                            const houseMembers = membersByHouse[house._id] || []
                            return (
                                <AccordionItem key={house._id} value={house._id} className="border rounded-md px-2 bg-card">
                                    <div className="flex items-center justify-between py-2 group">
                                        <AccordionTrigger className="py-0 hover:no-underline flex-1 text-sm font-medium">
                                            <div className="flex flex-col items-start text-left">
                                                <span>{house.name}</span>
                                                <span className="text-[10px] text-muted-foreground font-normal">{houseMembers.length} Members</span>
                                            </div>
                                        </AccordionTrigger>
                                        <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
                                            <Button
                                                size="sm" variant="ghost" className="h-6 w-6"
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    setEditingHouse(house)
                                                    setHouseForm({ name: house.name, address: house.address || "" })
                                                    setIsEditHouseOpen(true)
                                                }}
                                            >
                                                <Pencil className="h-3 w-3 text-muted-foreground" />
                                            </Button>
                                            <Button
                                                size="sm" variant="ghost" className="h-6 w-6 ml-1"
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    setSelectedHouseIdForAdd(house._id)
                                                    setEditingMember(null)
                                                    setIsAddMemberOpen(true)
                                                }}
                                            >
                                                <Plus className="h-3 w-3 text-primary" />
                                            </Button>
                                        </div>
                                    </div>
                                    <AccordionContent className="pt-2 pb-2 border-t mt-1">
                                        {houseMembers.length === 0 ? (
                                            <div className="text-xs text-muted-foreground italic pl-2">No members.</div>
                                        ) : (
                                            <div className="space-y-1">
                                                {houseMembers.map(member => {
                                                    const isHead = house.head === member._id || (!house.head && houseMembers[0]?._id === member._id);

                                                    const isMovedOut = member.status === 'Moved Out';
                                                    return (
                                                        <div key={member._id} className={`flex items-center gap-2 p-1.5 rounded hover:bg-muted/50 transition-colors text-xs group ${isMovedOut ? 'opacity-60 bg-muted/40' : ''}`}>
                                                            <div className={cn("h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-bold",
                                                                isHead ? "bg-chart-2/10 text-chart-2" :
                                                                    isMovedOut ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary")}>
                                                                {isHead ? <Crown className="h-3 w-3" /> : member.name.charAt(0)}
                                                            </div>
                                                            <span className={`truncate flex-1 ${isMovedOut ? 'line-through text-muted-foreground' : ''}`}>{member.name}</span>
                                                            {isMovedOut && (
                                                                <span className="text-[10px] bg-destructive/10 text-destructive px-1.5 rounded border border-destructive/20 transform scale-[0.85] origin-right">Moved Out</span>
                                                            )}
                                                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
                                                                {!isHead && !isMovedOut && (
                                                                    <Button size="icon" variant="ghost" className="h-5 w-5" title="Make Head of House"
                                                                        onClick={() => handleSetHeadOfHouse(house._id, member._id)}>
                                                                        <Crown className="h-3 w-3 text-muted-foreground hover:text-chart-2" />
                                                                    </Button>
                                                                )}
                                                                <Button size="icon" variant="ghost" className="h-5 w-5"
                                                                    onClick={() => {
                                                                        setEditingMember(member)
                                                                        setIsAddMemberOpen(true)
                                                                    }}>
                                                                    <Pencil className="h-3 w-3 text-muted-foreground hover:text-primary" />
                                                                </Button>
                                                            </div>
                                                        </div>
                                                    )
                                                })}
                                            </div>
                                        )}
                                    </AccordionContent>
                                </AccordionItem>
                            )
                        })}

                        {/* Independent Members Section */}
                        {independentMembers.length > 0 && (
                            <AccordionItem value="independent" className="border rounded-md px-2 bg-muted/40">
                                <div className="flex items-center justify-between py-2">
                                    <AccordionTrigger className="py-0 hover:no-underline flex-1 text-sm font-medium text-muted-foreground">
                                        <div className="flex flex-col items-start text-left">
                                            <span>Independent Members</span>
                                            <span className="text-[10px] text-muted-foreground font-normal">{independentMembers.length} Members</span>
                                        </div>
                                    </AccordionTrigger>
                                    <Button
                                        size="sm" variant="ghost" className="h-7 w-7 ml-2"
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            setSelectedHouseIdForAdd("none")
                                            setEditingMember(null)
                                            setIsAddMemberOpen(true)
                                        }}
                                    >
                                        <Plus className="h-3.5 w-3.5 text-muted-foreground" />
                                    </Button>
                                </div>
                                <AccordionContent className="pt-2 pb-2 border-t mt-1">
                                    <div className="space-y-1">
                                        {independentMembers.map(member => {
                                            const isMovedOut = member.status === 'Moved Out';
                                            return (
                                                <div key={member._id} className={`flex items-center gap-2 p-1.5 rounded hover:bg-muted/50 transition-colors text-xs group ${isMovedOut ? 'opacity-60 bg-muted/40' : ''}`}>
                                                    <div className={`h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-bold ${isMovedOut ? "bg-muted text-muted-foreground" : "bg-muted text-muted-foreground"}`}>
                                                        {member.name.charAt(0)}
                                                    </div>
                                                    <span className={`truncate flex-1 ${isMovedOut ? 'line-through text-muted-foreground' : ''}`}>{member.name}</span>
                                                    {isMovedOut && (
                                                        <span className="text-[9px] bg-destructive/10 text-destructive px-1 rounded border border-destructive/20">Moved Out</span>
                                                    )}
                                                    <Button size="icon" variant="ghost" className="h-5 w-5 opacity-0 group-hover:opacity-100"
                                                        onClick={() => {
                                                            setEditingMember(member)
                                                            setIsAddMemberOpen(true)
                                                        }}>
                                                        <Pencil className="h-3 w-3 text-muted-foreground hover:text-primary" />
                                                    </Button>
                                                </div>
                                            )
                                        })}
                                    </div>
                                </AccordionContent>
                            </AccordionItem>
                        )}
                    </Accordion>
                </div>
            </ScrollArea>
        </div>
    );

    return (
        <div className="flex flex-col h-[calc(100vh-4rem)] bg-muted/40">
            {/* Header */}
            <header className="flex items-center justify-between px-6 py-3 bg-card border-b shrink-0">
                <div className="flex items-center gap-3">
                    <Link href="/dashboard/families">
                        <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-muted/50">
                            <ArrowLeft className="h-4 w-4" />
                        </Button>
                    </Link>
                    <div>
                        <h1 className="text-lg font-bold flex items-center gap-2">
                            <Users className="h-4 w-4 text-primary" />
                            {family?.name}
                        </h1>
                        <p className="text-xs text-muted-foreground font-mono transition-all">{family?.customId}</p>
                    </div>
                </div>
            </header>

            {/* Desktop View: Grid Layout (Hidden on Mobile) */}
            <div className="hidden lg:grid flex-1 w-full overflow-hidden grid-cols-4 h-full">
                {/* Left Sidebar */}
                <div className="col-span-1 border-r bg-card flex flex-col h-full overflow-hidden">
                    {familyDirectoryContent}
                </div>
                {/* Right Pane: Visual Tree */}
                <div className="col-span-3 h-full relative bg-muted/40">
                    {visualTree}
                </div>
            </div>

            {/* Mobile View: Tabs Layout (Hidden on Desktop) */}
            <div className="lg:hidden flex-1 w-full overflow-hidden flex flex-col">
                <Tabs defaultValue="overview" className="flex-1 flex flex-col h-full">
                    <TabsList className="w-full justify-start rounded-none border-b bg-background px-4 h-12">
                        <TabsTrigger value="overview" className="flex items-center gap-2">
                            <AlignJustify className="h-4 w-4" /> Overview
                        </TabsTrigger>
                        <TabsTrigger value="tree" className="flex items-center gap-2">
                            <Network className="h-4 w-4" /> Family Tree
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="overview" className="flex-1 flex flex-col overflow-hidden m-0 p-0 h-full data-[state=inactive]:hidden">
                        <div className="flex flex-col h-full bg-card">
                            {familyDirectoryContent}
                        </div>
                    </TabsContent>

                    <TabsContent value="tree" className="flex-1 overflow-hidden m-0 p-0 h-full data-[state=inactive]:hidden relative bg-muted/40">
                        {visualTree}
                    </TabsContent>
                </Tabs>
            </div>

            <Dialog open={isAddHouseOpen || isEditHouseOpen} onOpenChange={(val) => {
                setIsAddHouseOpen(val)
                setIsEditHouseOpen(val)
                if (!val) {
                    setEditingHouse(null)
                    setHouseForm({ name: "", address: "" })
                }
            }}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{editingHouse ? "Edit House" : "Add House"}</DialogTitle>
                        <DialogDescription>{editingHouse ? "Update details" : `Add a new house to ${family?.name} `}</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={editingHouse ? handleUpdateHouse : handleCreateHouse} className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label>House Name</Label>
                            <Input
                                placeholder="e.g. Block A-101"
                                value={houseForm.name}
                                onChange={(e) => setHouseForm({ ...houseForm, name: e.target.value })}
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Address</Label>
                            <Textarea
                                placeholder="Physical address..."
                                value={houseForm.address}
                                onChange={(e) => setHouseForm({ ...houseForm, address: e.target.value })}
                            />
                        </div>
                        <DialogFooter>
                            <Button type="submit">{editingHouse ? "Update" : "Create"}</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <MemberDialog
                open={isAddMemberOpen}
                onOpenChange={setIsAddMemberOpen}
                defaultFamilyId={id as string}
                defaultHouseId={selectedHouseIdForAdd}
                onSuccess={() => { fetchData() }}
                memberToEdit={editingMember}
            />

            <MemberDetailsDialog
                open={isDetailsOpen}
                onOpenChange={setIsDetailsOpen}
                member={selectedMember}
                onEdit={(member) => {
                    setIsDetailsOpen(false)
                    setEditingMember(member)
                    setIsAddMemberOpen(true)
                }}
            />
        </div>
    )
}
