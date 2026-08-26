import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import apiReferenceData from '../../data/api-reference.json'

describe('API reference data', () => {
  test('embeds one markdown document for every page without SPA HTML', () => {
    const pages = apiReferenceData.pages
    const documents = apiReferenceData.documents as Record<string, string>
    const pageIds = pages.map((page) => page.id)

    assert.equal(new Set(pageIds).size, pageIds.length)

    for (const page of pages) {
      const document = documents[page.id]
      assert.equal(typeof document, 'string', `missing document: ${page.id}`)
      assert.notEqual(document.trim(), '', `empty document: ${page.id}`)
      assert.doesNotMatch(document, /<!doctype\s+html/i)
    }
  })

  test('excludes schema-only entries from the public API reference', () => {
    assert.equal(
      apiReferenceData.pages.some((page) => page.group === 'Schemas'),
      false
    )
  })
})
