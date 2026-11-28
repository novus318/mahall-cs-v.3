/* eslint-disable no-console */
/**
 * Renders the current production data with the new graph + layout so that the
 * result can be inspected without running the app.
 *
 * Run with:  node scripts/preview-family-tree.mjs <data.json> [familyId]
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const buildPath = path.resolve(here, '../.family-tree-build/lib/family-tree/index.js');

const {
    buildFamilyGraph,
    buildHouseGraph,
    layoutFamilyGraph,
    layoutHouseGraph,
    calculateAge,
} = require(buildPath);

const dataPath = process.argv[2];
const familyFilter = process.argv[3];
if (!dataPath) {
    console.error('usage: node scripts/preview-family-tree.mjs <data.json> [familyId]');
    process.exit(1);
}

const rawData = fs.readFileSync(dataPath, 'utf8');
const jsonStart = rawData.search(/^\{\s*$/m);
const data = JSON.parse(rawData.slice(jsonStart >= 0 ? jsonStart : rawData.indexOf('{')));

// The API returns the members / houses sorted by `createdAt` desc - mimic it
// so that the preview matches what the application receives.
const byCreatedAtDesc = (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
data.members = [...data.members].sort(byCreatedAtDesc);
data.houses = [...data.houses].sort(byCreatedAtDesc);

const ascii = (laid) => {
    const nodes = laid.nodes
        .filter((n) => n.kind === 'member' || n.kind === 'house' || n.kind === 'family')
        .map((n) => ({
            x: n.position.x,
            y: n.position.y,
            w: n.width,
            label:
                n.kind === 'member'
                    ? `${n.label} (${n.data.relationship}${
                          n.data.isHead ? ' *' : ''
                      }${n.data.isCrossHouse ? ` @${n.data.houseLabel}` : ''}) ${
                          calculateAge(n.data.dateOfBirth) ?? '?'
                      }y`
                    : `${n.kind.toUpperCase()}: ${n.label}`,
        }))
        .sort((a, b) => a.y - b.y || a.x - b.x);

    const rows = new Map();
    nodes.forEach((n) => {
        const key = Math.round(n.y);
        const list = rows.get(key) || [];
        list.push(n);
        rows.set(key, list);
    });

    const lines = [];
    [...rows.entries()]
        .sort((a, b) => a[0] - b[0])
        .forEach(([y, list]) => {
            list.sort((a, b) => a.x - b.x);
            lines.push(
                `y=${String(y).padStart(4)} | ` +
                    list.map((n) => `[${Math.round(n.x)}] ${n.label}`).join('   ')
            );
        });
    return lines.join('\n');
};

const describeEdges = (laid) =>
    laid.edges
        .map((e) => {
            const source = laid.nodes.find((n) => n.id === e.source);
            const target = laid.nodes.find((n) => n.id === e.target);
            const name = (n) =>
                n.kind === 'member'
                    ? n.label
                    : n.kind === 'marriage'
                      ? `<${n.data.spouseIds.map((id) => {
                            const m = laid.nodes.find((x) => x.id === `member:${id}`);
                            return m?.label ?? id;
                        }).join(' + ')}>`
                      : n.label;
            return `  ${e.kind.padEnd(12)} ${name(source)} -> ${name(target)}`;
        })
        .join('\n');

data.families
    .filter((f) => !familyFilter || f._id === familyFilter)
    .forEach((fam) => {
        const houses = data.houses.filter((h) => h.family === fam._id);
        const members = data.members.filter((m) => m.family === fam._id);
        const graph = buildFamilyGraph(fam, houses, members);
        const laid = layoutFamilyGraph(graph);

        console.log(`\n\n================ FAMILY: ${fam.name} (${fam.customId}) ================`);
        console.log(ascii(laid));
        console.log('--- edges ---');
        console.log(describeEdges(laid));

        houses.forEach((h) => {
            const houseMembers = data.members.filter((m) => m.house === h._id);
            const hGraph = buildHouseGraph(h, houseMembers);
            const hLaid = layoutHouseGraph(hGraph);
            console.log(`\n------------ HOUSE: ${h.name} (${h.customId}) ------------`);
            console.log(ascii(hLaid));
            console.log('--- edges ---');
            console.log(describeEdges(hLaid));
        });
    });
