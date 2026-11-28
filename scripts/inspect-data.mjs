const BASE = 'https://bk.vellapmahal.in/api';
const TOKEN = process.env.TOKEN;
const H = { Authorization: `Bearer ${TOKEN}` };

const j = async (url) => (await fetch(`${BASE}${url}`, { headers: H })).json();

const membersRes = await j('/members/all');
const members = Array.isArray(membersRes) ? membersRes : (membersRes.data || []);
console.log('TOTAL MEMBERS:', members.length);

const byId = new Map(members.map(m => [m._id, m]));
const nameOf = (id) => {
    const m = byId.get(id);
    return m ? m.name : `<missing:${id}>`;
};

console.log('\n=== MEMBERS SUMMARY ===');
members.forEach(m => {
    const parents = (m.parents || []).map(p => (typeof p === 'string' ? p : p._id));
    const spouse = m.spouse ? (typeof m.spouse === 'string' ? m.spouse : m.spouse._id) : null;
    console.log([
        m.customId,
        m.name,
        m.gender,
        `rel=${m.relationshipToHead}`,
        `status=${m.status}`,
        `house=${m.house?.customId || m.house?._id || 'none'}`,
        `parents=[${parents.map(nameOf).join(', ')}]`,
        `spouse=${spouse ? nameOf(spouse) : 'none'}`,
        `children=[${(m.children || []).map(c => nameOf(typeof c === 'string' ? c : c._id)).join(', ')}]`,
    ].join(' | '));
});

console.log('\n=== HOUSES ===');
const housesRes = await j('/houses/all');
const houses = Array.isArray(housesRes) ? housesRes : (housesRes.data || []);
houses.forEach(h => {
    const head = h.head ? (typeof h.head === 'string' ? h.head : h.head._id) : null;
    const houseMembers = members.filter(m => {
        const hid = m.house?._id || m.house;
        return hid === h._id;
    });
    console.log(`${h.customId} ${h.name} head=${head ? nameOf(head) : 'none'} family=${h.family?.name || 'none'} members=[${houseMembers.map(m => m.name + '(' + m.customId + ')').join(', ')}]`);
});

console.log('\n=== RELATIONSHIP EDGE CONSISTENCY ===');
let issues = 0;
members.forEach(m => {
    const parents = (m.parents || []).map(p => (typeof p === 'string' ? p : p._id));
    parents.forEach(pid => {
        if (!byId.has(pid)) { console.log(`  ! ${m.name}: parent ${pid} NOT in members/all`); issues++; }
    });
    if (m.spouse) {
        const sid = typeof m.spouse === 'string' ? m.spouse : m.spouse._id;
        if (!byId.has(sid)) { console.log(`  ! ${m.name}: spouse ${sid} NOT in members/all`); issues++; }
        else {
            const sp = byId.get(sid);
            const spBack = sp.spouse ? (typeof sp.spouse === 'string' ? sp.spouse : sp.spouse._id) : null;
            if (spBack !== m._id) { console.log(`  ! ${m.name} -> spouse ${sp.name}, but ${sp.name}.spouse = ${spBack ? nameOf(spBack) : 'null'} (not reciprocal)`); issues++; }
        }
    }
    (m.children || []).forEach(c => {
        const cid = typeof c === 'string' ? c : c._id;
        const child = byId.get(cid);
        if (!child) { console.log(`  ! ${m.name}: child ${cid} missing`); issues++; return; }
        const cp = (child.parents || []).map(p => (typeof p === 'string' ? p : p._id));
        if (!cp.includes(m._id)) { console.log(`  ! ${m.name}.children includes ${child.name} but ${child.name}.parents does NOT include ${m.name}`); issues++; }
    });
});
console.log('issues:', issues);
