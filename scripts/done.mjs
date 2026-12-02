// Markerer en opgave i PRD.json som færdig: node scripts/done.mjs <id>
import { readFileSync, writeFileSync } from 'node:fs';
const id = Number(process.argv[2]);
const prd = JSON.parse(readFileSync('PRD.json', 'utf8'));
const task = prd.find((t) => t.id === id);
if (!task) throw new Error(`Ukendt opgave ${id}`);
task.done = true;
writeFileSync('PRD.json', JSON.stringify(prd, null, 2) + '\n');
console.log(`Opgave ${id} færdig: ${task.task}`);
