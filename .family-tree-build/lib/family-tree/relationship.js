"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildRelationshipGraph = buildRelationshipGraph;
const types_1 = require("./types");
const coupleJunctionId = (a, b) => `marriage:${(0, types_1.coupleKey)(a, b)}`;
/**
 * Builds the normalised relationship graph for the given members.
 * Every reference that points outside of `members` is ignored.
 */
function buildRelationshipGraph(members) {
    const memberMap = new Map();
    const memberIds = [];
    members.forEach((member) => {
        const id = String(member?._id ?? '');
        if (!id || memberMap.has(id))
            return;
        memberMap.set(id, member);
        memberIds.push(id);
    });
    const claims = [];
    memberIds.forEach((id, order) => {
        const member = memberMap.get(id);
        const spouseId = (0, types_1.idOf)(member.spouse);
        if (!spouseId || !memberMap.has(spouseId) || spouseId === id)
            return;
        const spouse = memberMap.get(spouseId);
        const mutual = (0, types_1.idOf)(spouse.spouse) === id;
        claims.push({ a: id, b: spouseId, mutual, order });
    });
    claims.sort((x, y) => {
        if (x.mutual !== y.mutual)
            return x.mutual ? -1 : 1;
        if (x.order !== y.order)
            return x.order - y.order;
        return x.a.localeCompare(y.a) || x.b.localeCompare(y.b);
    });
    const couples = new Map();
    const coupleOfMember = new Map();
    claims.forEach((claim) => {
        if (coupleOfMember.has(claim.a) || coupleOfMember.has(claim.b))
            return;
        const key = (0, types_1.coupleKey)(claim.a, claim.b);
        if (couples.has(key))
            return;
        const memberA = memberMap.get(claim.a);
        const memberB = memberMap.get(claim.b);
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
        }
        else if (claim.a.localeCompare(claim.b) > 0) {
            left = claim.b;
            right = claim.a;
        }
        const couple = {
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
    const parentsOf = new Map();
    const childrenOf = new Map();
    const addParent = (childId, parentId) => {
        if (childId === parentId)
            return;
        if (!memberMap.has(childId) || !memberMap.has(parentId))
            return;
        const list = parentsOf.get(childId) || [];
        if (!list.includes(parentId))
            list.push(parentId);
        parentsOf.set(childId, list);
        const children = childrenOf.get(parentId) || [];
        if (!children.includes(childId))
            children.push(childId);
        childrenOf.set(parentId, children);
    };
    memberIds.forEach((childId) => {
        const child = memberMap.get(childId);
        (child.parents || []).forEach((ref) => {
            const parentId = (0, types_1.idOf)(ref);
            if (parentId)
                addParent(childId, parentId);
        });
    });
    memberIds.forEach((parentId) => {
        const parent = memberMap.get(parentId);
        (parent.children || []).forEach((ref) => {
            const childId = (0, types_1.idOf)(ref);
            if (childId)
                addParent(childId, parentId);
        });
    });
    /* ---------------------------------------------------------------- *
     * 3. Anchor per child (cycle safe)
     * ---------------------------------------------------------------- */
    const anchorOf = new Map();
    const junctionChildrenOf = new Map();
    const extraParentsOf = new Map();
    /** True when `child` is already an ancestor of `parentId`. */
    const createsCycle = (parentId, childId) => {
        const seen = new Set();
        const stack = [parentId];
        while (stack.length) {
            const current = stack.pop();
            if (current === childId)
                return true;
            if (seen.has(current))
                continue;
            seen.add(current);
            (parentsOf.get(current) || []).forEach((p) => stack.push(p));
        }
        return false;
    };
    memberIds.forEach((childId) => {
        const parents = parentsOf.get(childId) || [];
        if (!parents.length)
            return;
        const primary = parents[0];
        if (createsCycle(primary, childId))
            return;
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
        }
        else {
            // Single parent -> the child connects directly to that parent.
            anchorOf.set(childId, { kind: 'parent', parentId: primary });
        }
        // Any further recorded parent that is not covered by the junction
        // still gets a (truthful) direct connection.
        const extras = parents.slice(1).filter((parentId) => {
            if (createsCycle(parentId, childId))
                return false;
            const parentCouple = coupleOfMember.get(parentId);
            if (parentCouple && couple && parentCouple.key === couple.key)
                return false;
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
