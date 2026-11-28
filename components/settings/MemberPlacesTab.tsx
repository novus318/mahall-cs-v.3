'use client';

import { useEffect, useState } from 'react';
import { MapPin, Plus, Save, Loader2, Trash2, Info, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { getMemberPlaces, updateMemberPlaces } from '@/lib/api';

export default function MemberPlacesTab() {
    const [places, setPlaces] = useState<string[]>([]);
    const [newPlace, setNewPlace] = useState('');
    const [isFetching, setIsFetching] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    const loadPlaces = async () => {
        setIsFetching(true);
        try {
            const res: any = await getMemberPlaces();
            const list = Array.isArray(res?.data) ? res.data : [];
            setPlaces(list);
        } catch (error) {
            toast.error("Failed to load member places");
        } finally {
            setIsFetching(false);
        }
    };

    useEffect(() => {
        loadPlaces();
    }, []);

    const addPlace = () => {
        const value = newPlace.trim();
        if (!value) return;
        if (places.some((p) => p.toLowerCase() === value.toLowerCase())) {
            toast.error("This place already exists");
            return;
        }
        setPlaces([...places, value]);
        setNewPlace('');
    };

    const removePlace = (value: string) => {
        setPlaces(places.filter((p) => p !== value));
    };

    const handleSave = async () => {
        setIsSaving(true);
        try {
            const res: any = await updateMemberPlaces(places);
            const list = Array.isArray(res?.data) ? res.data : places;
            setPlaces(list);
            toast.success("Member places updated");
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to save member places");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-4">
            <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b bg-muted/40 p-4 sm:p-5">
                    <div>
                        <h3 className="text-sm font-semibold">Member Places</h3>
                        <p className="text-xs text-muted-foreground">
                            Places where members currently live (e.g. Dubai, Sharjah, Bangalore, Malaysia).
                        </p>
                    </div>
                    <Button onClick={handleSave} size="sm" className="h-8 text-xs" disabled={isSaving || isFetching}>
                        {isSaving ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-2 h-3.5 w-3.5" />}
                        {isSaving ? "Saving..." : "Save Places"}
                    </Button>
                </div>

                <div className="p-4 sm:p-6 space-y-4">
                    {/* Add new place */}
                    <div className="flex flex-col sm:flex-row gap-2">
                        <div className="relative flex-1">
                            <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={newPlace}
                                onChange={(e) => setNewPlace(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        addPlace();
                                    }
                                }}
                                placeholder="Add a place (e.g. Abu Dhabi)"
                                className="h-9 text-sm bg-background pl-9"
                            />
                        </div>
                        <Button type="button" variant="outline" size="sm" className="h-9" onClick={addPlace} disabled={!newPlace.trim()}>
                            <Plus className="mr-2 h-4 w-4" /> Add
                        </Button>
                    </div>

                    {/* Current list */}
                    {isFetching ? (
                        <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                            <Loader2 className="h-4 w-4 animate-spin" /> Loading places...
                        </div>
                    ) : places.length === 0 ? (
                        <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/60 text-muted-foreground">
                                <MapPin className="h-5 w-5" />
                            </div>
                            <p className="text-sm font-medium text-foreground">No places configured</p>
                            <p className="text-xs text-muted-foreground max-w-sm">
                                Add the places where your members currently live so they can be selected while creating or editing a member.
                            </p>
                        </div>
                    ) : (
                        <div className="flex flex-wrap gap-2">
                            {places.map((place) => (
                                <Badge
                                    key={place}
                                    variant="outline"
                                    className="h-8 gap-1.5 rounded-full bg-muted/30 px-3 text-xs font-medium"
                                >
                                    <MapPin className="h-3 w-3 text-muted-foreground" />
                                    {place}
                                    <button
                                        type="button"
                                        onClick={() => removePlace(place)}
                                        className="ml-0.5 rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                                        title={`Remove ${place}`}
                                    >
                                        <X className="h-3 w-3" />
                                    </button>
                                </Badge>
                            ))}
                        </div>
                    )}

                    {/* Clear all */}
                    {places.length > 0 && !isFetching && (
                        <div className="flex justify-end">
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-8 text-xs text-muted-foreground hover:text-destructive"
                                onClick={() => setPlaces([])}
                            >
                                <Trash2 className="mr-2 h-3.5 w-3.5" /> Clear all
                            </Button>
                        </div>
                    )}
                </div>
            </div>

            <div className="flex items-start gap-3 rounded-lg border bg-chart-3/10 p-4 border-chart-3/20">
                <div className="shrink-0 mt-0.5 text-chart-3">
                    <Info className="h-4 w-4" />
                </div>
                <div className="text-xs">
                    <p className="font-medium text-foreground mb-0.5">Note</p>
                    <p className="text-muted-foreground">
                        These places appear as a dropdown in the &ldquo;Additional Details&rdquo; step while creating or editing a member.
                        Members already saved with a place that is removed from this list keep their existing value.
                    </p>
                </div>
            </div>
        </div>
    );
}
