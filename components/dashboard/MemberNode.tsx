import { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import { Crown, Heart, Venus, Mars, Minus, Home } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
    MEMBER_NODE_HEIGHT,
    MEMBER_NODE_WIDTH,
    calculateAge,
} from '@/lib/family-tree';

/**
 * Member card used inside the family tree.
 *
 * The rendered size is fixed (and mirrored by MEMBER_NODE_WIDTH / HEIGHT in
 * lib/family-tree/types.ts) so the layout engine can align spouses, junctions
 * and generations without guessing.
 */
export default memo(({ data, isConnectable }: any) => {
    const {
        label,
        gender,
        dateOfBirth,
        isHead,
        isResident,
        isMarried,
        status,
        relationship,
        houseLabel,
        isCrossHouse,
    } = data || {};

    const age = calculateAge(dateOfBirth);
    const movedOut = status === 'Moved Out';

    const genderStrip =
        gender === 'Male'
            ? 'bg-[var(--tree-male)]'
            : gender === 'Female'
              ? 'bg-[var(--tree-female)]'
              : 'bg-muted-foreground/30';

    const GenderIcon = gender === 'Female' ? Venus : gender === 'Male' ? Mars : Minus;

    const badge = relationship || (isResident ? 'Resident' : 'Member');

    const badgeTone = isHead
        ? 'bg-[var(--tree-head)]/15 text-[var(--tree-head)]'
        : badge === 'Spouse' || badge === 'Wife' || badge === 'Husband'
          ? 'bg-[var(--tree-spouse)]/12 text-[var(--tree-spouse)]'
          : badge === 'Resident'
            ? 'bg-muted text-muted-foreground'
            : 'bg-[var(--tree-child)]/12 text-[var(--tree-child)]';

    return (
        <div
            style={{ width: MEMBER_NODE_WIDTH, height: MEMBER_NODE_HEIGHT }}
            className={cn(
                'flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md',
                isHead ? 'border-[var(--tree-head)]/60' : isResident ? 'border-dashed' : 'border-border',
                movedOut && 'opacity-70'
            )}
        >
            {/* Gender accent */}
            <div className={cn('h-1 w-full shrink-0', movedOut ? 'bg-muted-foreground/30' : genderStrip)} />

            {/* Parent connector (top) */}
            <Handle
                type="target"
                position={Position.Top}
                id="top"
                isConnectable={isConnectable}
                className="!h-1 !w-3 !border-0 !bg-transparent !opacity-0"
            />
            {/* Spouse connector (left / right) - both are sources because the
                marriage junction sits between the two spouses */}
            <Handle
                type="source"
                position={Position.Left}
                id="left"
                isConnectable={isConnectable}
                className="!h-1 !w-3 !border-0 !bg-transparent !opacity-0"
            />
            <Handle
                type="source"
                position={Position.Right}
                id="right"
                isConnectable={isConnectable}
                className="!h-1 !w-3 !border-0 !bg-transparent !opacity-0"
            />

            <div className="flex min-h-0 flex-1 flex-col px-2.5 pb-2 pt-1.5">
                {/* Role + age */}
                <div className="flex items-start justify-between gap-1.5">
                    <span
                        className={cn(
                            'inline-flex max-w-[125px] items-center gap-1 truncate rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide',
                            badgeTone
                        )}
                    >
                        {isHead && <Crown className="h-2.5 w-2.5 shrink-0" />}
                        {badge}
                    </span>
                    {age !== null && (
                        <span
                            className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground"
                            title="Age"
                        >
                            {age} yrs
                        </span>
                    )}
                </div>

                {/* Name - primary information */}
                <div
                    className={cn(
                        'mt-1 truncate text-[13px] font-bold leading-tight text-foreground',
                        movedOut && 'text-muted-foreground line-through'
                    )}
                    title={label}
                >
                    {label}
                </div>

                {/* Secondary information */}
                <div className="mt-auto flex items-center gap-1.5 pt-1 text-[10px] text-muted-foreground">
                    <GenderIcon className="h-2.5 w-2.5 shrink-0" />
                    <span className="capitalize">{gender || '—'}</span>
                    {isMarried && (
                        <Heart className="h-2.5 w-2.5 shrink-0 text-[var(--tree-spouse)]" />
                    )}
                    {isCrossHouse && houseLabel && (
                        <span
                            className="inline-flex min-w-0 items-center gap-0.5 text-[9px] text-muted-foreground/80"
                            title={`Lives in ${houseLabel}`}
                        >
                            <Home className="h-2.5 w-2.5 shrink-0" />
                            <span className="truncate">{houseLabel}</span>
                        </span>
                    )}
                    {movedOut && (
                        <span className="ml-auto rounded border border-destructive/25 bg-destructive/10 px-1 py-px text-[8px] font-semibold uppercase tracking-wide text-destructive">
                            Moved out
                        </span>
                    )}
                </div>
            </div>

            {/* Child connector (bottom) */}
            <Handle
                type="source"
                position={Position.Bottom}
                id="bottom"
                isConnectable={isConnectable}
                className="!h-1 !w-3 !border-0 !bg-transparent !opacity-0"
            />
        </div>
    );
});
