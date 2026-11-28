import { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import { Home, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
    HOUSE_NODE_HEIGHT,
    HOUSE_NODE_WIDTH,
    ROOT_NODE_HEIGHT,
    ROOT_NODE_WIDTH,
} from '@/lib/family-tree';

/**
 * Root node of the tree (the family or the house) and the intermediate house
 * nodes used by the family overview. All three share the warm, minimal design
 * language of the reference design.
 */
export default memo(({ data }: any) => {
    const isFamily = data?.kind === 'family';
    const isRoot = isFamily || data?.rootKind === 'root';
    const width = isRoot ? ROOT_NODE_WIDTH : HOUSE_NODE_WIDTH;
    const height = isRoot ? ROOT_NODE_HEIGHT : HOUSE_NODE_HEIGHT;
    const Icon = isFamily ? Users : Home;

    const sourceHandles: string[] = Array.isArray(data?.sourceHandles)
        ? data.sourceHandles
        : [];

    return (
        <div
            style={{ width, height }}
            className={cn(
                'flex flex-col items-center justify-center gap-0.5 rounded-xl border text-center shadow-sm',
                isRoot
                    ? 'border-[var(--tree-house)] bg-[var(--tree-house)] text-white'
                    : 'border-[var(--tree-house)]/35 bg-card text-card-foreground'
            )}
        >
            <Handle
                type="target"
                position={Position.Top}
                id="top"
                className="!h-1 !w-3 !border-0 !bg-transparent !opacity-0"
            />

            <div className="flex items-center gap-1.5 px-3">
                <Icon
                    className={cn(
                        'h-3.5 w-3.5 shrink-0',
                        isRoot ? 'text-white/90' : 'text-[var(--tree-house)]'
                    )}
                />
                <span className={cn('truncate text-[12px] font-bold', isRoot && 'text-white')}>
                    {data?.label}
                </span>
            </div>
            {data?.sublabel && (
                <span
                    className={cn(
                        'px-3 font-mono text-[9px] uppercase tracking-wider',
                        isRoot ? 'text-white/70' : 'text-muted-foreground'
                    )}
                >
                    {data.sublabel}
                </span>
            )}

            {/* One handle per outgoing edge so the connectors never overlap */}
            {sourceHandles.length === 0 ? (
                <Handle
                    type="source"
                    position={Position.Bottom}
                    id="bottom"
                    className="!h-1 !w-3 !border-0 !bg-transparent !opacity-0"
                />
            ) : (
                sourceHandles.map((handleId, index) => (
                    <Handle
                        key={handleId}
                        type="source"
                        position={Position.Bottom}
                        id={handleId}
                        style={{ left: `${((index + 1) / (sourceHandles.length + 1)) * 100}%` }}
                        className="!h-1 !w-3 !border-0 !bg-transparent !opacity-0"
                    />
                ))
            )}
        </div>
    );
});
