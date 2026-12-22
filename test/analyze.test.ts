import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { analyze, findLede } from "../src/analyze.js";
import { loadOne } from "../src/parse.js";
import { applyTrim } from "../src/trim.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

describe("analyze the Harbor sample", () => {
  const dump = loadOne(join(root, "samples", "harbor-session.json"));
  const analysis = analyze(dump);

  it("keeps task instructions in the lede", () => {
    const lede = findLede(dump.sections);
    const system = dump.sections.find((section) => section.role === "system");
    assert.ok(system);
    assert.ok(lede.includes(system.id));
    const decision = analysis.decisions.find((item) => item.sectionId === system.id);
    assert.equal(decision?.action, "keep");
  });

  it("finds repeated directory listings and file reads", () => {
    assert.ok(analysis.repeats.length >= 1);
    const listing = analysis.repeats.find((group) => group.copies >= 3);
    assert.ok(listing, "expected the directory listing to appear three times");
  });

  it("marks the earlier test log as stale", () => {
    assert.ok(analysis.stale.length >= 1);
    const staleTests = analysis.stale.filter((item) => {
      const section = dump.sections.find((entry) => entry.id === item.sectionId);
      return section?.toolName === "run_tests";
    });
    assert.ok(staleTests.length >= 1, "expected the earlier run_tests log to be stale");
  });

  it("suggests a trim that drops tokens and keeps the lede", () => {
    assert.ok(analysis.keptTokens < analysis.total.value);
    const trim = applyTrim(analysis);
    const keptText = trim.sections.map((section) => section.text).join("\n");
    assert.match(keptText, /Do not rewrite the harmonic parser/);
    assert.match(keptText, /Keep the public CLI flags unchanged/);
    assert.ok(trim.keptTokens < trim.originalTokens);
  });

  it("never labels the count as a model limit", () => {
    assert.equal(analysis.total.kind, "estimate");
    const blob = JSON.stringify(analysis);
    assert.equal(blob.includes("128000"), false);
    assert.equal(blob.includes("200000"), false);
  });
});
