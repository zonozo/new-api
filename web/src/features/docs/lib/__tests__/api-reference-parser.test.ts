import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import {
  extractOpenApiSpecification,
  parseOpenApiEndpoint,
} from '../api-reference-parser'

const specificationDocument = `# Chat completion

\`\`\`yaml
paths:
  /chat/completions:
    post:
      summary: Chat completion
      description: |-
        Send a message to the model.

        The description can contain a nested example:
          \`\`\`json
          {"model":"demo"}
          \`\`\`
      parameters:
        - name: Authorization
          in: header
          description: Bearer token
          required: true
          example: Bearer sk-example
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required:
                - model
              properties:
                model:
                  type: string
                  description: Model identifier
                  example: demo-model
                stream:
                  type: boolean
                  description: Return SSE chunks
      responses:
        '200':
          description: Completed response
          content:
            application/json:
              schema:
                type: object
                properties:
                  id:
                    type: string
                    description: Result identifier
              example:
                object: list
                data:
                  - id: demo-model
                    object: model
        '400':
          description: Invalid request
components: {}
\`\`\`
`

describe('API reference parser', () => {
  test('keeps indented nested code fences inside the OpenAPI block', () => {
    const specification = extractOpenApiSpecification(specificationDocument)

    assert.ok(specification)
    assert.match(specification, /```json/)
    assert.doesNotMatch(specification, /# Chat completion/)
  })

  test('extracts endpoint metadata, request fields, and response statuses', () => {
    const specification = extractOpenApiSpecification(specificationDocument)
    assert.ok(specification)

    const endpoint = parseOpenApiEndpoint(specification)
    assert.ok(endpoint)
    assert.equal(endpoint.method, 'POST')
    assert.equal(endpoint.path, '/chat/completions')
    assert.equal(endpoint.parameters[0]?.name, 'Authorization')
    assert.equal(endpoint.parameters[0]?.in, 'header')
    assert.equal(endpoint.parameters[0]?.required, true)
    assert.deepEqual(
      endpoint.requestFields.map((field) => [field.name, field.required]),
      [
        ['model', true],
        ['stream', false],
      ]
    )
    assert.deepEqual(
      endpoint.responses.map((response) => response.status),
      ['200', '400']
    )
    assert.equal(endpoint.responses[0]?.contentType, 'application/json')
    assert.equal(endpoint.responses[0]?.fields[0]?.name, 'id')
    assert.equal(endpoint.responses[0]?.fields[0]?.type, 'string')
    assert.deepEqual(endpoint.responses[0]?.example, {
      object: 'list',
      data: [{ id: 'demo-model', object: 'model' }],
    })
  })
})
