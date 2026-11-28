"use strict";
/**
 * Shared types + constants for the family / house visualisations.
 *
 * The graph model is intentionally free of any React (or React Flow) types so
 * that relationship construction and layout can be unit tested in isolation.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.EDGE_STYLES = exports.TREE_COLORS = exports.HOUSE_GAP = exports.ROOT_GAP = exports.ROW_GAP = exports.PRIMARY_BLOCK_GAP = exports.BLOCK_GAP = exports.SIBLING_GAP = exports.SPOUSE_GAP = exports.HOUSE_NODE_HEIGHT = exports.HOUSE_NODE_WIDTH = exports.ROOT_NODE_HEIGHT = exports.ROOT_NODE_WIDTH = exports.MARRIAGE_NODE_SIZE = exports.MEMBER_NODE_HEIGHT = exports.MEMBER_NODE_WIDTH = exports.familyNodeId = exports.houseNodeId = exports.marriageNodeId = exports.memberNodeId = exports.coupleKey = exports.idOf = void 0;
/* ------------------------------------------------------------------ *
 * Id helpers
 * ------------------------------------------------------------------ */
const idOf = (ref) => {
    if (!ref)
        return null;
    if (typeof ref === 'string')
        return ref;
    if (typeof ref === 'number')
        return String(ref);
    if (typeof ref === 'object' && ref._id)
        return String(ref._id);
    return null;
};
exports.idOf = idOf;
/** Normalised key for a couple - A-B and B-A resolve to the same key. */
const coupleKey = (a, b) => [a, b].sort().join('__');
exports.coupleKey = coupleKey;
const memberNodeId = (memberId) => `member:${memberId}`;
exports.memberNodeId = memberNodeId;
const marriageNodeId = (a, b) => `marriage:${(0, exports.coupleKey)(a, b)}`;
exports.marriageNodeId = marriageNodeId;
const houseNodeId = (houseId) => `house:${houseId}`;
exports.houseNodeId = houseNodeId;
const familyNodeId = (familyId) => `family:${familyId}`;
exports.familyNodeId = familyNodeId;
/* ------------------------------------------------------------------ *
 * Layout constants
 *
 * These MUST stay in sync with the rendered node components
 * (MemberNode / MarriageNode / HouseTreeNode). Every coordinate is
 * derived from these sizes and from the relationship structure - no
 * arbitrary per node offsets are used anywhere.
 * ------------------------------------------------------------------ */
exports.MEMBER_NODE_WIDTH = 190;
exports.MEMBER_NODE_HEIGHT = 96;
exports.MARRIAGE_NODE_SIZE = 14;
exports.ROOT_NODE_WIDTH = 220;
exports.ROOT_NODE_HEIGHT = 56;
exports.HOUSE_NODE_WIDTH = 180;
exports.HOUSE_NODE_HEIGHT = 48;
/** Horizontal gap between the two spouses of a couple. */
exports.SPOUSE_GAP = 64;
/** Horizontal gap between siblings. */
exports.SIBLING_GAP = 24;
/** Horizontal gap between two independent blocks of the same household. */
exports.BLOCK_GAP = 56;
/** Horizontal gap between the primary family block and a neutral block. */
exports.PRIMARY_BLOCK_GAP = 76;
/** Vertical distance between two generations (card height + connector room). */
exports.ROW_GAP = 168;
/** Vertical gap between the root node and the first generation. */
exports.ROOT_GAP = 72;
/** Vertical gap between a house node and its members. */
exports.HOUSE_GAP = 56;
/** Theme aware connector colours (defined in app/globals.css). */
exports.TREE_COLORS = {
    house: 'var(--tree-house)',
    branch: 'var(--tree-branch)',
    head: 'var(--tree-head)',
    spouse: 'var(--tree-spouse)',
    child: 'var(--tree-child)',
    resident: 'var(--tree-resident)',
};
exports.EDGE_STYLES = {
    'family-house': { stroke: exports.TREE_COLORS.branch, strokeWidth: 1.8 },
    'house-head': { stroke: exports.TREE_COLORS.head, strokeWidth: 2.4 },
    spouse: { stroke: exports.TREE_COLORS.spouse, strokeWidth: 2 },
    child: { stroke: exports.TREE_COLORS.child, strokeWidth: 1.8 },
    resident: { stroke: exports.TREE_COLORS.resident, strokeWidth: 1.5, dashed: true },
};
