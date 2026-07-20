import { describe, it, expect } from "vitest";
import { loadBank, getAllBank, getBankById } from "../src/bank/loader.js";

describe("loadBank", () => {
  it("returns 45 questions", () => {
    expect(loadBank()).toHaveLength(45);
  });

  it("returns the same reference on repeat calls (cache hit)", () => {
    const first = loadBank();
    const second = loadBank();
    expect(second).toBe(first);
  });
});

describe("getAllBank", () => {
  it("returns 45 and equals the cached reference", () => {
    const cached = loadBank();
    const all = getAllBank();
    expect(all).toHaveLength(45);
    expect(all).toBe(cached);
  });
});

describe("getBankById", () => {
  it("returns the question with matching id", () => {
    const q = getBankById(1);
    expect(q).toBeDefined();
    expect(q?.id).toBe(1);
  });

  it("returns undefined for unknown id", () => {
    expect(getBankById(99999)).toBeUndefined();
  });
});
