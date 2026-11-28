/**
 * Graph construction for the two visualisation contexts.
 *
 *   buildFamilyGraph(family, houses, members)  ->  Family -> House -> Household
 *   buildHouseGraph(house, members)            ->  House -> Household
 *
 * Both share the exact same relationship logic (see `relationship.ts`); only
 * the root construction differs.
 */

import {
    HOUSE_NODE_HEIGHT,
    HOUSE_NODE_WIDTH,
    ROOT_NODE_HEIGHT,
    ROOT_NODE_WIDTH,
    coupleKey,
    familyNodeId,
    houseNodeId,
    idOf,
    memberNodeId,
    marriageNodeId,
    type TreeEdge,
    type TreeEdgeKind,
    type TreeFamily,
    type TreeGraph,
    type TreeHouse,
    type TreeMember,
    type TreeNode,
} from './types';
import { buildRelationshipGraph, type RelationshipGraph } from './relationship';

const UNASSIGNED_BRANCH = 'branch:unassigned';

/* ------------------------------------------------------------------ *
 * Internal structures
 * ------------------------------------------------------------------ */

interface Unit {
    id: string;
    kind: 'couple' | 'single';
    memberIds: string[];
    junctionId?: string;
    branchId: string;
    parentId?: string;
    childUnitIds: string[];
    treeId: string;
    treeOrder: number;
}

interface BranchSpec {
    id: string;
    label: string;
    /** node id of the container the branch hangs from (house node / family root) */
    containerId: string;
    /** designated head of the branch (only set for houses) */
    headMemberId: string | null;
    memberIds: string[];
}

const isMovedOut = (member?: TreeMember) => member?.status === 'Moved Out';

/** Natural sort so that "House 2" comes before "House 10". */
const naturalCompare = (a: string, b: string) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

const relationshipLabel = (
    member: TreeMember,
    ctx: {
        isHead: boolean;
        isSpouseOfHead: boolean;
        hasParents: boolean;
        hasSpouse: boolean;
        hasChildren: boolean;
    }
): string => {
    if (ctx.isHead) return 'Head of House';
    if (ctx.isSpouseOfHead) return 'Spouse';
    if (ctx.hasParents) return member.gender === 'Female' ? 'Daughter' : 'Son';
    if (ctx.hasSpouse) return member.gender === 'Female' ? 'Wife' : 'Husband';
    if (ctx.hasChildren) return member.gender === 'Female' ? 'Mother' : 'Father';

    const declared = member.relationshipToHead;
    if (declared && declared !== 'Other' && declared !== 'Head') return declared;

    return 'Resident';
};

/* ------------------------------------------------------------------ *
 * Shared graph assembly
 * ------------------------------------------------------------------ */

interface AssembleOptions {
    /** the root node of the visualisation (family root or house root) */
    rootNode: TreeNode;
    /** additional container nodes (the house nodes of a family) */
    containerNodes: TreeNode[];
    /** edges that start at the root node (family -> house) */
    rootEdges: Array<{ id: string; target: string; kind: TreeEdgeKind }>;
    branches: BranchSpec[];
    rel: RelationshipGraph;
    /** branch id -> the member that is the designated head of that branch */
    headOfBranch: Map<string, string | null>;
    /** member id -> branch id the member lives in (before unit inheritance) */
    homeBranchOfMember: Map<string, string>;
    /** member id -> display name of the house the member lives in */
    houseLabelOfMember: Map<string, string>;
}

function assembleGraph(options: AssembleOptions): TreeGraph {
    const {
        rootNode,
        containerNodes,
        rootEdges,
        branches,
        rel,
        headOfBranch,
        homeBranchOfMember,
        houseLabelOfMember,
    } = options;

    const nodes: TreeNode[] = [rootNode, ...containerNodes];
    const edges: TreeEdge[] = [];
    const edgeKeys = new Set<string>();

    const addEdge = (edge: TreeEdge) => {
        const key = `${edge.source}->${edge.target}->${edge.kind}`;
        if (edgeKeys.has(key)) return;
        edgeKeys.add(key);
        edges.push(edge);
    };

    const memberById = rel.memberMap;
    const branchById = new Map(branches.map((b) => [b.id, b]));

    /* ---------------------------------------------------------------- *
     * Handle allocation - every container gets one handle per outgoing
     * edge so that the connectors never overlap on a single point.
     * ---------------------------------------------------------------- */
    const outgoingHandles = new Map<string, string[]>();
    const takeHandle = (containerId: string) => {
        const list = outgoingHandles.get(containerId) || [];
        const handle = `out-${list.length}`;
        list.push(handle);
        outgoingHandles.set(containerId, list);
        return handle;
    };

    rootEdges.forEach((edge) => {
        addEdge({
            id: edge.id,
            source: rootNode.id,
            target: edge.target,
            kind: edge.kind,
            sourceHandle: takeHandle(rootNode.id),
            targetHandle: 'top',
        });
    });

    /* ---------------------------------------------------------------- *
     * 1. Units - a couple is one unit, a single person is one unit
     * ---------------------------------------------------------------- */
    const units = new Map<string, Unit>();
    const unitOfMember = new Map<string, string>();

    rel.couples.forEach((couple) => {
        const unit: Unit = {
            id: couple.junctionId,
            kind: 'couple',
            memberIds: [couple.left, couple.right],
            junctionId: couple.junctionId,
            branchId: '',
            childUnitIds: [],
            treeId: '',
            treeOrder: 0,
        };
        units.set(unit.id, unit);
        unitOfMember.set(couple.left, unit.id);
        unitOfMember.set(couple.right, unit.id);
    });

    rel.memberIds.forEach((memberId) => {
        if (unitOfMember.has(memberId)) return;
        const unit: Unit = {
            id: memberId,
            kind: 'single',
            memberIds: [memberId],
            branchId: '',
            childUnitIds: [],
            treeId: '',
            treeOrder: 0,
        };
        units.set(unit.id, unit);
        unitOfMember.set(memberId, unit.id);
    });

    /* ---------------------------------------------------------------- *
     * 2. Unit parents (cycle safe)
     * ---------------------------------------------------------------- */
    rel.memberIds.forEach((childId) => {
        const anchor = rel.anchorOf.get(childId);
        if (!anchor) return;

        const childUnitId = unitOfMember.get(childId);
        if (!childUnitId) return;

        const parentUnitId =
            anchor.kind === 'junction'
                ? anchor.junctionId
                : unitOfMember.get(anchor.parentId);
        if (!parentUnitId || parentUnitId === childUnitId) return;

        // Reject relationships that would close a cycle in the unit forest.
        const seen = new Set<string>();
        const stack = [parentUnitId];
        let cyclic = false;
        while (stack.length) {
            const current = stack.pop()!;
            if (current === childUnitId) {
                cyclic = true;
                break;
            }
            if (seen.has(current)) continue;
            seen.add(current);
            const parent = units.get(current)?.parentId;
            if (parent) stack.push(parent);
        }
        if (cyclic) return;

        const parentUnit = units.get(parentUnitId);
        if (!parentUnit) return;
        if (parentUnit.childUnitIds.includes(childUnitId)) return;

        parentUnit.childUnitIds.push(childUnitId);
        units.get(childUnitId)!.parentId = parentUnitId;
    });

    /* ---------------------------------------------------------------- *
     * 3. Branch of every unit
     *
     *  - a unit that contains the designated head of a house always belongs
     *    to that house,
     *  - otherwise a unit inherits the branch of its parent unit (this is
     *    what keeps cross house relationships together),
     *  - otherwise it falls back to the house its members live in.
     * ---------------------------------------------------------------- */
    const forcedBranchOfUnit = new Map<string, string>();
    units.forEach((unit) => {
        unit.memberIds.forEach((memberId) => {
            const home = homeBranchOfMember.get(memberId);
            if (!home || home === UNASSIGNED_BRANCH) return;
            if (headOfBranch.get(home) !== memberId) return;
            forcedBranchOfUnit.set(unit.id, home);
        });
    });

    const homeBranchOfUnit = (unit: Unit): string => {
        for (const memberId of unit.memberIds) {
            const home = homeBranchOfMember.get(memberId);
            if (home && home !== UNASSIGNED_BRANCH) return home;
        }
        return UNASSIGNED_BRANCH;
    };

    const resolveUnitBranch = (unitId: string, visiting: Set<string>): string => {
        const unit = units.get(unitId);
        if (!unit) return UNASSIGNED_BRANCH;
        if (unit.branchId) return unit.branchId;

        const forced = forcedBranchOfUnit.get(unitId);
        if (forced) {
            unit.branchId = forced;
            return forced;
        }

        if (visiting.has(unitId)) {
            unit.branchId = homeBranchOfUnit(unit);
            return unit.branchId;
        }
        visiting.add(unitId);

        const parentId = unit.parentId;
        unit.branchId = parentId
            ? resolveUnitBranch(parentId, visiting)
            : homeBranchOfUnit(unit);

        visiting.delete(unitId);
        return unit.branchId;
    };

    units.forEach((unit) => resolveUnitBranch(unit.id, new Set()));

    /* ---------------------------------------------------------------- *
     * 4. Trees - a tree is a root unit plus all of its descendants
     * ---------------------------------------------------------------- */
    const resolveTreeId = (unitId: string, visiting: Set<string>): string => {
        const unit = units.get(unitId);
        if (!unit) return unitId;
        if (unit.treeId) return unit.treeId;
        if (visiting.has(unitId)) {
            unit.treeId = unitId;
            return unitId;
        }
        visiting.add(unitId);

        const parentId = unit.parentId;
        let treeId = unitId;
        if (parentId) {
            const parent = units.get(parentId);
            if (parent && parent.branchId === unit.branchId) {
                treeId = resolveTreeId(parentId, visiting);
            }
        }

        visiting.delete(unitId);
        unit.treeId = treeId;
        return treeId;
    };

    units.forEach((unit) => resolveTreeId(unit.id, new Set()));

    /* ---------------------------------------------------------------- *
     * 5. Tree order - the family tree of the branch comes first
     * ---------------------------------------------------------------- */
    const treesByBranch = new Map<string, Set<string>>();
    units.forEach((unit) => {
        const set = treesByBranch.get(unit.branchId) || new Set<string>();
        set.add(unit.treeId);
        treesByBranch.set(unit.branchId, set);
    });

    const anchorMemberOfTree = (treeId: string): string => {
        const root = units.get(treeId);
        return root?.memberIds[0] ?? '';
    };

    /** Number of people in a tree - used to order the blocks of a household. */
    const treeSize = new Map<string, number>();
    units.forEach((unit) => {
        treeSize.set(
            unit.treeId,
            (treeSize.get(unit.treeId) ?? 0) + unit.memberIds.length
        );
    });

    const treeOrderOfBranch = new Map<string, Map<string, number>>();
    treesByBranch.forEach((treeIds, branchId) => {
        const head = headOfBranch.get(branchId) ?? null;
        const headUnitId = head ? unitOfMember.get(head) : undefined;

        const primaryTree =
            headUnitId && treeIds.has(units.get(headUnitId)?.treeId ?? '')
                ? units.get(headUnitId)!.treeId
                : null;

        const ordered = Array.from(treeIds).sort((a, b) => {
            if (primaryTree && a === primaryTree) return -1;
            if (primaryTree && b === primaryTree) return 1;
            // Without a designated head the biggest block is drawn first so
            // that the actual family stays in the leading position.
            const sizeDiff = (treeSize.get(b) ?? 0) - (treeSize.get(a) ?? 0);
            if (sizeDiff !== 0) return sizeDiff;
            return anchorMemberOfTree(a).localeCompare(anchorMemberOfTree(b));
        });

        const order = new Map<string, number>();
        ordered.forEach((treeId, index) => order.set(treeId, index));
        treeOrderOfBranch.set(branchId, order);
    });

    units.forEach((unit) => {
        unit.treeOrder = treeOrderOfBranch.get(unit.branchId)?.get(unit.treeId) ?? 0;
    });

    /* ---------------------------------------------------------------- *
     * 6. Member + marriage nodes
     * ---------------------------------------------------------------- */
    const spouseOfHeadByBranch = new Map<string, string | null>();
    headOfBranch.forEach((headId, branchId) => {
        if (!headId) {
            spouseOfHeadByBranch.set(branchId, null);
            return;
        }
        const head = memberById.get(headId);
        const spouseId = idOf(head?.spouse);
        spouseOfHeadByBranch.set(
            branchId,
            spouseId && memberById.has(spouseId) ? spouseId : null
        );
    });

    const primaryTreeOfBranch = new Map<string, string | null>();
    branches.forEach((branch) => {
        const head = headOfBranch.get(branch.id) ?? null;
        const headUnitId = head ? unitOfMember.get(head) : undefined;
        primaryTreeOfBranch.set(
            branch.id,
            headUnitId ? units.get(headUnitId)?.treeId ?? null : null
        );
    });

    const memberNodes: TreeNode[] = [];
    const marriageNodes: TreeNode[] = [];

    /**
     * Visual order of a couple. The designated head of the house always stays
     * on the left, otherwise the husband is drawn on the left.
     */
    const spouseOrder = (couple: { left: string; right: string; junctionId: string }): [string, string] => {
        const unit = units.get(couple.junctionId);
        const head = unit ? headOfBranch.get(unit.branchId) ?? null : null;
        if (head === couple.right) return [couple.right, couple.left];
        return [couple.left, couple.right];
    };

    rel.couples.forEach((couple) => {
        const unit = units.get(couple.junctionId)!;
        marriageNodes.push({
            id: marriageNodeId(couple.left, couple.right),
            kind: 'marriage',
            label: '',
            width: 14,
            height: 14,
            data: {
                kind: 'marriage',
                label: '',
                spouseIds: spouseOrder(couple),
                childIds: rel.junctionChildrenOf.get(couple.junctionId) || [],
                branchId: unit.branchId,
                unitId: unit.id,
                treeId: unit.treeId,
                treeOrder: unit.treeOrder,
            },
        });
    });

    rel.memberIds.forEach((memberId) => {
        const member = memberById.get(memberId)!;
        const unit = units.get(unitOfMember.get(memberId)!)!;
        const head = headOfBranch.get(unit.branchId) ?? null;
        const spouseOfHead = spouseOfHeadByBranch.get(unit.branchId) ?? null;
        const couple = rel.coupleOfMember.get(memberId);

        const isHead = head === memberId;
        const isSpouseOfHead = spouseOfHead === memberId;
        const hasParents = (rel.parentsOf.get(memberId) || []).length > 0;
        const hasChildren = (rel.childrenOf.get(memberId) || []).length > 0;
        const hasSpouse = !!couple;

        const primaryTree = primaryTreeOfBranch.get(unit.branchId) ?? null;
        const isResident = primaryTree !== null && unit.treeId !== primaryTree;

        const memberHouseId = idOf(member.house);
        const branchHouseId = unit.branchId.startsWith('house:')
            ? unit.branchId.slice('house:'.length)
            : null;
        const isCrossHouse = !!(
            branchHouseId &&
            memberHouseId &&
            branchHouseId !== memberHouseId
        );

        memberNodes.push({
            id: memberNodeId(memberId),
            kind: 'member',
            label: member.name,
            width: 190,
            height: 96,
            data: {
                kind: 'member',
                label: member.name,
                memberId,
                gender: member.gender,
                dateOfBirth: member.dateOfBirth ?? null,
                status: member.status,
                relationship: relationshipLabel(member, {
                    isHead,
                    isSpouseOfHead,
                    hasParents,
                    hasSpouse,
                    hasChildren,
                }),
                isHead,
                isResident,
                isMarried: hasSpouse,
                isMovedOut: isMovedOut(member),
                branchId: unit.branchId,
                unitId: unit.id,
                treeId: unit.treeId,
                treeOrder: unit.treeOrder,
                isTreeAnchor: anchorMemberOfTree(unit.treeId) === memberId,
                houseId: memberHouseId ?? undefined,
                houseLabel: houseLabelOfMember.get(memberId),
                isCrossHouse,
            },
        });
    });

    nodes.push(...memberNodes, ...marriageNodes);

    /* ---------------------------------------------------------------- *
     * 7. Relationship edges
     * ---------------------------------------------------------------- */
    rel.couples.forEach((couple) => {
        const [leftId, rightId] = spouseOrder(couple);
        addEdge({
            id: `edge:spouse:${leftId}:${couple.junctionId}`,
            source: memberNodeId(leftId),
            target: marriageNodeId(couple.left, couple.right),
            kind: 'spouse',
            sourceHandle: 'right',
            targetHandle: 'left',
        });
        addEdge({
            id: `edge:spouse:${rightId}:${couple.junctionId}`,
            source: memberNodeId(rightId),
            target: marriageNodeId(couple.left, couple.right),
            kind: 'spouse',
            sourceHandle: 'left',
            targetHandle: 'right',
        });
    });

    rel.memberIds.forEach((childId) => {
        const anchor = rel.anchorOf.get(childId);
        if (!anchor) return;

        if (anchor.kind === 'junction') {
            const couple = Array.from(rel.couples.values()).find(
                (c) => c.junctionId === anchor.junctionId
            );
            if (!couple) return;
            addEdge({
                id: `edge:child:${anchor.junctionId}:${childId}`,
                source: marriageNodeId(couple.left, couple.right),
                target: memberNodeId(childId),
                kind: 'child',
                sourceHandle: 'bottom',
                targetHandle: 'top',
            });
        } else {
            addEdge({
                id: `edge:child:${anchor.parentId}:${childId}`,
                source: memberNodeId(anchor.parentId),
                target: memberNodeId(childId),
                kind: 'child',
                sourceHandle: 'bottom',
                targetHandle: 'top',
            });
        }

        (rel.extraParentsOf.get(childId) || []).forEach((parentId) => {
            addEdge({
                id: `edge:child-extra:${parentId}:${childId}`,
                source: memberNodeId(parentId),
                target: memberNodeId(childId),
                kind: 'child',
                sourceHandle: 'bottom',
                targetHandle: 'top',
            });
        });
    });

    /* ---------------------------------------------------------------- *
     * 8. Household edges
     *    - house -> designated head (gold)
     *    - house -> neutral branch anchor (grey, dashed)
     * ---------------------------------------------------------------- */
    branches.forEach((branch) => {
        const head = headOfBranch.get(branch.id) ?? null;
        const primaryTree = primaryTreeOfBranch.get(branch.id) ?? null;
        const treeIds = Array.from(treesByBranch.get(branch.id) || []);
        const orderedTrees = treeIds
            .slice()
            .sort(
                (a, b) =>
                    (treeOrderOfBranch.get(branch.id)?.get(a) ?? 0) -
                    (treeOrderOfBranch.get(branch.id)?.get(b) ?? 0)
            );

        orderedTrees.forEach((treeId) => {
            const anchorId = anchorMemberOfTree(treeId);
            if (!anchorId) return;

            if (head && treeId === primaryTree) {
                addEdge({
                    id: `edge:head:${branch.id}:${head}`,
                    source: branch.containerId,
                    target: memberNodeId(head),
                    kind: 'house-head',
                    sourceHandle: takeHandle(branch.containerId),
                    targetHandle: 'top',
                });
                return;
            }

            addEdge({
                id: `edge:resident:${branch.id}:${treeId}`,
                source: branch.containerId,
                target: memberNodeId(anchorId),
                kind: 'resident',
                sourceHandle: takeHandle(branch.containerId),
                targetHandle: 'top',
            });
        });
    });

    /* ---------------------------------------------------------------- *
     * 9. Container handles
     * ---------------------------------------------------------------- */
    outgoingHandles.forEach((handles, containerId) => {
        const node = nodes.find((n) => n.id === containerId);
        if (node) node.data.sourceHandles = handles;
    });

    return { nodes, edges };
}

/* ------------------------------------------------------------------ *
 * Public API
 * ------------------------------------------------------------------ */

/**
 * Family level tree: Family root -> House -> Head of house -> relationships.
 */
export function buildFamilyGraph(
    family: TreeFamily,
    houses: TreeHouse[],
    members: TreeMember[]
): TreeGraph {
    const familyId = String(family?._id ?? 'family');
    const rel = buildRelationshipGraph(members);

    const houseList = (houses || [])
        .map((house) => ({
            id: houseNodeId(String(house._id)),
            raw: house,
            houseId: String(house._id),
        }))
        .sort((a, b) => {
            const byName = naturalCompare(a.raw.name || '', b.raw.name || '');
            if (byName !== 0) return byName;
            return naturalCompare(a.raw.customId || '', b.raw.customId || '');
        });

    const houseIds = new Set(houseList.map((h) => h.houseId));
    const houseLabelById = new Map(houseList.map((h) => [h.houseId, h.raw.name]));

    /* ---------------------------------------------------------------- *
     * Heads - only `house.head` designates a head. When it is missing or
     * invalid the house is rendered without a head.
     * ---------------------------------------------------------------- */
    const headOfHouse = new Map<string, string | null>();
    houseList.forEach(({ raw, houseId }) => {
        const rawHead = idOf(raw.head);
        const valid =
            rawHead &&
            rel.memberMap.has(rawHead) &&
            idOf(rel.memberMap.get(rawHead)!.house) === houseId;
        headOfHouse.set(houseId, valid ? rawHead : null);
    });

    const homeBranchOfMember = new Map<string, string>();
    const houseLabelOfMember = new Map<string, string>();
    rel.memberIds.forEach((memberId) => {
        const member = rel.memberMap.get(memberId)!;
        const houseId = idOf(member.house);
        if (houseId && houseIds.has(houseId)) {
            homeBranchOfMember.set(memberId, houseNodeId(houseId));
            const label = houseLabelById.get(houseId);
            if (label) houseLabelOfMember.set(memberId, label);
        } else {
            homeBranchOfMember.set(memberId, UNASSIGNED_BRANCH);
        }
    });

    /* ---------------------------------------------------------------- *
     * Branches - one per house plus a neutral branch for members without
     * a house inside this family.
     * ---------------------------------------------------------------- */
    const branches: BranchSpec[] = houseList.map(({ id, houseId }) => ({
        id,
        label: houseLabelById.get(houseId) || '',
        containerId: id,
        headMemberId: headOfHouse.get(houseId) ?? null,
        memberIds: [],
    }));

    branches.push({
        id: UNASSIGNED_BRANCH,
        label: 'Unassigned',
        containerId: familyNodeId(familyId),
        headMemberId: null,
        memberIds: [],
    });

    rel.memberIds.forEach((memberId) => {
        const branchId = homeBranchOfMember.get(memberId) ?? UNASSIGNED_BRANCH;
        const spec = branches.find((b) => b.id === branchId);
        if (spec) spec.memberIds.push(memberId);
    });

    const headOfBranch = new Map<string, string | null>();
    branches.forEach((branch) => {
        if (branch.id === UNASSIGNED_BRANCH) {
            headOfBranch.set(branch.id, null);
            return;
        }
        const houseId = branch.id.replace(/^house:/, '');
        headOfBranch.set(branch.id, headOfHouse.get(houseId) ?? null);
    });

    /* ---------------------------------------------------------------- *
     * Nodes
     * ---------------------------------------------------------------- */
    const familyNode: TreeNode = {
        id: familyNodeId(familyId),
        kind: 'family',
        label: family?.name || 'Family',
        sublabel: family?.customId,
        width: ROOT_NODE_WIDTH,
        height: ROOT_NODE_HEIGHT,
        data: {
            kind: 'family',
            label: family?.name || 'Family',
            sublabel: family?.customId,
            rootKind: 'family',
        },
    };

    const houseNodes: TreeNode[] = houseList.map(({ id, raw, houseId }) => ({
        id,
        kind: 'house',
        label: raw.name,
        sublabel: raw.customId,
        width: HOUSE_NODE_WIDTH,
        height: HOUSE_NODE_HEIGHT,
        data: {
            kind: 'house',
            label: raw.name,
            sublabel: raw.customId,
            rootKind: 'branch',
            houseId,
            headMemberId: headOfHouse.get(houseId) ?? null,
            memberCount: rel.memberIds.filter(
                (memberId) => idOf(rel.memberMap.get(memberId)!.house) === houseId
            ).length,
        },
    }));

    const rootEdges = houseList.map(({ id, houseId }) => ({
        id: `edge:family-house:${houseId}`,
        target: id,
        kind: 'family-house' as TreeEdgeKind,
    }));

    return assembleGraph({
        rootNode: familyNode,
        containerNodes: houseNodes,
        rootEdges,
        branches,
        rel,
        headOfBranch,
        homeBranchOfMember,
        houseLabelOfMember,
    });
}

/**
 * House level tree: the house itself is the root, only the members of that
 * household are shown.
 */
export function buildHouseGraph(house: TreeHouse, members: TreeMember[]): TreeGraph {
    const houseId = String(house?._id ?? 'house');
    const rel = buildRelationshipGraph(members);
    const branchId = houseNodeId(houseId);

    const rawHead = idOf(house?.head);
    const validHead =
        rawHead &&
        rel.memberMap.has(rawHead) &&
        idOf(rel.memberMap.get(rawHead)!.house) === houseId
            ? rawHead
            : null;

    const homeBranchOfMember = new Map<string, string>();
    const houseLabelOfMember = new Map<string, string>();
    rel.memberIds.forEach((memberId) => {
        homeBranchOfMember.set(memberId, branchId);
        houseLabelOfMember.set(memberId, house?.name);
    });

    const branches: BranchSpec[] = [
        {
            id: branchId,
            label: house?.name || '',
            containerId: branchId,
            headMemberId: validHead,
            memberIds: rel.memberIds.slice(),
        },
    ];

    const headOfBranch = new Map<string, string | null>([[branchId, validHead]]);

    const houseNode: TreeNode = {
        id: branchId,
        kind: 'house',
        label: house?.name || 'House',
        sublabel: house?.customId,
        width: HOUSE_NODE_WIDTH,
        height: HOUSE_NODE_HEIGHT,
        data: {
            kind: 'house',
            label: house?.name || 'House',
            sublabel: house?.customId,
            rootKind: 'root',
            houseId,
            headMemberId: validHead,
            memberCount: members.length,
        },
    };

    return assembleGraph({
        rootNode: houseNode,
        containerNodes: [],
        rootEdges: [],
        branches,
        rel,
        headOfBranch,
        homeBranchOfMember,
        houseLabelOfMember,
    });
}

/** Re-exported for convenience / tests. */
export { coupleKey };
