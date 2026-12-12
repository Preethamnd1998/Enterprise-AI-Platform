#!/usr/bin/env node
// Insert or refresh a `## Contents` list in Markdown files, so Claude can see the scope of a long
// reference file from a partial read (Anthropic skill guidance: files over 100 lines get a TOC).
// Usage: node shared/core/content-lint/toc.js <file.md> [...]
import fs from "node:fs";
import { fileURLToPath } from "node:url";

// GitHub/GitLab heading anchor: lowercase, drop punctuation except - and _, each space -> "-".
export const anchor = (h) => h.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");

export function withToc(text) {
  const lines = text.split("\n");
  const heads = [];
  let fence = false;
  lines.forEach((l, i) => {
    if (/^\s*```/.test(l)) fence = !fence;
    const m = !fence && /^(#{2,3})\s+(.+?)\s*#*$/.exec(l);
    if (m && !/^(contents|table of contents)$/i.test(m[2])) heads.push({ i, level: m[1].length, text: m[2] });
  });
  const level2 = heads.filter((h) => h.level === 2);
  const shown = level2.length >= 3 ? level2 : heads;
  if (shown.length < 2) return text;
  const list = shown.map((h) => `${h.level === 3 ? "  " : ""}- [${h.text.replace(/[[\]]/g, "")}](#${anchor(h.text)})`);
  const block = ["## Contents", "", ...list, ""];

  const existing = lines.findIndex((l) => /^##\s+(Contents|Table of contents)\s*$/i.test(l));
  if (existing >= 0) {
    let end = existing + 1;
    while (end < lines.length && !/^#{1,2}\s/.test(lines[end])) end++;
    lines.splice(existing, end - existing, ...block);
  } else {
    const at = heads.length ? heads[0].i : lines.length;
    lines.splice(at, 0, ...block);
  }
  return lines.join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const f of process.argv.slice(2)) {
    const before = fs.readFileSync(f, "utf8");
    const after = withToc(before);
    if (after !== before) { fs.writeFileSync(f, after); console.log("toc:", f); }
  }
}
