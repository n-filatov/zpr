#!/usr/bin/env bun
// zpr — create zellij sessions for GitHub PRs
//
// Usage:
//   zpr 4382 4383
//   zpr --plan plan.txt [--prefix name] [--worktree-base ~/path]

import { $ } from "bun";
import { existsSync, mkdirSync } from "fs";
import { join, dirname } from "path";

// ---------------------------------------------------------------------------
// Args
// ---------------------------------------------------------------------------
const args = process.argv.slice(2);
const prNumbers: string[] = [];
let planFile = "";
let planPrefix = "";
let worktreeBase = "";

for (let i = 0; i < args.length; i++) {
  switch (args[i]) {
    case "--plan": planFile = args[++i]; break;
    case "--prefix": planPrefix = args[++i]; break;
    case "--worktree-base": worktreeBase = args[++i]; break;
    default:
      if (/^\d+$/.test(args[i])) { prNumbers.push(args[i]); break; }
      console.error(`Unknown argument: ${args[i]}`);
      process.exit(1);
  }
}

if (planFile) {
  if (!existsSync(planFile)) { console.error(`Plan file not found: ${planFile}`); process.exit(1); }
  if (!planPrefix) planPrefix = planFile.split("/").pop()!.replace(/\.[^.]*$/, "").slice(0, 8);
  for (const line of (await Bun.file(planFile).text()).split("\n")) {
    const pr = line.replace(/#.*/, "").replace(/\s/g, "");
    if (pr) prNumbers.push(pr);
  }
}

if (prNumbers.length === 0) {
  console.error("Usage: zpr [--plan file.txt] [--prefix name] [--worktree-base path] PR_NUMBER ...");
  process.exit(1);
}

if (!planPrefix) planPrefix = "pr";

// ---------------------------------------------------------------------------
// Detect git root + GitHub repo
// ---------------------------------------------------------------------------
const gitRoot = (await $`git rev-parse --show-toplevel 2>/dev/null`.text()).trim();
if (!gitRoot) { console.error("Not in a git repository"); process.exit(1); }

const remoteUrl = (await $`git -C ${gitRoot} remote get-url origin 2>/dev/null`.text()).trim();
const repoMatch = remoteUrl.match(/github\.com[:/](.+?)(?:\.git)?$/);
if (!repoMatch) { console.error("Could not determine GitHub repo from remote URL"); process.exit(1); }
const repo = repoMatch[1];

if (!worktreeBase) {
  worktreeBase = join(dirname(gitRoot), `${gitRoot.split("/").pop()}-worktrees`);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function makeSessionName(prefix: string, pr: string, title: string): string {
  const slug = title
    .replace(/^\[codex\] /, "")
    .replace(/^[a-z]+\([^)]*\): /, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 12);
  return `${prefix}-${pr}-${slug}`.slice(0, 28);
}

async function zellijSessions(): Promise<string> {
  const proc = Bun.spawn(["zellij", "list-sessions"], { stdout: "pipe", stderr: "pipe" });
  await proc.exited;
  return await new Response(proc.stdout).text();
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
mkdirSync(worktreeBase, { recursive: true });

const shell = process.env.SHELL ?? "/opt/homebrew/bin/fish";

console.log("Fetching PR info from GitHub...");

for (const pr of prNumbers) {
  const { title, headRefName: branch } = await $`gh pr view ${pr} --repo ${repo} --json title,headRefName`.json();
  const session = makeSessionName(planPrefix, pr, title);
  const wtPath = join(worktreeBase, branch);

  console.log(`\nPR #${pr}  =>  session: ${session}`);
  console.log(`  branch:   ${branch}`);
  console.log(`  worktree: ${wtPath}`);

  // Worktree
  if (existsSync(wtPath)) {
    console.log("  worktree: already exists");
  } else {
    mkdirSync(dirname(wtPath), { recursive: true });
    await $`git -C ${gitRoot} fetch origin ${branch} --quiet`;
    await $`git -C ${gitRoot} worktree add ${wtPath} origin/${branch} --quiet`;
    console.log("  worktree: created");
  }

  // Zellij session
  if ((await zellijSessions()).includes(session)) {
    console.log("  session:  already exists");
  } else {
    const proc = Bun.spawn(["zellij", "attach", "-b", session], {
      cwd: wtPath,
      env: { ...process.env, SHELL: shell },
      stdout: "ignore",
      stderr: "ignore",
    });
    await proc.exited;
    console.log("  session:  created");
  }
}

console.log("\nDone. Attach with: zellij attach <session-name>\n");
const sessions = await zellijSessions();
sessions.split("\n").filter(l => l.includes(planPrefix)).forEach(l => console.log(l));
