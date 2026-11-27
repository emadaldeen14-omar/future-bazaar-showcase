import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { filterVisibleProducts, normalizeArabicSearch } from "./utils";

describe("normalizeArabicSearch", () => {
  it("matches alif variations", () => {
    assert.equal(normalizeArabicSearch("أسماك"), normalizeArabicSearch("اسماك"));
    assert.ok(normalizeArabicSearch("أسماك وسي فود").includes(normalizeArabicSearch("اسماك")));
  });

  it("matches taa marbuta and haa", () => {
    assert.equal(normalizeArabicSearch("كفته"), normalizeArabicSearch("كفتة"));
    assert.equal(normalizeArabicSearch("زبده"), normalizeArabicSearch("زبدة"));
    assert.equal(normalizeArabicSearch("رنجه"), normalizeArabicSearch("رنجة"));
  });

  it("matches yaa and alif maqsura", () => {
    assert.equal(normalizeArabicSearch("عصافيري"), normalizeArabicSearch("عصافيرى"));
    assert.equal(normalizeArabicSearch("دمياطي"), normalizeArabicSearch("دمياطى"));
    assert.equal(normalizeArabicSearch("سوري"), normalizeArabicSearch("سورى"));
  });

  it("ignores Arabic diacritics", () => {
    assert.equal(normalizeArabicSearch("مُجَمَّدات"), normalizeArabicSearch("مجمدات"));
  });

  it("trims and collapses extra spaces", () => {
    assert.equal(normalizeArabicSearch("  اسماك   مملحه  "), "اسماك مملحه");
  });
});

describe("filterVisibleProducts", () => {
  it("keeps visible and default-visible products while excluding hidden products", () => {
    assert.deepEqual(
      filterVisibleProducts([
        { id: "available", isHidden: false },
        { id: "hidden", isHidden: true },
        { id: "default-visible", isHidden: undefined },
      ]),
      [
        { id: "available", isHidden: false },
        { id: "default-visible", isHidden: undefined },
      ],
    );
  });
});