import assert from "node:assert/strict";
import { describe, test } from "node:test";

import apiReferenceData from "../../data/api-reference.json";

describe("API reference data", () => {
  test("embeds one markdown document for every page without SPA HTML", () => {
    const pages = apiReferenceData.pages;
    const documents = apiReferenceData.documents as Record<string, string>;
    const pageIds = pages.map((page) => page.id);

    assert.equal(new Set(pageIds).size, pageIds.length);

    for (const page of pages) {
      const document = documents[page.id];
      assert.equal(typeof document, "string", `missing document: ${page.id}`);
      assert.notEqual(document.trim(), "", `empty document: ${page.id}`);
      assert.doesNotMatch(document, /<!doctype\s+html/i);
    }
  });

  test("excludes schema-only entries from the public API reference", () => {
    assert.equal(
      apiReferenceData.pages.some((page) => page.group === "Schemas"),
      false,
    );
  });

  test("documents the wan3.0-video models with fixed tiers and server endpoint", () => {
    const page = apiReferenceData.pages.find(
      (entry) => entry.id === "502131588e0",
    );
    assert.equal(page?.title, "wan3.0-video视频系列");
    assert.equal(page?.group, "06. 视频生成 > wan3.0-video视频系列");

    const document = apiReferenceData.documents["502131588e0"];
    for (const value of [
      "wan3.0-480p-mx1055-gfapi",
      "wan3.0-720p-mx1055-gfapi",
      "wan3.0-1080p-mx1055-gfapi",
      "0.26 元/秒",
      "0.42 元/秒",
      "0.84 元/秒",
      "POST https://your-api-host.example/v1/videos",
    ]) {
      assert.equal(document.includes(value), true, `missing value: ${value}`);
    }
  });
});
