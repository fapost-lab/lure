import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const CHECK = fileURLToPath(new URL("../plugins/lure/scripts/check.mts", import.meta.url));

// The scheduled job runs check.mts as a program. At the end of `run --all` it loads notify.mts,
// which imports check.mts back; that must not wait on check.mts's own entry point, or the run
// never finishes and last-run.json is never written.
test("check.mts run --all as a process finishes and writes last-run.json", () => {
  const home = mkdtempSync(join(tmpdir(), "lure-proc-"));
  try {
    // A workspace without Search Console is skipped: no network, and nothing to notify about.
    const ws = join(home, "ws");
    mkdirSync(ws, { recursive: true });
    writeFileSync(join(ws, "lure.yaml"), "lure: 1\nproduct: example\n");
    writeFileSync(join(home, "workspaces.yaml"), `workspaces:\n  - product: example\n    path: ${ws}\n`);
    const r = spawnSync(process.execPath, [CHECK, "run", "--all"], {
      env: { ...process.env, LURE_HOME: home, HOME: home, USERPROFILE: home },
      encoding: "utf8",
      timeout: 30_000,
    });
    assert.equal(r.error, undefined, `process did not finish: ${r.error}`);
    assert.doesNotMatch(r.stderr, /unsettled top-level await/);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(existsSync(join(home, "logs", "last-run.json")), "last-run.json was not written");
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
