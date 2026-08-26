import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { parseSidebarConfig } from '../use-sidebar-config'

describe('sidebar module compatibility', () => {
  test('keeps Infinite Canvas visible for saved configs created before it existed', () => {
    const config = parseSidebarConfig(
      JSON.stringify({
        chat: { enabled: true, playground: true, chat: true },
      })
    )

    assert.equal(config.chat.canvas, true)
  })
})
