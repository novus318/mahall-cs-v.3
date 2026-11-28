import { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import { MARRIAGE_NODE_SIZE } from '@/lib/family-tree';

/**
 * Marriage junction - a small structural anchor placed exactly between the
 * two spouses. It is not a family member, so it renders as a subtle dot.
 */
export default memo(() => {
    return (
        <div
            style={{ width: MARRIAGE_NODE_SIZE, height: MARRIAGE_NODE_SIZE }}
            className="relative rounded-full border-2 border-background bg-[var(--tree-spouse)] shadow-sm"
        >
            <Handle
                type="target"
                position={Position.Left}
                id="left"
                className="!h-1 !w-2 !rounded-full !border-0 !bg-transparent !opacity-0"
            />
            <Handle
                type="target"
                position={Position.Right}
                id="right"
                className="!h-1 !w-2 !rounded-full !border-0 !bg-transparent !opacity-0"
            />
            <Handle
                type="source"
                position={Position.Bottom}
                id="bottom"
                className="!h-1 !w-2 !rounded-full !border-0 !bg-transparent !opacity-0"
            />
        </div>
    );
});
