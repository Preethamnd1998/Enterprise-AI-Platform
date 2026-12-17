#!/usr/bin/env node
// Static checks for Lifetrenz menu icons. Usage: node validate-icons.mjs <dir-or-svg> [...]
// Does not replace the visual comparison against the FDM icons.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';

const PALETTE = new Set(['#3865d0', '#009345', '#ffba00', '#00ac47', '#ffffff', '#75c9e8', '#c8ddf1', '#f4c59b']);
const PRIMARY = ['#3865d0', '#009345', '#ffba00', '#00ac47'];

const files = process.argv.slice(2).flatMap((p) =>
  statSync(p).isDirectory() ? readdirSync(p).filter((f) => f.endsWith('.svg')).map((f) => join(p, f)) : [p]);
if (!files.length) { console.error('usage: validate-icons.mjs <dir-or-svg> [...]'); process.exit(2); }

let failed = 0;
for (const file of files) {
  const svg = readFileSync(file, 'utf8');
  const errs = [], warns = [];
  const name = basename(file);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*\.svg$/.test(name)) warns.push('filename must be exactly the menu/application identifierCode or the icon will not render: confirm it');
  if (!/<svg[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(svg)) errs.push('missing xmlns');
  if (!/viewBox="0 0 40 40"/.test(svg)) errs.push('viewBox is not "0 0 40 40"');
  if (!/<svg[^>]*\swidth="40"/.test(svg) || !/<svg[^>]*\sheight="40"/.test(svg)) warns.push('width/height are not 40');
  if (/<image\b|data:image|base64/i.test(svg)) errs.push('embedded raster');
  if (/(href|src)\s*=\s*"(?!#)[^"]+"|url\(\s*['"]?https?:|@import|<font|font-family/i.test(svg)) errs.push('external reference or font');
  if (/<script|<foreignObject|<text\b/i.test(svg)) errs.push('script, foreignObject or text element');
  if (/<rect[^>]*width="40"[^>]*height="40"[^>]*fill="(?!none)/i.test(svg) || /<rect[^>]*width="100%"/i.test(svg)) errs.push('looks like a full-canvas background rect');
  const colours = [...svg.matchAll(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g)].map((m) => m[0].toLowerCase());
  const bad = [...new Set(colours.filter((c) => !PALETTE.has(c)))];
  if (bad.length) errs.push(`colours outside the approved palette: ${bad.join(', ')}`);
  const used = PRIMARY.filter((c) => colours.includes(c));
  if (!colours.includes('#3865d0')) errs.push('no primary blue #3865D0');
  if (used.length < 2) errs.push('uses fewer than two primary colours');
  if (!used.includes('#ffba00')) warns.push('no yellow accent');
  if (/<(linearGradient|radialGradient)/.test(svg)) warns.push('gradients present: keep them subtle');
  if (svg.length > 8000) warns.push(`large file (${svg.length} bytes): keep it lightweight`);
  const nums = [...svg.matchAll(/\b(?:x|y|cx|cy)="(-?[\d.]+)"/g)].map((m) => +m[1]);
  if (nums.some((n) => n < 0 || n > 40)) errs.push('shape coordinates outside the 0-40 canvas (clipping)');

  console.log(`${errs.length ? 'FAIL' : 'ok  '} ${name}${used.length ? `  [${used.join(' ')}]` : ''}`);
  errs.forEach((e) => console.log(`     error: ${e}`));
  warns.forEach((w) => console.log(`     warn:  ${w}`));
  if (errs.length) failed++;
}
console.log(`\n${files.length - failed}/${files.length} passed static checks. Now compare visually against the FDM icons.`);
process.exit(failed ? 1 : 0);
