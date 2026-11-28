/**
 * Relationship aware layout for the family / house visualisations.
 *
 * The layout is a tidy tree layout:
 *
 *   - a couple is a single "unit" (two cards + the marriage junction),
 *   - the children of a unit are centred below the unit anchor
 *     (the junction for a couple, the card for a single person),
 *   - siblings are distributed evenly,
 *   - every generation uses the same vertical distance,
 *   - each household (branch) gets its own horizontally separated area so
 *     that two houses never overlap.
 *
 * All coordinates are derived from the rendered node sizes and from the
 * relationship structure - there are no arbitrary per node offsets.
 */

import {
    BLOCK_GAP,
    HOUSE_GAP,
    HOUSE_NODE_HEIGHT,
    HOUSE_NODE_WIDTH,
    MARRIAGE_NODE_SIZE,
    MEMBER_NODE_HEIGHT,
    MEMBER_NODE_WIDTH,
    PRIMARY_BLOCK_GAP,
    ROOT_GAP,
    ROOT_NODE_HEIGHT,
    ROOT_NODE_WIDTH,
    ROW_GAP,
    SIBLING_GAP,
    SPOUSE_GAP,
    memberNodeId,
    type PositionedTree,
    type PositionedTreeNode,
    type TreeGraph,
    type TreeNode,
} from './types';

/** Horizontal gap between two households (houses) of the same family. */
const BRANCH_GAP = 88;

interface LayoutUnit {
    id: string;
    kind: 'couple' | 'single';
    /** raw member ids (left / right for a couple) */
    memberIds: string[];
    /** node id of the marriage junction */
    junctionId?: string;
    branchId: string;
    treeId: string;
    treeOrder: number;
    parentId?: string;
    childUnitIds: string[];
}

const coupleOwnWidth = () => 2 * MEMBER_NODE_WIDTH + SPOUSE_GAP;
const singleOwnWidth = () => MEMBER_NODE_WIDTH;

export function layoutFamilyGraph(graph: TreeGraph): PositionedTree {
    return layoutTreeGraph(graph, 'family');
}

export function layoutHouseGraph(graph: TreeGraph): PositionedTree {
    return layoutTreeGraph(graph, 'house');
}

function layoutTreeGraph(graph: TreeGraph, mode: 'family' | 'house'): PositionedTree {
    const nodeById = new Map(graph.nodes.map((node) => [node.id, node]));
    const positions = new Map<string, { x: number; y: number }>();

    const memberNodes = graph.nodes.filter((node) => node.kind === 'member');
    const marriageNodes = graph.nodes.filter((node) => node.kind === 'marriage');
    const houseNodes = graph.nodes.filter((node) => node.kind === 'house');
    const familyNode = graph.nodes.find((node) => node.kind === 'family');

    /* ---------------------------------------------------------------- *
     * 1. Units
     * ---------------------------------------------------------------- */
    const units = new Map<string, LayoutUnit>();
    const unitOfMember = new Map<string, string>();

    const marriageById = new Map(marriageNodes.map((node) => [node.id, node]));

    memberNodes.forEach((node) => {
        const memberId = String(node.data.memberId ?? '');
        const unitId = String(node.data.unitId ?? memberId);
        if (!unitId) return;

        let unit = units.get(unitId);
        if (!unit) {
            unit = {
                id: unitId,
                kind: 'single',
                memberIds: [],
                branchId: String(node.data.branchId ?? ''),
                treeId: String(node.data.treeId ?? unitId),
                treeOrder: Number(node.data.treeOrder ?? 0),
                childUnitIds: [],
            };
            units.set(unitId, unit);
        }
        unit.memberIds.push(memberId);
        unitOfMember.set(memberId, unitId);
    });

    marriageNodes.forEach((node) => {
        const unitId = String(node.data.unitId ?? node.id);
        const spouseIds = (node.data.spouseIds || []).map(String);
        let unit = units.get(unitId);
        if (!unit) {
            unit = {
                id: unitId,
                kind: 'couple',
                memberIds: [],
                junctionId: node.id,
                branchId: String(node.data.branchId ?? ''),
                treeId: String(node.data.treeId ?? unitId),
                treeOrder: Number(node.data.treeOrder ?? 0),
                childUnitIds: [],
            };
            units.set(unitId, unit);
        }
        unit.kind = 'couple';
        unit.junctionId = node.id;
        unit.memberIds = spouseIds;
        spouseIds.forEach((id) => unitOfMember.set(id, unitId));
    });

    /* ---------------------------------------------------------------- *
     * 2. Unit hierarchy (derived from the child edges)
     * ---------------------------------------------------------------- */
    graph.edges.forEach((edge) => {
        if (edge.kind !== 'child') return;

        const source = nodeById.get(edge.source);
        const target = nodeById.get(edge.target);
        if (!source || !target || target.kind !== 'member') return;

        const childUnitId = unitOfMember.get(String(target.data.memberId ?? ''));
        if (!childUnitId) return;

        let parentUnitId: string | undefined;
        if (source.kind === 'marriage') {
            parentUnitId = String(source.data.unitId ?? source.id);
        } else if (source.kind === 'member') {
            parentUnitId = unitOfMember.get(String(source.data.memberId ?? ''));
        }
        if (!parentUnitId || parentUnitId === childUnitId) return;

        const parentUnit = units.get(parentUnitId);
        const childUnit = units.get(childUnitId);
        if (!parentUnit || !childUnit) return;
        if (parentUnit.childUnitIds.includes(childUnitId)) return;

        parentUnit.childUnitIds.push(childUnitId);
        if (!childUnit.parentId) childUnit.parentId = parentUnitId;
    });

    /* ---------------------------------------------------------------- *
     * 3. Trees - the root of a tree inside its branch
     * ---------------------------------------------------------------- */
    const rootOfTree = new Map<string, string>();
    const resolveRoot = (unitId: string, visiting: Set<string>): string => {
        const cached = rootOfTree.get(unitId);
        if (cached) return cached;
        const unit = units.get(unitId);
        if (!unit) return unitId;
        if (visiting.has(unitId)) return unitId;
        visiting.add(unitId);

        let root = unitId;
        const parentId = unit.parentId;
        if (parentId) {
            const parent = units.get(parentId);
            if (parent && parent.branchId === unit.branchId) {
                root = resolveRoot(parentId, visiting);
            }
        }

        visiting.delete(unitId);
        rootOfTree.set(unitId, root);
        return root;
    };

    units.forEach((unit) => resolveRoot(unit.id, new Set()));

    const treesOfBranch = new Map<string, Map<string, LayoutUnit[]>>();
    units.forEach((unit) => {
        const root = rootOfTree.get(unit.id) ?? unit.id;
        const branchMap = treesOfBranch.get(unit.branchId) || new Map<string, LayoutUnit[]>();
        const tree = branchMap.get(root) || [];
        tree.push(unit);
        branchMap.set(root, tree);
        treesOfBranch.set(unit.branchId, branchMap);
    });

    /* ---------------------------------------------------------------- *
     * 4. Measuring
     * ---------------------------------------------------------------- */
    const widthCache = new Map<string, number>();

    const childrenInSameBranch = (unit: LayoutUnit) =>
        unit.childUnitIds.filter((childId) => {
            const child = units.get(childId);
            return !!child && child.branchId === unit.branchId;
        });

    const measure = (unitId: string, guard: Set<string> = new Set()): number => {
        const cached = widthCache.get(unitId);
        if (cached !== undefined) return cached;

        const unit = units.get(unitId);
        if (!unit) return singleOwnWidth();
        if (guard.has(unitId)) {
            return unit.kind === 'couple' ? coupleOwnWidth() : singleOwnWidth();
        }

        const nextGuard = new Set(guard);
        nextGuard.add(unitId);

        const children = childrenInSameBranch(unit);
        let childrenWidth = 0;
        children.forEach((childId, index) => {
            childrenWidth += measure(childId, nextGuard);
            if (index < children.length - 1) childrenWidth += SIBLING_GAP;
        });

        const ownWidth = unit.kind === 'couple' ? coupleOwnWidth() : singleOwnWidth();
        const width = Math.max(ownWidth, childrenWidth);
        widthCache.set(unitId, width);
        return width;
    };

    /* ---------------------------------------------------------------- *
     * 5. Placing
     * ---------------------------------------------------------------- */
    const placeUnit = (
        unitId: string,
        left: number,
        rowY: number,
        guard: Set<string> = new Set()
    ): number => {
        const unit = units.get(unitId);
        if (!unit) return left;
        if (guard.has(unitId)) return left;
        const nextGuard = new Set(guard);
        nextGuard.add(unitId);

        const width = measure(unitId);
        const ownWidth = unit.kind === 'couple' ? coupleOwnWidth() : singleOwnWidth();
        const ownLeft = left + (width - ownWidth) / 2;

        let anchorX = ownLeft + ownWidth / 2;

        if (unit.kind === 'couple') {
            const [leftId, rightId] = unit.memberIds;
            if (leftId) positions.set(memberNodeId(leftId), { x: ownLeft, y: rowY });
            if (rightId) {
                positions.set(memberNodeId(rightId), {
                    x: ownLeft + MEMBER_NODE_WIDTH + SPOUSE_GAP,
                    y: rowY,
                });
            }
            if (unit.junctionId) {
                positions.set(unit.junctionId, {
                    x: ownLeft + MEMBER_NODE_WIDTH + SPOUSE_GAP / 2 - MARRIAGE_NODE_SIZE / 2,
                    y: rowY + MEMBER_NODE_HEIGHT / 2 - MARRIAGE_NODE_SIZE / 2,
                });
            }
            anchorX = ownLeft + MEMBER_NODE_WIDTH + SPOUSE_GAP / 2;
        } else {
            const memberId = unit.memberIds[0];
            if (memberId) positions.set(memberNodeId(memberId), { x: ownLeft, y: rowY });
            anchorX = ownLeft + MEMBER_NODE_WIDTH / 2;
        }

        const children = childrenInSameBranch(unit);
        if (!children.length) return width;

        const childWidths = children.map((childId) => measure(childId));
        const childrenWidth =
            childWidths.reduce((sum, value) => sum + value, 0) +
            SIBLING_GAP * Math.max(0, children.length - 1);

        let cursor = anchorX - childrenWidth / 2;
        children.forEach((childId, index) => {
            placeUnit(childId, cursor, rowY + ROW_GAP, nextGuard);
            cursor += childWidths[index] + SIBLING_GAP;
        });

        return width;
    };

    /* ---------------------------------------------------------------- *
     * 6. Rows
     * ---------------------------------------------------------------- */
    const familyRowY = 0;
    const houseRowY = mode === 'family' ? ROOT_NODE_HEIGHT + ROOT_GAP : 0;
    const memberRowY =
        mode === 'family'
            ? houseRowY + HOUSE_NODE_HEIGHT + HOUSE_GAP
            : ROOT_NODE_HEIGHT + ROOT_GAP;

    /* ---------------------------------------------------------------- *
     * 7. Branches
     * ---------------------------------------------------------------- */
    const branchOrder: string[] = [];
    if (mode === 'family') {
        houseNodes.forEach((node) => branchOrder.push(node.id));
    } else {
        houseNodes.forEach((node) => branchOrder.push(node.id));
    }

    // Neutral branch (members without a house) always comes last.
    const allBranches = Array.from(treesOfBranch.keys()).filter(
        (branchId) => !branchOrder.includes(branchId)
    );
    branchOrder.push(...allBranches);

    const branchLayouts = new Map<
        string,
        { start: number; width: number; primaryStart: number; primaryWidth: number; trees: string[] }
    >();

    let cursorX = 0;
    branchOrder.forEach((branchId) => {
        const treeMap = treesOfBranch.get(branchId);
        const treeIds = treeMap
            ? Array.from(treeMap.keys()).sort((a, b) => {
                  const orderA = units.get(a)?.treeOrder ?? 0;
                  const orderB = units.get(b)?.treeOrder ?? 0;
                  if (orderA !== orderB) return orderA - orderB;
                  return a.localeCompare(b);
              })
            : [];

        const widths = treeIds.map((treeId) => measure(treeId));
        const totalTreeWidth = widths.reduce((sum, value) => sum + value, 0);
        const gaps =
            treeIds.length > 1
                ? treeIds.reduce((sum, _treeId, index) => {
                      if (index === 0) return sum;
                      // The primary family block is separated a bit more from
                      // the neutral blocks so the two never read as siblings.
                      return sum + (index === 1 ? PRIMARY_BLOCK_GAP : BLOCK_GAP);
                  }, 0)
                : 0;

        const branchWidth = Math.max(
            totalTreeWidth + gaps,
            houseNodes.some((node) => node.id === branchId) ? HOUSE_NODE_WIDTH : 0
        );

        const layout = {
            start: cursorX,
            width: branchWidth,
            primaryStart: cursorX,
            primaryWidth: widths[0] ?? HOUSE_NODE_WIDTH,
            trees: treeIds,
        };

        // Place the trees of this branch
        let treeCursor = cursorX;
        treeIds.forEach((treeId, index) => {
            placeUnit(treeId, treeCursor, memberRowY);
            treeCursor += widths[index];
            if (index < treeIds.length - 1) {
                treeCursor += index === 0 ? PRIMARY_BLOCK_GAP : BLOCK_GAP;
            }
        });

        branchLayouts.set(branchId, layout);
        cursorX += branchWidth + BRANCH_GAP;
    });

    /* ---------------------------------------------------------------- *
     * 8. Container nodes
     * ---------------------------------------------------------------- */
    const totalWidth = Math.max(
        0,
        cursorX - (branchOrder.length ? BRANCH_GAP : 0)
    );

    houseNodes.forEach((node) => {
        const layout = branchLayouts.get(node.id);
        if (!layout) return;

        const headMemberId = node.data.headMemberId ?? null;
        const centreOnPrimary = !!headMemberId && layout.trees.length > 0;
        const centre = centreOnPrimary
            ? layout.primaryStart + layout.primaryWidth / 2
            : layout.start + layout.width / 2;

        positions.set(node.id, {
            x: centre - node.width / 2,
            y: mode === 'family' ? houseRowY : 0,
        });
    });

    if (familyNode) {
        positions.set(familyNode.id, {
            x: Math.max(0, totalWidth / 2 - familyNode.width / 2),
            y: familyRowY,
        });
    }

    /* ---------------------------------------------------------------- *
     * 9. Safety net - anything that could not be reached is parked below
     *    the tree instead of being stacked at (0, 0).
     * ---------------------------------------------------------------- */
    let fallbackX = 0;
    let fallbackY: number | null = null;
    graph.nodes.forEach((node) => {
        if (positions.has(node.id)) return;
        if (fallbackY === null) {
            const maxY = Array.from(positions.values()).reduce(
                (max, position) => Math.max(max, position.y),
                0
            );
            fallbackY = maxY + ROW_GAP;
        }
        positions.set(node.id, { x: fallbackX, y: fallbackY });
        fallbackX += node.width + SIBLING_GAP;
    });

    const nodes: PositionedTreeNode[] = graph.nodes.map((node) => ({
        ...node,
        position: positions.get(node.id) ?? { x: 0, y: 0 },
    }));

    return { nodes, edges: graph.edges };
}

/** Exposed for tests: the rendered size of a node kind. */
export const NODE_SIZES: Record<string, { width: number; height: number }> = {
    member: { width: MEMBER_NODE_WIDTH, height: MEMBER_NODE_HEIGHT },
    marriage: { width: MARRIAGE_NODE_SIZE, height: MARRIAGE_NODE_SIZE },
    house: { width: HOUSE_NODE_WIDTH, height: HOUSE_NODE_HEIGHT },
    family: { width: ROOT_NODE_WIDTH, height: ROOT_NODE_HEIGHT },
};

export type { TreeNode };
