// Content lint for the agent-facing layer: shared/skills, shared/playbooks, shared/knowledge
// (plus plugin/optional skills). Encodes the Agent Skills spec and Anthropic's skill-authoring
// guidance as checks, so a bad skill fails in CI, in `npm test` and in the Claude Code
// PostToolUse hook instead of silently never triggering. Dependency-free by design.
import fs from "node:fs";
import path from "node:path";
import { anchor } from "./toc.js";

// Upstream skills copied verbatim: only the discovery contract (frontmatter) is enforced.
export const VENDORED_SKILLS = new Set(["find-skills", "modern-web-guidance"]);

// Agent Skills spec fields + the Claude Code extensions (code.claude.com/docs/en/skills).
const FRONTMATTER_KEYS = new Set([
  "name", "description", "license", "compatibility", "metadata", "allowed-tools",
  "argument-hint", "disable-model-invocation", "user-invocable", "model", "context", "agent", "hooks", "paths",
]);
const NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const KEBAB_MD_RE = /^[a-z0-9]+(-[a-z0-9]+)*\.md$/;
const SKILL_BODY_MAX_LINES = 500;
const TOC_MIN_LINES = 100;
const DESCRIPTION_MAX = 1024;

// ---------------------------------------------------------------- frontmatter
// Minimal YAML subset used by SKILL.md: `key: value`, quoted scalars, `>`/`|` blocks,
// indented continuation lines, and one level of nested map (metadata).
export function parseFrontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) return null;
  const data = {};
  let key = null, nested = null, block = false;
  for (const line of m[1].split(/\r?\n/)) {
    const top = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (top) {
      key = top[1]; nested = null; block = false;
      const v = top[2].trim();
      if (v === "") { data[key] = {}; nested = data[key]; }
      else if (v === ">" || v === "|" || v === ">-" || v === "|-") { data[key] = ""; block = true; }
      else data[key] = unquote(v);
      continue;
    }
    if (!key || !/^\s+/.test(line)) continue;
    const child = /^\s{2,}([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (nested && child && !block) { nested[child[1]] = unquote(child[2].trim()); continue; }
    const t = line.trim();
    if (nested) { const ks = Object.keys(nested); if (ks.length) nested[ks.at(-1)] = `${nested[ks.at(-1)]} ${t}`.trim(); }
    else data[key] = `${data[key]} ${t}`.trim();
  }
  return { data, body: text.slice(m[0].length), bodyStartLine: m[0].split("\n").length };
}
const unquote = (v) => (/^(["']).*\1$/.test(v) ? v.slice(1, -1) : v);

// ---------------------------------------------------------------- helpers
const anchorCache = new Map();
function anchorsOf(file) {
  if (!anchorCache.has(file)) {
    const set = new Set();
    let fence = false;
    for (const l of fs.readFileSync(file, "utf8").split("\n")) {
      if (/^\s*```/.test(l)) fence = !fence;
      const m = !fence && /^#{1,6}\s+(.+?)\s*#*$/.exec(l);
      if (!m) continue;
      let a = anchor(m[1]), n = 1;
      while (set.has(a)) a = `${anchor(m[1])}-${n++}`; // GitHub suffixes repeated headings
      set.add(a);
    }
    for (const [, id] of fs.readFileSync(file, "utf8").matchAll(/<a\s+(?:name|id)="([^"]+)"/g)) set.add(id);
    anchorCache.set(file, set);
  }
  return anchorCache.get(file);
}
const lineCount = (t) => t.split("\n").length;
const hasContents = (t) => /^#{2,3}\s+(Contents|Table of contents)\s*$/im.test(t);
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? walk(p) : [p];
});

// Relative links that must resolve: markdown links, plus backticked repo paths
// (`shared/...`) and skill-local paths (`references/x.md`, `templates/...`, `scripts/...`).
// `shared/...` paths resolve from the repo root (the plugin build rewrites them to the bundle);
// skill-local paths resolve from the skill folder, even when written inside references/.
function brokenLinks(file, text, repoRoot, skillDir = null) {
  const dir = path.dirname(file);
  const out = [];
  const noCode = text.replace(/```[\s\S]*?```/g, "");
  for (const [, target] of noCode.replace(/`[^`\n]*`/g, "").matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(https?:|mailto:|#|\$\{|<)/.test(target)) continue;
    const p = decodeURI(target.split("#")[0]);
    // The plugin build moves skills away from shared/, so only shared/... paths survive it.
    if (skillDir && p && !path.resolve(dir, p).startsWith(skillDir + path.sep) && !p.startsWith("shared/")) {
      out.push(`${target} (leaves the skill folder; write it as shared/...)`);
      continue;
    }
    const abs = p ? path.resolve(p.startsWith("shared/") ? repoRoot : dir, p) : file;
    if (!fs.existsSync(abs)) { out.push(target); continue; }
    const frag = target.split("#")[1];
    if (frag && abs.endsWith(".md") && !anchorsOf(abs).has(decodeURIComponent(frag))) out.push(`${target} (no such heading)`);
  }
  for (const [, ref] of noCode.matchAll(/`((?:shared\/|references\/|templates\/|scripts\/|assets\/)[\w./-]+)`/g)) {
    if (/[*<>{}]|\.\.\.|XXX|Xxx/.test(ref)) continue; // globs / placeholders
    const base = ref.startsWith("shared/") ? repoRoot : (skillDir ?? dir);
    const clean = ref.replace(/[.,;:]+$/, "");
    if (!fs.existsSync(path.resolve(base, clean))) out.push(clean);
  }
  return [...new Set(out)];
}

// ---------------------------------------------------------------- checks
export function lintSkill(skillDir, repoRoot) {
  const issues = [];
  const name = path.basename(skillDir);
  const file = path.join(skillDir, "SKILL.md");
  const err = (msg) => issues.push({ level: "error", file, msg });
  const warn = (msg) => issues.push({ level: "warn", file, msg });
  if (!fs.existsSync(file)) { err("missing SKILL.md"); return issues; }
  const text = fs.readFileSync(file, "utf8");
  const fm = parseFrontmatter(text);
  if (!fm) { err("missing or unterminated YAML frontmatter"); return issues; }
  const { data, body } = fm;

  if (!data.name) err("frontmatter `name` is required");
  else {
    if (data.name !== name) err(`name '${data.name}' must match directory '${name}'`);
    if (!NAME_RE.test(data.name) || data.name.length > 64) err("name must be lowercase letters, digits and single hyphens, max 64 chars");
    if (/anthropic|claude/.test(data.name)) err("name must not contain reserved words 'anthropic' or 'claude'");
    if (/-skill$/.test(data.name)) warn("drop the redundant '-skill' suffix from the name");
  }
  const d = typeof data.description === "string" ? data.description : "";
  if (!d) err("frontmatter `description` is required (it is the only text Claude sees before loading the skill)");
  else {
    if (d.length > DESCRIPTION_MAX) err(`description is ${d.length} chars; max ${DESCRIPTION_MAX}`);
    if (/<\/?[A-Za-z][\w-]*>/.test(d)) err("description must not contain XML/HTML tags");
    if (!VENDORED_SKILLS.has(name)) {
      if (!/\bUse (when|for|before|after|it)\b/i.test(d)) warn("description should say when to use the skill ('Use when …')");
      if (/^(I|You|We)\b/.test(d)) warn("write the description in the third person");
    }
  }
  for (const k of Object.keys(data)) if (!FRONTMATTER_KEYS.has(k)) warn(`unknown frontmatter key '${k}'`);
  if (data.metadata && typeof data.metadata === "object") {
    for (const [k, v] of Object.entries(data.metadata)) if (String(v).length > 200) warn(`metadata.${k} is long; put provenance in the body or README, not frontmatter`);
  }
  if (VENDORED_SKILLS.has(name)) return issues;

  const bodyLines = lineCount(body);
  if (bodyLines > SKILL_BODY_MAX_LINES) err(`SKILL.md body is ${bodyLines} lines; keep it under ${SKILL_BODY_MAX_LINES} and move detail to references/`);
  for (const b of brokenLinks(file, text, repoRoot, skillDir)) err(`broken reference: ${b}`);
  if (fs.existsSync(path.join(skillDir, "reference"))) err("rename reference/ to references/ (one convention across skills)");

  for (const f of walk(skillDir).filter((f) => f !== file && f.endsWith(".md"))) {
    const t = fs.readFileSync(f, "utf8");
    const rel = path.relative(skillDir, f).split(path.sep).join("/");
    if (!text.includes(rel)) issues.push({ level: "warn", file: f, msg: "not referenced from SKILL.md, so Claude can't find it" });
    if (rel.split("/").length > 2) issues.push({ level: "warn", file: f, msg: "nested more than one level below SKILL.md; keep references one level deep" });
    if (lineCount(t) > TOC_MIN_LINES && !hasContents(t)) issues.push({ level: "warn", file: f, msg: `over ${TOC_MIN_LINES} lines without a '## Contents' section` });
    for (const b of brokenLinks(f, t, repoRoot, skillDir)) issues.push({ level: "error", file: f, msg: `broken reference: ${b}` });
  }
  return issues;
}

// A folder of Markdown documents with a README.md index (playbooks, knowledge).
export function lintDocFolder(dir, repoRoot, { kebab = false } = {}) {
  const issues = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => !e.name.startsWith("."));
  const docs = entries.filter((e) => e.isFile() && e.name.endsWith(".md") && e.name !== "README.md").map((e) => e.name);
  const subdirs = entries.filter((e) => e.isDirectory()).map((e) => e.name);
  const readme = path.join(dir, "README.md");
  if (docs.length || subdirs.length) {
    if (!fs.existsSync(readme)) issues.push({ level: "error", file: dir, msg: "folder has no README.md index" });
    else {
      const idx = fs.readFileSync(readme, "utf8");
      for (const n of [...docs, ...subdirs]) if (!idx.includes(n)) issues.push({ level: "error", file: readme, msg: `index does not list '${n}'` });
      for (const b of brokenLinks(readme, idx, repoRoot)) issues.push({ level: "error", file: readme, msg: `broken reference: ${b}` });
    }
  }
  for (const n of docs) {
    const f = path.join(dir, n);
    const t = fs.readFileSync(f, "utf8");
    if (kebab && !KEBAB_MD_RE.test(n)) issues.push({ level: "error", file: f, msg: "file name must be kebab-case (e.g. core-upload-framework.md)" });
    if (lineCount(t) > TOC_MIN_LINES && !hasContents(t)) issues.push({ level: "warn", file: f, msg: `over ${TOC_MIN_LINES} lines without a '## Contents' section` });
    for (const b of brokenLinks(f, t, repoRoot)) issues.push({ level: "error", file: f, msg: `broken reference: ${b}` });
  }
  for (const s of subdirs) issues.push(...lintDocFolder(path.join(dir, s), repoRoot, { kebab }));
  return issues;
}

// Every skills root the plugin build ships.
export function skillRoots(repoRoot) {
  const sh = path.join(repoRoot, "shared");
  const roots = [path.join(sh, "skills")].filter((p) => fs.existsSync(p));
  for (const parent of ["plugins", "optional"]) {
    const p = path.join(sh, parent);
    if (!fs.existsSync(p)) continue;
    for (const e of fs.readdirSync(p, { withFileTypes: true })) {
      const s = path.join(p, e.name, "skills");
      if (e.isDirectory() && fs.existsSync(s)) roots.push(s);
    }
  }
  return roots;
}

// Lint everything, or only the unit(s) owning the given files (used by the edit hook).
export function lintContent(repoRoot, { files = null } = {}) {
  const sh = path.join(repoRoot, "shared");
  const want = files?.map((f) => path.resolve(f));
  const touches = (p) => !want || want.some((f) => f === p || f.startsWith(p + path.sep));
  const issues = [];
  for (const root of skillRoots(repoRoot)) {
    for (const e of fs.readdirSync(root, { withFileTypes: true })) {
      if (e.isDirectory() && touches(path.join(root, e.name))) issues.push(...lintSkill(path.join(root, e.name), repoRoot));
    }
  }
  const pb = path.join(sh, "playbooks");
  if (fs.existsSync(pb) && touches(pb)) issues.push(...lintDocFolder(pb, repoRoot));
  const kn = path.join(sh, "knowledge");
  if (fs.existsSync(kn) && touches(kn)) issues.push(...lintDocFolder(kn, repoRoot, { kebab: true }));
  return issues;
}

export function formatIssues(issues, repoRoot) {
  return issues.map((i) => `${i.level === "error" ? "ERROR" : "warn "} ${path.relative(repoRoot, i.file)}: ${i.msg}`).join("\n");
}
