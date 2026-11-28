/**
 * Relationship graph construction.
 *
 * This module knows nothing about houses, families or React - it only turns
 * the raw member records into a normalised relationship graph:
 *
 *   - one marriage junction per unique couple (spouse ids are normalised and
 *     de-duplicated, dangling references are dropped),
 *   - one parent -> child relation per *recorded* relationship (the child's
 *     `parents` array and the parent's `children` array are both honoured,
 *     because the two sides can drift apart in the database),
 *   - a single anchor per child so that a child is never drawn twice.
 */

import { coupleKey, idOf, type TreeMember } from './types';

export interface Couple {
    key: string;
    left: string;
    right: string;
    junctionId: string;
}

export type ChildAnchor =
    | { kind: 'junction'; junctionId: string; parentId: string }
    | { kind: 'parent'; parentId: string };

export interface RelationshipGraph {
    /** All member ids of the scope, in input order. */
    memberIds: string[];
    memberMap: Map<string, TreeMember>;
    /** Accepted couples, keyed by the normalised couple key. */
    couples: Map<string, Couple>;
    /** member id -> the couple it belongs to. */
    coupleOfMember: Map<string, Couple>;
    /** child id -> recorded (valid) parents, in priority order. */
    parentsOf: Map<string, string[]>;
    /** parent id -> recorded children. */
    childrenOf: Map<string, string[]>;
    /** marriage junction id -> children attached to that junction. */
    junctionChildrenOf: Map<string, string[]>;
    /** child id -> the single structural anchor it hangs from. */
    anchorOf: Map<string, ChildAnchor>;
    /** Additional (non anchor) parents that still have to be connected. */
    extraParentsOf: Map<string, string[]>;
}

const coupleJunctionId = (a: string, b: string) => `marriage:${coupleKey(a, b)}`;

/**
 * Builds the normalised relationship graph for the given members.
 * Every reference that points outside of `members` is ignored.
 */
export function buildRelationshipGraph(members: TreeMember[]): RelationshipGraph {
    const memberMap = new Map<string, TreeMember>();
    const memberIds: string[] = [];

    members.forEach((member) => {
        const id = String(member?._id ?? '');
        if (!id || memberMap.has(id)) return;
        memberMap.set(id, member);
        memberIds.push(id);
    });

    /* ---------------------------------------------------------------- *
     * 1. Couples
     *
     * A claim is only accepted when the referenced spouse exists in the
     * scope and is not the member itself. Mutual claims win over one sided
     * claims and a member can only ever belong to a single couple.
     * ---------------------------------------------------------------- */
    interface Claim {
        a: string;
        b: string;
        mutual: boolean;
        order: number;
    }

    const claims: Claim[] = [];
    memberIds.forEach((id, order) => {
        const member = memberMap.get(id)!;
        const spouseId = idOf(member.spouse);
        if (!spouseId || !memberMap.has(spouseId) || spouseId === id) return;

        const spouse = memberMap.get(spouseId)!;
        const mutual = idOf(spouse.spouse) === id;

        claims.push({ a: id, b: spouseId, mutual, order });
    });

    claims.sort((x, y) => {
        if (x.mutual !== y.mutual) return x.mutual ? -1 : 1;
        if (x.order !== y.order) return x.order - y.order;
        return x.a.localeCompare(y.a) || x.b.localeCompare(y.b);
    });

    const couples = new Map<string, Couple>();
    const coupleOfMember = new Map<string, Couple>();

    claims.forEach((claim) => {
        if (coupleOfMember.has(claim.a) || coupleOfMember.has(claim.b)) return;

        const key = coupleKey(claim.a, claim.b);
        if (couples.has(key)) return;

        const memberA = memberMap.get(claim.a)!;
        const memberB = memberMap.get(claim.b)!;

        // Husband on the left, wife on the right. Same gender / unknown
        // gender falls back to a stable id ordering.
        const aIsMale = memberA.gender === 'Male';
        const bIsMale = memberB.gender === 'Male';
        let left = claim.a;
        let right = claim.b;
        if (aIsMale !== bIsMale) {
            if (!aIsMale) {
                left = claim.b;
                right = claim.a;
            }
        } else if (claim.a.localeCompare(claim.b) > 0) {
            left = claim.b;
            right = claim.a;
        }

        const couple: Couple = {
            key,
            left,
            right,
            junctionId: coupleJunctionId(left, right),
        };

        couples.set(key, couple);
        coupleOfMember.set(left, couple);
        coupleOfMember.set(right, couple);
    });

    /* ---------------------------------------------------------------- *
     * 2. Parent -> child relations
     *
     * Both directions of the denormalised relation are honoured:
     *   child.parents[]  and  parent.children[]
     * ---------------------------------------------------------------- */
    const parentsOf = new Map<string, string[]>();
    const childrenOf = new Map<string, string[]>();

    const addParent = (childId: string, parentId: string) => {
        if (childId === parentId) return;
        if (!memberMap.has(childId) || !memberMap.has(parentId)) return;

        const list = parentsOf.get(childId) || [];
        if (!list.includes(parentId)) list.push(parentId);
        parentsOf.set(childId, list);

        const children = childrenOf.get(parentId) || [];
        if (!children.includes(childId)) children.push(childId);
        childrenOf.set(parentId, children);
    };

    memberIds.forEach((childId) => {
        const child = memberMap.get(childId)!;
        (child.parents || []).forEach((ref) => {
            const parentId = idOf(ref);
            if (parentId) addParent(childId, parentId);
        });
    });

    memberIds.forEach((parentId) => {
        const parent = memberMap.get(parentId)!;
        (parent.children || []).forEach((ref) => {
            const childId = idOf(ref);
            if (childId) addParent(childId, parentId);
        });
    });

    /* ---------------------------------------------------------------- *
     * 3. Anchor per child (cycle safe)
     * ---------------------------------------------------------------- */
    const anchorOf = new Map<string, ChildAnchor>();
    const junctionChildrenOf = new Map<string, string[]>();
    const extraParentsOf = new Map<string, string[]>();

    /** True when `child` is already an ancestor of `parentId`. */
    const createsCycle = (parentId: string, childId: string) => {
        const seen = new Set<string>();
        const stack = [parentId];
        while (stack.length) {
            const current = stack.pop()!;
            if (current === childId) return true;
            if (seen.has(current)) continue;
            seen.add(current);
            (parentsOf.get(current) || []).forEach((p) => stack.push(p));
        }
        return false;
    };

    memberIds.forEach((childId) => {
        const parents = parentsOf.get(childId) || [];
        if (!parents.length) return;

        const primary = parents[0];
        if (createsCycle(primary, childId)) return;

        const couple = coupleOfMember.get(primary);

        if (couple) {
            // The child belongs to the couple -> it hangs from the shared
            // marriage junction so both parents stay together.
            anchorOf.set(childId, {
                kind: 'junction',
                junctionId: couple.junctionId,
                parentId: primary,
            });
            const list = junctionChildrenOf.get(couple.junctionId) || [];
            list.push(childId);
            junctionChildrenOf.set(couple.junctionId, list);
        } else {
            // Single parent -> the child connects directly to that parent.
            anchorOf.set(childId, { kind: 'parent', parentId: primary });
        }

        // Any further recorded parent that is not covered by the junction
        // still gets a (truthful) direct connection.
        const extras = parents.slice(1).filter((parentId) => {
            if (createsCycle(parentId, childId)) return false;
            const parentCouple = coupleOfMember.get(parentId);
            if (parentCouple && couple && parentCouple.key === couple.key) return false;
            return true;
        });

        if (extras.length) {
            extraParentsOf.set(childId, extras);
        }
    });

    return {
        memberIds,
        memberMap,
        couples,
        coupleOfMember,
        parentsOf,
        childrenOf,
        junctionChildrenOf,
        anchorOf,
        extraParentsOf,
    };
}
