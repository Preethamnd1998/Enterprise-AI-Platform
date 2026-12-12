#!/usr/bin/env node
// Usage: node shared/core/content-lint/cli.js [--strict] [--quiet] [file ...]
//   no files  -> lint every skill, playbook and knowledge file
//   files     -> lint only the skill / playbooks / knowledge unit that owns each file
//   --strict  -> warnings fail too (CI uses this once the backlog is clear)
//   --quiet   -> print errors only
// Exit 0 = clean, 1 = errors (or warnings with --strict).
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lintContent, formatIssues } from "./index.js";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const args = process.argv.slice(2);
const strict = args.includes("--strict");
const quiet = args.includes("--quiet");
const files = args.filter((a) => !a.startsWith("--"));

let issues = lintContent(repoRoot, { files: files.length ? files : null });
if (quiet) issues = issues.filter((i) => i.level === "error");
const errors = issues.filter((i) => i.level === "error").length;
const warns = issues.length - errors;
if (issues.length) console.log(formatIssues(issues, repoRoot));
console.log(`content-lint: ${errors} error(s), ${warns} warning(s)`);
process.exit(errors || (strict && warns) ? 1 : 0);
