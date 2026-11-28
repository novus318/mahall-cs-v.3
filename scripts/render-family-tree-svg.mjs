/* eslint-disable no-console */
/**
 * Renders the current data into a standalone SVG so the layout can be
 * inspected without running the application.
 *
 * Run with:  node scripts/render-family-tree-svg.mjs <data.json> <familyId> <out.svg>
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

const [dataPath, familyId, outPath] = process.argv.slice(2);
if (!dataPath || !familyId || !outPath) {
    console.error('usage: node scripts/render-family-tree-svg.mjs <data.json> <familyId> <out.svg>');
    process.exit(1);
}

const rawData = fs.readFileSync(dataPath, 'utf8');
const jsonStart = rawData.search(/^\{\s*$/m);
const data = JSON.parse(rawData.slice(jsonStart >= 0 ? jsonStart : rawData.indexOf('{')));
data.members = [...data.members].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

const C = {
    bg: '#f7f3ea',
    card: '#fffdf8',
    border: '#ded5c4',
    green: '#2f6b52',
    greenSoft: '#e4efe8',
    gold: '#c08a34',
    purple: '#8b4fa8',
    blue: '#3a6ea5',
    grey: '#9a958a',
    text: '#2b2925',
    muted: '#7c7669',
};

const esc = (s) =>
    String(s ?? '').replace(/[<>&]/g, (c) => ({ '<': '<', '>': '>', '&': '&' }[c]));

const fam = data.families.find((f) => f._id === familyId);
if (!fam) {
    console.error('family not found');
    process.exit(1);
}

const houses = data.houses.filter((h) => h.family === fam._id);
const members = data.members.filter((m) => m.family === fam._id);
const graph = buildFamilyGraph(fam, houses, members);
const laid = layoutFamilyGraph(graph);

const byId = new Map(laid.nodes.map((n) => [n.id, n]));
const parts = [];

const minX = Math.min(...laid.nodes.map((n) => n.position.x));
const minY = Math.min(...laid.nodes.map((n) => n.position.y));
const maxX = Math.max(...laid.nodes.map((n) => n.position.x + n.width));
const maxY = Math.max(...laid.nodes.map((n) => n.position.y + n.height));
const pad = 40;
const W = maxX - minX + pad * 2;
const H = maxY - minY + pad * 2;

parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
    `<rect width="${W}" height="${H}" fill="${C.bg}"/>`,
    `<defs><filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="1" stdDeviation="1.5" flood-color="#000" flood-opacity="0.12"/></filter></defs>`
);

const X = (v) => v - minX + pad;
const Y = (v) => v - minY + pad;

/* ---------------- edges ---------------- */
const strokeFor = {
    'family-house': C.grey,
    'house-head': C.gold,
    spouse: C.purple,
    child: C.blue,
    resident: C.grey,
};

laid.edges.forEach((edge) => {
    const source = byId.get(edge.source);
    const target = byId.get(edge.target);
    if (!source || !target) return;

    const color = strokeFor[edge.kind];
    const dashed = edge.kind === 'resident' ? ' stroke-dasharray="5 5"' : '';
    const width = edge.kind === 'house-head' ? 2.4 : edge.kind === 'spouse' ? 2 : 1.8;

    if (edge.kind === 'spouse') {
        const isLeft = source.position.x < target.position.x;
        const sx = X(source.position.x + (isLeft ? source.width : 0));
        const sy = Y(source.position.y + source.height / 2);
        const tx = X(target.position.x + (isLeft ? 0 : target.width));
        const ty = Y(target.position.y + target.height / 2);
        parts.push(
            `<line x1="${sx}" y1="${sy}" x2="${tx}" y2="${ty}" stroke="${color}" stroke-width="${width}"${dashed}/>`
        );
        return;
    }

    const sx = X(source.position.x + source.width / 2);
    const sy = Y(source.position.y + source.height);
    const tx = X(target.position.x + target.width / 2);
    const ty = Y(target.position.y);
    const midY = sy + (ty - sy) / 2;
    parts.push(
        `<path d="M ${sx} ${sy} L ${sx} ${midY} L ${tx} ${midY} L ${tx} ${ty}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${dashed}/>`
    );
});

/* ---------------- nodes ---------------- */
laid.nodes.forEach((node) => {
    const x = X(node.position.x);
    const y = Y(node.position.y);
    const w = node.width;
    const h = node.height;

    if (node.kind === 'marriage') {
        parts.push(
            `<circle cx="${x + w / 2}" cy="${y + h / 2}" r="${w / 2}" fill="${C.purple}" stroke="${C.bg}" stroke-width="2"/>`
        );
        return;
    }

    if (node.kind === 'family') {
        parts.push(
            `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${C.green}" filter="url(#sh)"/>`,
            `<text x="${x + w / 2}" y="${y + 24}" text-anchor="middle" fill="#fff" font-family="Helvetica,Arial" font-size="14" font-weight="700">${esc(node.label)}</text>`,
            `<text x="${x + w / 2}" y="${y + 39}" text-anchor="middle" fill="#ffffffb0" font-family="Helvetica,Arial" font-size="10" letter-spacing="1">${esc(node.sublabel || '')}</text>`
        );
        return;
    }

    if (node.kind === 'house') {
        parts.push(
            `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${C.card}" stroke="#8bb9a3" stroke-width="1.5" filter="url(#sh)"/>`,
            `<text x="${x + w / 2}" y="${y + 21}" text-anchor="middle" fill="${C.green}" font-family="Helvetica,Arial" font-size="13" font-weight="700">${esc(node.label)}</text>`,
            `<text x="${x + w / 2}" y="${y + 35}" text-anchor="middle" fill="${C.muted}" font-family="Helvetica,Arial" font-size="9" letter-spacing="1">${esc(node.sublabel || '')}</text>`
        );
        return;
    }

    // member card
    const d = node.data;
    const age = calculateAge(d.dateOfBirth);
    const strip =
        d.gender === 'Male' ? '#7f90b8' : d.gender === 'Female' ? '#c98aa3' : '#b5b0a6';
    const badge = d.relationship || 'Member';
    const badgeColor =
        d.isHead ? C.gold : badge === 'Spouse' || badge === 'Wife' || badge === 'Husband' ? C.purple : badge === 'Resident' ? C.muted : C.blue;

    parts.push(
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${C.card}" stroke="${d.isHead ? '#e0bd7d' : C.border}" stroke-width="1.2" filter="url(#sh)"/>`,
        `<path d="M ${x} ${y + 6} a 6 6 0 0 1 6 -6 h ${w - 12} a 6 6 0 0 1 6 6 v 0 h ${-w} z" fill="${strip}"/>`,
        `<rect x="${x}" y="${y}" width="${w}" height="4" rx="2" fill="${strip}"/>`,
        `<rect x="${x + 10}" y="${y + 13}" width="${badge.length * 5.6 + 14}" height="15" rx="7.5" fill="${badgeColor}22"/>`,
        `<text x="${x + 17}" y="${y + 24}" fill="${badgeColor}" font-family="Helvetica,Arial" font-size="9" font-weight="700" letter-spacing="0.4">${esc(badge.toUpperCase())}</text>`,
        age !== null
            ? `<text x="${x + w - 10}" y="${y + 24}" text-anchor="end" fill="${C.muted}" font-family="Helvetica,Arial" font-size="10">${age} yrs</text>`
            : '',
        `<text x="${x + 10}" y="${y + 47}" fill="${C.text}" font-family="Helvetica,Arial" font-size="13" font-weight="700">${esc(node.label)}</text>`,
        `<text x="${x + 10}" y="${y + 78}" fill="${C.muted}" font-family="Helvetica,Arial" font-size="10">${esc((d.gender || '').toLowerCase())}${d.isMarried ? '  ♥' : ''}</text>`
    );
});

parts.push('</svg>');

fs.writeFileSync(outPath, parts.join('\n'));
console.log(`written ${outPath} (${Math.round(W)}x${Math.round(H)})`);
