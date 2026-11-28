"use client"
import { useEffect, useState, useCallback } from "react"
import { getHouse, getAllMembers, deleteMember, updateHouse } from "@/lib/api"
import { useParams, useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2, ArrowLeft, Trash2, Home, User, AlignJustify, Network, MapPin, Plus, Pencil, Crown, Coins } from "lucide-react"
import { Button } from "@/components/ui/button"

import Link from "next/link"
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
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
} from "@/components/ui/alert-dialog"
import { MemberDialog } from "@/components/dashboard/MemberDialog"
import { MemberDetailsDialog } from "@/components/dashboard/MemberDetailsDialog"
import { FamilyTree } from "@/components/dashboard/FamilyTree"
import { HouseCollectionTab } from "@/components/dashboard/HouseCollectionTab"

export default function HouseDetailPage() {
    const { id } = useParams()
    const router = useRouter()
    const [loading, setLoading] = useState(true)
    const [house, setHouse] = useState<any>(null)
    const [members, setMembers] = useState<any[]>([])
    const [isAddMemberOpen, setIsAddMemberOpen] = useState(false)

    const [editingMember, setEditingMember] = useState<any>(null)
    const [deletingMemberId, setDeletingMemberId] = useState<string | null>(null)

    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)

    // Details View State
    const [selectedMember, setSelectedMember] = useState<any>(null)
    const [isDetailsOpen, setIsDetailsOpen] = useState(false)

    // View State (Desktop)
    const [viewMode, setViewMode] = useState<'tree' | 'collections'>('tree')

    // Sync selectedMember with updated members list
    useEffect(() => {
        if (selectedMember && members.length > 0) {
            const current = members.find(m => m._id === selectedMember._id)
            if (current && current !== selectedMember) {
                setSelectedMember(current)
            }
        }
    }, [members, selectedMember])

    const fetchData = useCallback(async () => {
        try {
            const [houseData, membersData] = await Promise.all([
                getHouse(id as string),
                getAllMembers({ house: id })
            ])
            if (!houseData) {
                throw new Error("House not found");
            }
            setHouse(houseData)

            // Handle pagination wrapper if present
            const membersList = Array.isArray(membersData) ? membersData : (membersData.members || [])
            setMembers(membersList)

        } catch (error) {
            console.error(error)
            toast.error("Failed to load house details")
        } finally {
            setLoading(false)
        }
    }, [id])

    useEffect(() => {
        if (id) fetchData()
    }, [id, fetchData])

    const confirmDeleteMember = (memberId: string) => {
        setDeletingMemberId(memberId)
        setIsDeleteDialogOpen(true)
    }

    const handleSetHead = async (memberId: string) => {
        try {
            await updateHouse(id as string, { head: memberId })
            toast.success("Head of House updated")
            fetchData()
        } catch (error: any) {
            console.error(error)
            toast.error("Failed to update Head of House")
        }
    }

    const handleDeleteMember = async () => {
        if (!deletingMemberId) return
        try {
            await deleteMember(deletingMemberId)
            toast.success("Member deleted successfully")
            fetchData()
            setIsDeleteDialogOpen(false)
            setDeletingMemberId(null)
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to delete member")
        }
    }

    const MembersList = () => (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="p-3 border-b bg-muted/40 flex items-center justify-between shrink-0">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                    <User className="h-3.5 w-3.5 text-muted-foreground" /> Residents ({members.length})
                </h3>
                <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => {
                    setEditingMember(null)
                    setIsAddMemberOpen(true)
                }}>
                    <Plus className="h-3.5 w-3.5" />
                </Button>
            </div>
            <ScrollArea className="flex-1 h-full w-full">
                <div className="p-2 space-y-1">
                    {members.length === 0 ? (
                        <div className="text-xs text-muted-foreground p-4 text-center italic">No residents in this house.</div>
                    ) : (
                        members.map(member => {
                            const isHead = house?.head === member._id || house?.head?._id === member._id;
                            const isMovedOut = member.status === 'Moved Out';
                            return (
                                <div key={member._id} className={`flex items-center gap-2 p-1.5 rounded hover:bg-muted/50 transition-colors text-xs group ${isMovedOut ? 'opacity-60 bg-muted/40' : ''}`}>
                                    <div className={`h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-bold ${isHead ? "bg-chart-2/10 text-chart-2" :
                                        isMovedOut ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"
                                        }`}>
                                        {isHead ? <Crown className="h-3 w-3" /> : member.name.charAt(0)}
                                    </div>
                                    <span className={`truncate flex-1 ${isMovedOut ? 'line-through text-muted-foreground' : ''}`}>{member.name}</span>

                                    {isMovedOut && (
                                        <span className="text-[10px] bg-destructive/10 text-destructive px-1.5 rounded border border-destructive/20">Moved Out</span>
                                    )}

                                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
                                        {!isHead && !isMovedOut && (
                                            <Button size="icon" variant="ghost" className="h-5 w-5" title="Make Head of House"
                                                onClick={() => handleSetHead(member._id)}>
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
                                        <Button size="icon" variant="ghost" className="h-5 w-5"
                                            onClick={() => confirmDeleteMember(member._id)}>
                                            <Trash2 className="h-3 w-3 text-muted-foreground hover:text-destructive" />
                                        </Button>
                                    </div>
                                </div>
                            )
                        })
                    )}
                </div>
            </ScrollArea>
        </div>
    )

    const handleMemberClick = useCallback((memberId: string) => {
        router.push(`/dashboard/members/${memberId}`)
    }, [router])

    // The tree is rebuilt from scratch whenever the house or its members change
    const visualTree = (
        <FamilyTree
            mode="house"
            house={house}
            members={members}
            onMemberClick={handleMemberClick}
            className="bg-muted/40"
        />
    )

    // All hooks are declared above this point - the early return below is
    // safe because the hook order never changes between renders.
    if (loading) {
        return (
            <div className="flex h-[calc(100vh-4rem)] items-center justify-center bg-muted/40">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
        )
    }

    const InfoSection = () => (
        <div className="p-3 border-b bg-card flex flex-col gap-3 shrink-0">
            <div className="space-y-0.5">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Address</span>
                <div className="flex items-start gap-1.5 text-xs text-foreground">
                    <MapPin className="h-3.5 w-3.5 text-primary mt-0.5" />
                    <span>{house?.address || "No address provided"}</span>
                </div>
            </div>
            <div className="space-y-0.5">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Family Link</span>
                {house?.family ? (
                    <div className="text-xs">
                        <Link href={`/dashboard/families/${house.family._id}`} className="text-primary hover:underline flex items-center gap-1">
                            {house.family.name} Family <ArrowLeft className="h-3 w-3 rotate-180" />
                        </Link>
                    </div>
                ) : (
                    <div className="text-xs text-muted-foreground italic">Independent House</div>
                )}
            </div>
        </div>
    )

    return (
        <div className="flex flex-col h-[calc(100vh-4rem)] bg-muted/40">
            {/* Header */}
            <header className="flex items-center justify-between px-6 py-3 bg-card border-b shrink-0">
                <div className="flex items-center gap-3">
                    <Link href="/dashboard/houses">
                        <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-muted/50">
                            <ArrowLeft className="h-4 w-4" />
                        </Button>
                    </Link>
                    <h1 className="text-lg font-bold flex items-center gap-2">
                        <Home className="h-4 w-4 text-primary" />
                        {house?.name}
                    </h1>
                    <p className="text-xs text-muted-foreground font-mono">{house?.customId}</p>
                    {house?.houseNumber && (
                        <span className="inline-flex h-5 items-center rounded border bg-muted px-1.5 font-mono text-[10px] font-semibold text-muted-foreground">
                            #{house.houseNumber}
                        </span>
                    )}
                </div>

                {/* View Switcher (Desktop) */}
                <div className="hidden lg:flex items-center gap-1 bg-muted/60 p-1 rounded-lg">
                    <Button
                        variant="ghost"
                        size="sm"
                        className={`h-7 text-xs gap-2 ${viewMode === 'tree' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground'}`}
                        onClick={() => setViewMode('tree')}
                    >
                        <Network className="h-3.5 w-3.5" /> Visual Tree
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        className={`h-7 text-xs gap-2 ${viewMode === 'collections' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground'}`}
                        onClick={() => setViewMode('collections')}
                    >
                        <Coins className="h-3.5 w-3.5" /> Collections
                    </Button>
                </div>
            </header>

            {/* Desktop View: Grid Layout */}
            <div className="hidden lg:grid flex-1 w-full overflow-hidden grid-cols-4 h-full">
                {/* Left Sidebar */}
                <div className="col-span-1 border-r bg-card flex flex-col h-full overflow-hidden">
                    <InfoSection />
                    <MembersList />
                </div>
                {/* Right Pane: Main Content */}
                <div className="col-span-3 h-full relative bg-muted/40 overflow-hidden">
                    {viewMode === 'tree' ? (
                        visualTree
                    ) : (
                        <HouseCollectionTab
                            type="house"
                            entityId={id as string}
                            entityName={house?.name || ""}
                            currentSubscription={house?.subscription}
                            onUpdate={fetchData}
                        />
                    )}
                </div>
            </div>

            {/* Mobile View: Tabs Layout */}
            <div className="lg:hidden flex-1 w-full overflow-hidden flex flex-col">
                <Tabs defaultValue="overview" className="flex-1 flex flex-col h-full">
                    <TabsList className="w-full justify-start rounded-none border-b bg-background px-4 h-12">
                        <TabsTrigger value="overview" className="flex items-center gap-2">
                            <AlignJustify className="h-4 w-4" /> Overview
                        </TabsTrigger>
                        <TabsTrigger value="tree" className="flex items-center gap-2">
                            <Network className="h-4 w-4" /> Visual Tree
                        </TabsTrigger>
                        <TabsTrigger value="collections" className="flex items-center gap-2">
                            <Coins className="h-4 w-4" /> Collections
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="overview" className="flex-1 flex flex-col overflow-hidden m-0 p-0 h-full data-[state=inactive]:hidden">
                        <div className="flex flex-col h-full bg-card">
                            <InfoSection />
                            <MembersList />
                        </div>
                    </TabsContent>

                    <TabsContent value="tree" className="flex-1 overflow-hidden m-0 p-0 h-full data-[state=inactive]:hidden relative bg-muted/40">
                        {visualTree}
                    </TabsContent>

                    <TabsContent value="collections" className="flex-1 overflow-hidden m-0 p-0 h-full data-[state=inactive]:hidden">
                        <HouseCollectionTab
                            type="house"
                            entityId={id as string}
                            entityName={house?.name || ""}
                            currentSubscription={house?.subscription}
                            onUpdate={fetchData}
                        />
                    </TabsContent>
                </Tabs>
            </div>

            <MemberDialog
                open={isAddMemberOpen}
                onOpenChange={setIsAddMemberOpen}
                defaultHouseId={id as string}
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
                onUpdate={() => fetchData()}
            />

            <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete the member.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteMember} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    )
}
