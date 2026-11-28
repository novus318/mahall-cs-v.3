"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.NODE_SIZES = void 0;
exports.layoutFamilyGraph = layoutFamilyGraph;
exports.layoutHouseGraph = layoutHouseGraph;
const types_1 = require("./types");
/** Horizontal gap between two households (houses) of the same family. */
const BRANCH_GAP = 88;
const coupleOwnWidth = () => 2 * types_1.MEMBER_NODE_WIDTH + types_1.SPOUSE_GAP;
const singleOwnWidth = () => types_1.MEMBER_NODE_WIDTH;
function layoutFamilyGraph(graph) {
    return layoutTreeGraph(graph, 'family');
}
function layoutHouseGraph(graph) {
    return layoutTreeGraph(graph, 'house');
}
function layoutTreeGraph(graph, mode) {
    const nodeById = new Map(graph.nodes.map((node) => [node.id, node]));
    const positions = new Map();
    const memberNodes = graph.nodes.filter((node) => node.kind === 'member');
    const marriageNodes = graph.nodes.filter((node) => node.kind === 'marriage');
    const houseNodes = graph.nodes.filter((node) => node.kind === 'house');
    const familyNode = graph.nodes.find((node) => node.kind === 'family');
    /* ---------------------------------------------------------------- *
     * 1. Units
     * ---------------------------------------------------------------- */
    const units = new Map();
    const unitOfMember = new Map();
    const marriageById = new Map(marriageNodes.map((node) => [node.id, node]));
    memberNodes.forEach((node) => {
        const memberId = String(node.data.memberId ?? '');
        const unitId = String(node.data.unitId ?? memberId);
        if (!unitId)
            return;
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
        if (edge.kind !== 'child')
            return;
        const source = nodeById.get(edge.source);
        const target = nodeById.get(edge.target);
        if (!source || !target || target.kind !== 'member')
            return;
        const childUnitId = unitOfMember.get(String(target.data.memberId ?? ''));
        if (!childUnitId)
            return;
        let parentUnitId;
        if (source.kind === 'marriage') {
            parentUnitId = String(source.data.unitId ?? source.id);
        }
        else if (source.kind === 'member') {
            parentUnitId = unitOfMember.get(String(source.data.memberId ?? ''));
        }
        if (!parentUnitId || parentUnitId === childUnitId)
            return;
        const parentUnit = units.get(parentUnitId);
        const childUnit = units.get(childUnitId);
        if (!parentUnit || !childUnit)
            return;
        if (parentUnit.childUnitIds.includes(childUnitId))
            return;
        parentUnit.childUnitIds.push(childUnitId);
        if (!childUnit.parentId)
            childUnit.parentId = parentUnitId;
    });
    /* ---------------------------------------------------------------- *
     * 3. Trees - the root of a tree inside its branch
     * ---------------------------------------------------------------- */
    const rootOfTree = new Map();
    const resolveRoot = (unitId, visiting) => {
        const cached = rootOfTree.get(unitId);
        if (cached)
            return cached;
        const unit = units.get(unitId);
        if (!unit)
            return unitId;
        if (visiting.has(unitId))
            return unitId;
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
    const treesOfBranch = new Map();
    units.forEach((unit) => {
        const root = rootOfTree.get(unit.id) ?? unit.id;
        const branchMap = treesOfBranch.get(unit.branchId) || new Map();
        const tree = branchMap.get(root) || [];
        tree.push(unit);
        branchMap.set(root, tree);
        treesOfBranch.set(unit.branchId, branchMap);
    });
    /* ---------------------------------------------------------------- *
     * 4. Measuring
     * ---------------------------------------------------------------- */
    const widthCache = new Map();
    const childrenInSameBranch = (unit) => unit.childUnitIds.filter((childId) => {
        const child = units.get(childId);
        return !!child && child.branchId === unit.branchId;
    });
    const measure = (unitId, guard = new Set()) => {
        const cached = widthCache.get(unitId);
        if (cached !== undefined)
            return cached;
        const unit = units.get(unitId);
        if (!unit)
            return singleOwnWidth();
        if (guard.has(unitId)) {
            return unit.kind === 'couple' ? coupleOwnWidth() : singleOwnWidth();
        }
        const nextGuard = new Set(guard);
        nextGuard.add(unitId);
        const children = childrenInSameBranch(unit);
        let childrenWidth = 0;
        children.forEach((childId, index) => {
            childrenWidth += measure(childId, nextGuard);
            if (index < children.length - 1)
                childrenWidth += types_1.SIBLING_GAP;
        });
        const ownWidth = unit.kind === 'couple' ? coupleOwnWidth() : singleOwnWidth();
        const width = Math.max(ownWidth, childrenWidth);
        widthCache.set(unitId, width);
        return width;
    };
    /* ---------------------------------------------------------------- *
     * 5. Placing
     * ---------------------------------------------------------------- */
    const placeUnit = (unitId, left, rowY, guard = new Set()) => {
        const unit = units.get(unitId);
        if (!unit)
            return left;
        if (guard.has(unitId))
            return left;
        const nextGuard = new Set(guard);
        nextGuard.add(unitId);
        const width = measure(unitId);
        const ownWidth = unit.kind === 'couple' ? coupleOwnWidth() : singleOwnWidth();
        const ownLeft = left + (width - ownWidth) / 2;
        let anchorX = ownLeft + ownWidth / 2;
        if (unit.kind === 'couple') {
            const [leftId, rightId] = unit.memberIds;
            if (leftId)
                positions.set((0, types_1.memberNodeId)(leftId), { x: ownLeft, y: rowY });
            if (rightId) {
                positions.set((0, types_1.memberNodeId)(rightId), {
                    x: ownLeft + types_1.MEMBER_NODE_WIDTH + types_1.SPOUSE_GAP,
                    y: rowY,
                });
            }
            if (unit.junctionId) {
                positions.set(unit.junctionId, {
                    x: ownLeft + types_1.MEMBER_NODE_WIDTH + types_1.SPOUSE_GAP / 2 - types_1.MARRIAGE_NODE_SIZE / 2,
                    y: rowY + types_1.MEMBER_NODE_HEIGHT / 2 - types_1.MARRIAGE_NODE_SIZE / 2,
                });
            }
            anchorX = ownLeft + types_1.MEMBER_NODE_WIDTH + types_1.SPOUSE_GAP / 2;
        }
        else {
            const memberId = unit.memberIds[0];
            if (memberId)
                positions.set((0, types_1.memberNodeId)(memberId), { x: ownLeft, y: rowY });
            anchorX = ownLeft + types_1.MEMBER_NODE_WIDTH / 2;
        }
        const children = childrenInSameBranch(unit);
        if (!children.length)
            return width;
        const childWidths = children.map((childId) => measure(childId));
        const childrenWidth = childWidths.reduce((sum, value) => sum + value, 0) +
            types_1.SIBLING_GAP * Math.max(0, children.length - 1);
        let cursor = anchorX - childrenWidth / 2;
        children.forEach((childId, index) => {
            placeUnit(childId, cursor, rowY + types_1.ROW_GAP, nextGuard);
            cursor += childWidths[index] + types_1.SIBLING_GAP;
        });
        return width;
    };
    /* ---------------------------------------------------------------- *
     * 6. Rows
     * ---------------------------------------------------------------- */
    const familyRowY = 0;
    const houseRowY = mode === 'family' ? types_1.ROOT_NODE_HEIGHT + types_1.ROOT_GAP : 0;
    const memberRowY = mode === 'family'
        ? houseRowY + types_1.HOUSE_NODE_HEIGHT + types_1.HOUSE_GAP
        : types_1.ROOT_NODE_HEIGHT + types_1.ROOT_GAP;
    /* ---------------------------------------------------------------- *
     * 7. Branches
     * ---------------------------------------------------------------- */
    const branchOrder = [];
    if (mode === 'family') {
        houseNodes.forEach((node) => branchOrder.push(node.id));
    }
    else {
        houseNodes.forEach((node) => branchOrder.push(node.id));
    }
    // Neutral branch (members without a house) always comes last.
    const allBranches = Array.from(treesOfBranch.keys()).filter((branchId) => !branchOrder.includes(branchId));
    branchOrder.push(...allBranches);
    const branchLayouts = new Map();
    let cursorX = 0;
    branchOrder.forEach((branchId) => {
        const treeMap = treesOfBranch.get(branchId);
        const treeIds = treeMap
            ? Array.from(treeMap.keys()).sort((a, b) => {
                const orderA = units.get(a)?.treeOrder ?? 0;
                const orderB = units.get(b)?.treeOrder ?? 0;
                if (orderA !== orderB)
                    return orderA - orderB;
                return a.localeCompare(b);
            })
            : [];
        const widths = treeIds.map((treeId) => measure(treeId));
        const totalTreeWidth = widths.reduce((sum, value) => sum + value, 0);
        const gaps = treeIds.length > 1
            ? treeIds.reduce((sum, _treeId, index) => {
                if (index === 0)
                    return sum;
                // The primary family block is separated a bit more from
                // the neutral blocks so the two never read as siblings.
                return sum + (index === 1 ? types_1.PRIMARY_BLOCK_GAP : types_1.BLOCK_GAP);
            }, 0)
            : 0;
        const branchWidth = Math.max(totalTreeWidth + gaps, houseNodes.some((node) => node.id === branchId) ? types_1.HOUSE_NODE_WIDTH : 0);
        const layout = {
            start: cursorX,
            width: branchWidth,
            primaryStart: cursorX,
            primaryWidth: widths[0] ?? types_1.HOUSE_NODE_WIDTH,
            trees: treeIds,
        };
        // Place the trees of this branch
        let treeCursor = cursorX;
        treeIds.forEach((treeId, index) => {
            placeUnit(treeId, treeCursor, memberRowY);
            treeCursor += widths[index];
            if (index < treeIds.length - 1) {
                treeCursor += index === 0 ? types_1.PRIMARY_BLOCK_GAP : types_1.BLOCK_GAP;
            }
        });
        branchLayouts.set(branchId, layout);
        cursorX += branchWidth + BRANCH_GAP;
    });
    /* ---------------------------------------------------------------- *
     * 8. Container nodes
     * ---------------------------------------------------------------- */
    const totalWidth = Math.max(0, cursorX - (branchOrder.length ? BRANCH_GAP : 0));
    houseNodes.forEach((node) => {
        const layout = branchLayouts.get(node.id);
        if (!layout)
            return;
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
    let fallbackY = null;
    graph.nodes.forEach((node) => {
        if (positions.has(node.id))
            return;
        if (fallbackY === null) {
            const maxY = Array.from(positions.values()).reduce((max, position) => Math.max(max, position.y), 0);
            fallbackY = maxY + types_1.ROW_GAP;
        }
        positions.set(node.id, { x: fallbackX, y: fallbackY });
        fallbackX += node.width + types_1.SIBLING_GAP;
    });
    const nodes = graph.nodes.map((node) => ({
        ...node,
        position: positions.get(node.id) ?? { x: 0, y: 0 },
    }));
    return { nodes, edges: graph.edges };
}
/** Exposed for tests: the rendered size of a node kind. */
exports.NODE_SIZES = {
    member: { width: types_1.MEMBER_NODE_WIDTH, height: types_1.MEMBER_NODE_HEIGHT },
    marriage: { width: types_1.MARRIAGE_NODE_SIZE, height: types_1.MARRIAGE_NODE_SIZE },
    house: { width: types_1.HOUSE_NODE_WIDTH, height: types_1.HOUSE_NODE_HEIGHT },
    family: { width: types_1.ROOT_NODE_WIDTH, height: types_1.ROOT_NODE_HEIGHT },
};
