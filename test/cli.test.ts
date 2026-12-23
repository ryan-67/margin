import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const cli = join(root, "dist", "cli.js");

describe("cli", () => {
  it("prints help", () => {
    const result = spawnSync(process.execPath, [cli, "--help"], { encoding: "utf8" });
    assert.equal(result.status, 0);
    assert.match(result.stdout, /copy desk for the context window/);
  });

  it("runs the offline demo and writes a visual report", () => {
    const dir = mkdtempSync(join(tmpdir(), "margin-"));
    const out = join(dir, "report.html");
    const result = spawnSync(
      process.execPath,
      [cli, "demo", "--no-serve", "--out", out],
      { encoding: "utf8", cwd: dir },
    );
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /estimated tokens/);
    assert.match(result.stdout, /heuristic, not a model tokenizer/);
    assert.match(result.stdout, /Suggested trim/);
    const html = readFileSync(out, "utf8");
    assert.match(html, /Copy desk for the context window/);
    assert.match(html, /Harbor/);
    assert.match(html, /estimated tokens/);
  });

  it("inspects a directory of files", () => {
    const result = spawnSync(
      process.execPath,
      [cli, "inspect", join(root, "samples", "clippings")],
      { encoding: "utf8" },
    );
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /estimated tokens/);
  });
});
