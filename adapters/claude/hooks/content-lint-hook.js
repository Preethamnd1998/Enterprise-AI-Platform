#!/usr/bin/env node
// Claude Code PostToolUse hook (Write|Edit|MultiEdit): after Claude edits a skill, playbook or
// knowledge file in this repo, lint the unit that owns it. Exit 2 sends the problems back to
// Claude so it fixes them in the same turn; anything else exits 0 silently.
// Wired in .claude/settings.json. EAP_REPO_ROOT overrides the repo root (tests).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = process.env.EAP_REPO_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const OWNED = /^shared\/(skills|playbooks|knowledge)\/|^shared\/(plugins|optional)\/[^/]+\/skills\//;

let input = {};
try { input = JSON.parse(fs.readFileSync(0, "utf8") || "{}"); } catch { process.exit(0); }
const file = input.tool_input?.file_path;
if (!file) process.exit(0);
const rel = path.relative(repoRoot, path.resolve(file)).split(path.sep).join("/");
if (rel.startsWith("..") || !OWNED.test(rel)) process.exit(0);

const lintModule = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../../shared/core/content-lint/index.js");
const { lintContent, formatIssues } = await import(pathToFileURL(lintModule).href);
const issues = lintContent(repoRoot, { files: [path.resolve(file)] });
if (!issues.length) process.exit(0);
const errors = issues.filter((i) => i.level === "error");
const report = `content-lint (${rel}):\n${formatIssues(issues, repoRoot)}\nRules: shared/playbooks/content-authoring-playbook.md`;
if (errors.length) { process.stderr.write(report + "\n"); process.exit(2); }
// Warnings only: tell Claude without blocking.
process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: report } }));
process.exit(0);
