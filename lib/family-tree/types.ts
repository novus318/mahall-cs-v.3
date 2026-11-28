/**
 * Shared types + constants for the family / house visualisations.
 *
 * The graph model is intentionally free of any React (or React Flow) types so
 * that relationship construction and layout can be unit tested in isolation.
 */

/* ------------------------------------------------------------------ *
 * Node / edge kinds
 * ------------------------------------------------------------------ */

export type TreeNodeKind = 'family' | 'house' | 'member' | 'marriage';

/**
 * - `family-house` : family root -> house node (neutral)
 * - `house-head`   : house node -> designated head of house (gold)
 * - `spouse`       : spouse -> marriage junction (purple)
 * - `child`        : marriage junction / parent -> child (blue)
 * - `resident`     : house node -> neutral branch anchor (grey, dashed)
 */
export type TreeEdgeKind = 'family-house' | 'house-head' | 'spouse' | 'child' | 'resident';

/* ------------------------------------------------------------------ *
 * Raw API shapes (only the fields the visualisation relies on)
 * ------------------------------------------------------------------ */

export type ObjectIdLike = string | { _id: string } | null | undefined;

export interface TreeMember {
    _id: string;
    name: string;
    customId?: string;
    gender?: string;
    dateOfBirth?: string | number | Date | null;
    status?: string;
    relationshipToHead?: string;
    parents?: Array<string | { _id: string }>;
    spouse?: ObjectIdLike;
    children?: Array<string | { _id: string }>;
    house?: ObjectIdLike;
    family?: ObjectIdLike;
}

export interface TreeHouse {
    _id: string;
    name: string;
    customId?: string;
    head?: ObjectIdLike;
}

export interface TreeFamily {
    _id: string;
    name: string;
    customId?: string;
}

/* ------------------------------------------------------------------ *
 * Graph model
 * ------------------------------------------------------------------ */

export interface TreeNodeData {
    [key: string]: unknown;
    kind: TreeNodeKind;
    label: string;
    sublabel?: string;

    /* member payload */
    memberId?: string;
    gender?: string;
    dateOfBirth?: string | number | Date | null;
    status?: string;
    relationship?: string;
    isHead?: boolean;
    isResident?: boolean;
    isMarried?: boolean;
    isMovedOut?: boolean;

    /* structural payload */
    branchId?: string;
    unitId?: string;
    treeId?: string;
    treeOrder?: number;
    isTreeAnchor?: boolean;

    /* the house the member actually lives in (may differ from the branch) */
    houseId?: string;
    houseLabel?: string;
    /** true when the member lives in a different house than the branch it is drawn in */
    isCrossHouse?: boolean;

    /* marriage junction payload */
    spouseIds?: string[];
    childIds?: string[];

    /* container payload */
    rootKind?: 'family' | 'root' | 'branch';
    headMemberId?: string | null;
    memberCount?: number;
    sourceHandles?: string[];
}

export interface TreeNode {
    id: string;
    kind: TreeNodeKind;
    label: string;
    sublabel?: string;
    width: number;
    height: number;
    data: TreeNodeData;
}

export interface TreeEdge {
    id: string;
    source: string;
    target: string;
    kind: TreeEdgeKind;
    sourceHandle?: string;
    targetHandle?: string;
}

export interface TreeGraph {
    nodes: TreeNode[];
    edges: TreeEdge[];
}

export interface PositionedTreeNode extends TreeNode {
    position: { x: number; y: number };
}

export interface PositionedTree {
    nodes: PositionedTreeNode[];
    edges: TreeEdge[];
}

/* ------------------------------------------------------------------ *
 * Id helpers
 * ------------------------------------------------------------------ */

export const idOf = (ref: any): string | null => {
    if (!ref) return null;
    if (typeof ref === 'string') return ref;
    if (typeof ref === 'number') return String(ref);
    if (typeof ref === 'object' && ref._id) return String(ref._id);
    return null;
};

/** Normalised key for a couple - A-B and B-A resolve to the same key. */
export const coupleKey = (a: string, b: string) => [a, b].sort().join('__');

export const memberNodeId = (memberId: string) => `member:${memberId}`;
export const marriageNodeId = (a: string, b: string) => `marriage:${coupleKey(a, b)}`;
export const houseNodeId = (houseId: string) => `house:${houseId}`;
export const familyNodeId = (familyId: string) => `family:${familyId}`;

/* ------------------------------------------------------------------ *
 * Layout constants
 *
 * These MUST stay in sync with the rendered node components
 * (MemberNode / MarriageNode / HouseTreeNode). Every coordinate is
 * derived from these sizes and from the relationship structure - no
 * arbitrary per node offsets are used anywhere.
 * ------------------------------------------------------------------ */

export const MEMBER_NODE_WIDTH = 190;
export const MEMBER_NODE_HEIGHT = 96;
export const MARRIAGE_NODE_SIZE = 14;
export const ROOT_NODE_WIDTH = 220;
export const ROOT_NODE_HEIGHT = 56;
export const HOUSE_NODE_WIDTH = 180;
export const HOUSE_NODE_HEIGHT = 48;

/** Horizontal gap between the two spouses of a couple. */
export const SPOUSE_GAP = 64;
/** Horizontal gap between siblings. */
export const SIBLING_GAP = 24;
/** Horizontal gap between two independent blocks of the same household. */
export const BLOCK_GAP = 56;
/** Horizontal gap between the primary family block and a neutral block. */
export const PRIMARY_BLOCK_GAP = 76;
/** Vertical distance between two generations (card height + connector room). */
export const ROW_GAP = 168;
/** Vertical gap between the root node and the first generation. */
export const ROOT_GAP = 72;
/** Vertical gap between a house node and its members. */
export const HOUSE_GAP = 56;

/** Theme aware connector colours (defined in app/globals.css). */
export const TREE_COLORS = {
    house: 'var(--tree-house)',
    branch: 'var(--tree-branch)',
    head: 'var(--tree-head)',
    spouse: 'var(--tree-spouse)',
    child: 'var(--tree-child)',
    resident: 'var(--tree-resident)',
} as const;

export const EDGE_STYLES: Record<TreeEdgeKind, { stroke: string; strokeWidth: number; dashed?: boolean }> = {
    'family-house': { stroke: TREE_COLORS.branch, strokeWidth: 1.8 },
    'house-head': { stroke: TREE_COLORS.head, strokeWidth: 2.4 },
    spouse: { stroke: TREE_COLORS.spouse, strokeWidth: 2 },
    child: { stroke: TREE_COLORS.child, strokeWidth: 1.8 },
    resident: { stroke: TREE_COLORS.resident, strokeWidth: 1.5, dashed: true },
};
