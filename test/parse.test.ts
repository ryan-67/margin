import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadDump, loadOne } from "../src/parse.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

describe("parse", () => {
  it("reads the Harbor sample transcript", () => {
    const dump = loadOne(join(root, "samples", "harbor-session.json"));
    assert.equal(dump.format, "chat-messages");
    assert.ok(dump.sections.some((section) => section.role === "system"));
    assert.ok(dump.sections.some((section) => section.role === "tool"));
    assert.ok(dump.sections.length > 8);
  });

  it("links tool results to the call target", () => {
    const dump = loadOne(join(root, "samples", "harbor-session.json"));
    const tides = dump.sections.filter(
      (section) => section.role === "tool" && section.toolTarget === "src/tides.js",
    );
    assert.equal(tides.length, 2);
  });

  it("reads a directory of clippings", () => {
    const dump = loadOne(join(root, "samples", "clippings"));
    assert.equal(dump.format, "directory");
    assert.ok(dump.sections.some((section) => section.label.includes("zones.js")));
  });

  it("reads several files as one dump", () => {
    const dump = loadDump([
      join(root, "samples", "clippings", "src", "zones.js"),
      join(root, "samples", "clippings", "notes", "task.txt"),
    ]);
    assert.equal(dump.sections.length, 2);
  });
});
