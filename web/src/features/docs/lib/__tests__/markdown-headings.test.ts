import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { getMarkdownHeadings } from '../markdown-headings'

describe('Markdown headings', () => {
  test('creates anchors for headings and ignores code block content', () => {
    const headings = getMarkdownHeadings(`# Video guide

## 1. Authentication
### 1.1 \`output_config\`

\`\`\`json
{ "title": "# Not a heading" }
\`\`\`
`)

    assert.deepEqual(headings, [
      { id: 'article-heading-1', level: 1, title: 'Video guide' },
      { id: 'article-heading-2', level: 2, title: '1. Authentication' },
      { id: 'article-heading-3', level: 3, title: '1.1 output_config' },
    ])
  })
})
