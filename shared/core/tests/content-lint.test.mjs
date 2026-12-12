// Content lint: the real shared/ tree is clean, and each rule fires on a broken fixture.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { lintContent, parseFrontmatter } from "../content-lint/index.js";
import { withToc, anchor } from "../content-lint/toc.js";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

function fixture(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "eap-lint-"));
  for (const [rel, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), body);
  }
  return root;
}
const skill = (name, description, body = "# T\n") => `---\nname: ${name}\ndescription: ${description}\n---\n\n${body}`;
const GOOD = "Does a thing for Lifetrenz screens. Use when adding the thing.";
const errorsOf = (root) => lintContent(root).filter((i) => i.level === "error").map((i) => i.msg);
const warnsOf = (root) => lintContent(root).filter((i) => i.level === "warn").map((i) => i.msg);

test("the real skills, playbooks and knowledge have no lint errors or warnings", () => {
  const issues = lintContent(repoRoot);
  assert.deepEqual(issues.map((i) => `${path.relative(repoRoot, i.file)}: ${i.msg}`), []);
});

test("a well-formed skill passes", () => {
  const root = fixture({ "shared/skills/doing-things/SKILL.md": skill("doing-things", GOOD, "# T\n\nSee [ref](references/a.md).\n"), "shared/skills/doing-things/references/a.md": "# A\n" });
  assert.deepEqual(lintContent(root), []);
});

test("frontmatter rules: name matches folder, pattern, reserved words, description present and tag-free", () => {
  assert.ok(errorsOf(fixture({ "shared/skills/a-b/SKILL.md": skill("other", GOOD) })).some((m) => /must match directory/.test(m)));
  assert.ok(errorsOf(fixture({ "shared/skills/Bad_Name/SKILL.md": skill("Bad_Name", GOOD) })).some((m) => /lowercase/.test(m)));
  assert.ok(errorsOf(fixture({ "shared/skills/claude-helper/SKILL.md": skill("claude-helper", GOOD) })).some((m) => /reserved/.test(m)));
  assert.ok(errorsOf(fixture({ "shared/skills/x/SKILL.md": "---\nname: x\n---\n" })).some((m) => /description.*required/.test(m)));
  assert.ok(errorsOf(fixture({ "shared/skills/x/SKILL.md": skill("x", "Renders <lt-thing> footers. Use when paging.") })).some((m) => /XML/.test(m)));
  assert.ok(errorsOf(fixture({ "shared/skills/x/SKILL.md": skill("x", `${"a".repeat(1100)} Use when x.`) })).some((m) => /max 1024/.test(m)));
  assert.ok(errorsOf(fixture({ "shared/skills/x/README.md": "# no skill file\n" })).some((m) => /missing SKILL.md/.test(m)));
});

test("style warnings: when-to-use clause, third person, -skill suffix", () => {
  const w = warnsOf(fixture({ "shared/skills/x-skill/SKILL.md": skill("x-skill", "You can page lists.") }));
  assert.ok(w.some((m) => /when to use/.test(m)));
  assert.ok(w.some((m) => /third person/.test(m)));
  assert.ok(w.some((m) => /-skill/.test(m)));
});

test("progressive disclosure: body size, references/ naming, orphans, TOC, nesting", () => {
  assert.ok(errorsOf(fixture({ "shared/skills/x/SKILL.md": skill("x", GOOD, "line\n".repeat(600)) })).some((m) => /keep it under 500/.test(m)));
  assert.ok(errorsOf(fixture({ "shared/skills/x/SKILL.md": skill("x", GOOD), "shared/skills/x/reference/a.md": "# A\n" })).some((m) => /references\//.test(m)));
  const w = warnsOf(fixture({
    "shared/skills/x/SKILL.md": skill("x", GOOD, "# T\n\n[deep](references/sub/deep.md)\n"),
    "shared/skills/x/references/orphan.md": `# O\n${"text\n".repeat(120)}`,
    "shared/skills/x/references/sub/deep.md": "# D\n",
  }));
  assert.ok(w.some((m) => /not referenced/.test(m)));
  assert.ok(w.some((m) => /Contents/.test(m)));
  assert.ok(w.some((m) => /one level deep/.test(m)));
});

test("links: missing file, missing heading, and links that leave the skill folder", () => {
  const e = errorsOf(fixture({
    "shared/skills/x/SKILL.md": skill("x", GOOD, "# T\n\n[a](references/missing.md) [b](references/a.md#nope) [c](../../playbooks/p.md) [d](shared/playbooks/p.md#run) `templates/gone.tpl`\n"),
    "shared/skills/x/references/a.md": "# A\n\n## Real heading\n",
    "shared/playbooks/README.md": "p.md\n",
    "shared/playbooks/p.md": "# P\n\n## Run\n",
  }));
  assert.ok(e.some((m) => /references\/missing\.md/.test(m)));
  assert.ok(e.some((m) => /#nope \(no such heading\)/.test(m)));
  assert.ok(e.some((m) => /leaves the skill folder/.test(m)));
  assert.ok(e.some((m) => /templates\/gone\.tpl/.test(m)));
  assert.ok(!e.some((m) => /shared\/playbooks\/p\.md#run/.test(m)), "shared/ paths resolve from the repo root");
});

test("doc folders: README index lists every file, knowledge names are kebab-case", () => {
  const e = errorsOf(fixture({
    "shared/playbooks/README.md": "# Playbooks\n",
    "shared/playbooks/new-playbook.md": "# N\n",
    "shared/knowledge/README.md": "Bad_File.md\n",
    "shared/knowledge/Bad_File.md": "# B\n",
    "shared/knowledge/area/x.md": "# X\n",
  }));
  assert.ok(e.some((m) => /does not list 'new-playbook\.md'/.test(m)));
  assert.ok(e.some((m) => /kebab-case/.test(m)));
  assert.ok(e.some((m) => /does not list 'area'/.test(m)));
  assert.ok(e.some((m) => /no README\.md index/.test(m)));
});

test("scoped lint only checks the unit that owns the edited file", () => {
  const root = fixture({ "shared/skills/good/SKILL.md": skill("good", GOOD), "shared/skills/bad/SKILL.md": skill("other", GOOD) });
  assert.equal(lintContent(root, { files: [path.join(root, "shared/skills/good/SKILL.md")] }).length, 0);
  assert.equal(lintContent(root, { files: [path.join(root, "shared/skills/bad/SKILL.md")] }).length, 1);
});

test("frontmatter parser handles quotes, nested metadata and folded continuation lines", () => {
  const fm = parseFrontmatter('---\nname: x\ndescription: "a: b"\nmetadata:\n  scope: ui\n  source: "one\n    two"\nlicense: MIT\n---\nbody\n');
  assert.equal(fm.data.description, "a: b");
  assert.equal(fm.data.metadata.scope, "ui");
  assert.equal(fm.data.license, "MIT");
  assert.equal(fm.body, "body\n");
});

test("toc: GitHub anchors, inserted once, refreshed in place", () => {
  assert.equal(anchor("2. Root cause #1 — plain `window.print()`"), "2-root-cause-1--plain-windowprint");
  const doc = "# T\n\nIntro.\n\n## One\n\n## Two\n\n## Three\n";
  const once = withToc(doc);
  assert.match(once, /## Contents\n\n- \[One\]\(#one\)\n- \[Two\]\(#two\)\n- \[Three\]\(#three\)\n\n## One/);
  assert.equal(withToc(once), once);
});

test("hook: exits 2 with the problem on stderr for a broken skill, 0 for files it does not own", () => {
  const hook = path.join(repoRoot, "adapters", "claude", "hooks", "content-lint-hook.js");
  const root = fixture({ "shared/skills/bad/SKILL.md": skill("other", GOOD) });
  const run = (file) => spawnSync(process.execPath, [hook], { input: JSON.stringify({ tool_input: { file_path: file } }), encoding: "utf8", env: { ...process.env, EAP_REPO_ROOT: root } });
  const bad = run(path.join(root, "shared/skills/bad/SKILL.md"));
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /must match directory/);
  assert.equal(run(path.join(root, "README.md")).status, 0);
});
