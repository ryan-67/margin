import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { countTokens, estimateTokens } from "../src/tokens.js";

describe("token estimates", () => {
  it("returns zero for empty text", () => {
    assert.equal(estimateTokens(""), 0);
  });

  it("is deterministic", () => {
    const text = "Keep the CLI flags. Do not rewrite the parser.";
    assert.equal(estimateTokens(text), estimateTokens(text));
  });

  it("labels counts as estimates", () => {
    const count = countTokens("Harbor tide table");
    assert.equal(count.kind, "estimate");
    assert.equal(count.method, "heuristic-v1");
    assert.ok(count.value > 0);
  });

  it("grows with longer text", () => {
    const short = estimateTokens("tide");
    const long = estimateTokens("tide ".repeat(40));
    assert.ok(long > short);
  });
});
