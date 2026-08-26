import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { createInfiniteCanvasConfigMessage } from '../canvas-bridge'

describe('Infinite Canvas configuration bridge', () => {
  test('maps the main application configuration to the embedded canvas contract', () => {
    const message = createInfiniteCanvasConfigMessage({
      activeKey: 'sk-example',
      language: 'zhCN',
      resolvedTheme: 'dark',
      serverAddress: 'https://api.example.com',
    })

    assert.deepEqual(message, {
      type: 'new-api:canvas-config',
      baseUrl: 'https://api.example.com',
      apiKey: 'sk-example',
      locale: 'zh-CN',
      theme: 'dark',
    })
  })

  test('falls back to English and an empty key when no key is available', () => {
    const message = createInfiniteCanvasConfigMessage({
      language: 'fr',
      resolvedTheme: 'light',
      serverAddress: 'https://api.example.com',
    })

    assert.equal(message.locale, 'en-US')
    assert.equal(message.apiKey, '')
  })
})
