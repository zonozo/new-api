export type ApiParameter = {
  description: string
  example: string
  in: string
  name: string
  required: boolean
  type: string
}

export type ApiRequestField = {
  description: string
  example: string
  name: string
  required: boolean
  type: string
}

export type ApiResponse = {
  contentType: string
  description: string
  example: unknown
  fields: ApiResponseField[]
  status: string
}

export type ApiResponseField = {
  children: ApiResponseField[]
  description: string
  example: string
  name: string
  required: boolean
  type: string
}

export type ApiEndpointDetails = {
  description: string
  method: string
  parameters: ApiParameter[]
  path: string
  requestFields: ApiRequestField[]
  responses: ApiResponse[]
  summary: string
}

function indentation(line: string): number {
  return line.match(/^\s*/)?.[0].length ?? 0
}

function unquote(value: string): string {
  const trimmed = value.trim()
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}

function readYamlValue(
  lines: string[],
  startIndex: number,
  key: string,
  expectedIndent: number
): string {
  const line = lines[startIndex]
  const match = new RegExp(`^\\s{${expectedIndent}}${key}:\\s*(.*)$`).exec(line)
  if (!match) return ''

  const value = match[1].trim()
  if (value !== '|-' && value !== '>-') return unquote(value)

  const content: string[] = []
  for (const nextLine of lines.slice(startIndex + 1)) {
    if (!nextLine.trim()) {
      content.push('')
      continue
    }

    if (indentation(nextLine) <= expectedIndent) break
    content.push(nextLine.slice(Math.min(nextLine.length, expectedIndent + 2)))
  }

  return content.join('\n').trim()
}

function readSimpleValue(
  lines: string[],
  startIndex: number,
  key: string,
  expectedIndent: number
): string {
  const match = new RegExp(`^\\s{${expectedIndent}}${key}:\\s*(.*)$`).exec(
    lines[startIndex]
  )
  return match ? unquote(match[1]) : ''
}

function findKeyIndex(
  lines: string[],
  key: string,
  expectedIndent: number,
  startIndex = 0,
  endIndex = lines.length
): number {
  const expression = new RegExp(`^\\s{${expectedIndent}}${key}:\\s*`)
  for (let index = startIndex; index < endIndex; index += 1) {
    if (expression.test(lines[index])) return index
  }
  return -1
}

function findSectionEnd(lines: string[], startIndex: number): number {
  for (let index = startIndex + 1; index < lines.length; index += 1) {
    if (/^\s{2}(?:\/[^:\n]+|components):\s*$/.test(lines[index])) {
      return index
    }
  }
  return lines.length
}

function parseParameterEntries(lines: string[]): ApiParameter[] {
  const entries: ApiParameter[] = []
  const starts = lines
    .map((line, index) => ({ index, match: /^ {8}- name:\s*(.+)$/.exec(line) }))
    .filter((entry) => entry.match)

  starts.forEach((entry, entryIndex) => {
    const name = entry.match?.[1]
    if (!name) return

    const endIndex = starts[entryIndex + 1]?.index ?? lines.length
    const block = lines.slice(entry.index, endIndex)
    const inValue = block
      .map((_line, index) => readSimpleValue(block, index, 'in', 10))
      .find(Boolean)
    const requiredValue = block
      .map((_line, index) => readSimpleValue(block, index, 'required', 10))
      .find(Boolean)
    const type = block
      .map((_line, index) => readSimpleValue(block, index, 'type', 12))
      .find(Boolean)
    const descriptionIndex = block.findIndex((line) =>
      /^ {10}description:/.test(line)
    )
    const example = block
      .map((_line, index) => readSimpleValue(block, index, 'example', 10))
      .find(Boolean)

    entries.push({
      description:
        descriptionIndex === -1
          ? ''
          : readYamlValue(block, descriptionIndex, 'description', 10),
      example: example ?? '',
      in: inValue ?? '',
      name: unquote(name),
      required: requiredValue === 'true',
      type: type ?? '',
    })
  })

  return entries
}

function parseRequiredNames(
  lines: string[],
  startIndex: number,
  endIndex: number
) {
  const requiredIndex = lines.findIndex(
    (line, index) =>
      index >= startIndex && index < endIndex && /^\s+required:\s*$/.test(line)
  )
  if (requiredIndex === -1) return new Set<string>()

  const requiredIndent = indentation(lines[requiredIndex])
  const required = new Set<string>()
  for (let index = requiredIndex + 1; index < endIndex; index += 1) {
    const line = lines[index]
    if (indentation(line) <= requiredIndent) break
    const match = new RegExp(`^\\s{${requiredIndent + 2}}-\\s*(.+)$`).exec(line)
    if (match) required.add(unquote(match[1]))
  }
  return required
}

function parseFieldsFromProperties(
  lines: string[],
  startIndex = 0,
  endIndex = lines.length
): ApiRequestField[] {
  const propertiesIndex = lines.findIndex(
    (line, index) =>
      index >= startIndex &&
      index < endIndex &&
      /^\s+properties:\s*$/.test(line)
  )
  if (propertiesIndex === -1) return []

  const propertiesIndent = indentation(lines[propertiesIndex])
  const propertyIndent = propertiesIndent + 2
  const starts = lines
    .map((line, index) => ({
      index,
      match:
        index > propertiesIndex && index < endIndex
          ? new RegExp(`^\\s{${propertyIndent}}([A-Za-z0-9_.-]+):\\s*$`).exec(
              line
            )
          : null,
    }))
    .filter((entry) => entry.match)
  const required = parseRequiredNames(lines, startIndex, endIndex)

  return starts.map((entry, entryIndex) => {
    const name = entry.match?.[1] ?? ''
    const fieldEnd = starts[entryIndex + 1]?.index ?? endIndex
    const block = lines.slice(entry.index, fieldEnd)
    const descriptionIndent = propertyIndent + 2
    const descriptionIndex = block.findIndex((line) =>
      new RegExp(`^\\s{${descriptionIndent}}description:`).test(line)
    )
    const type = block
      .map((_line, index) =>
        readSimpleValue(block, index, 'type', descriptionIndent)
      )
      .find(Boolean)
    const example = block
      .map((_line, index) =>
        readSimpleValue(block, index, 'example', descriptionIndent)
      )
      .find(Boolean)

    return {
      description:
        descriptionIndex === -1
          ? ''
          : readYamlValue(
              block,
              descriptionIndex,
              'description',
              descriptionIndent
            ),
      example: example ?? '',
      name,
      required: required.has(name),
      type: type ?? '',
    }
  })
}

function parseReferencedSchema(
  lines: string[],
  schemaName: string
): ApiRequestField[] {
  const schemaIndex = lines.findIndex(
    (line) => line === `    ${schemaName}:` || line === `    '${schemaName}':`
  )
  if (schemaIndex === -1) return []

  let schemaEnd = lines.length
  for (let index = schemaIndex + 1; index < lines.length; index += 1) {
    if (/^\s{4}[A-Za-z0-9_.-]+:\s*$/.test(lines[index])) {
      schemaEnd = index
      break
    }
  }
  return parseFieldsFromProperties(lines, schemaIndex, schemaEnd)
}

function findBlockEnd(lines: string[], startIndex: number, indent: number) {
  for (let index = startIndex + 1; index < lines.length; index += 1) {
    if (lines[index].trim() && indentation(lines[index]) <= indent) {
      return index
    }
  }
  return lines.length
}

function parseResponseFields(
  lines: string[],
  startIndex: number,
  endIndex: number,
  schemaName?: string,
  seenSchemas = new Set<string>()
): ApiResponseField[] {
  let rangeStart = startIndex
  let rangeEnd = endIndex

  if (schemaName) {
    if (seenSchemas.has(schemaName)) return []
    seenSchemas.add(schemaName)
    const schemaIndex = lines.findIndex(
      (line) => line === `    ${schemaName}:` || line === `    '${schemaName}':`
    )
    if (schemaIndex === -1) return []
    rangeStart = schemaIndex
    rangeEnd = findBlockEnd(lines, schemaIndex, 4)
  }

  const propertiesIndex = lines.findIndex(
    (line, index) =>
      index >= rangeStart &&
      index < rangeEnd &&
      /^\s+properties:\s*$/.test(line)
  )
  if (propertiesIndex === -1) return []

  const propertiesIndent = indentation(lines[propertiesIndex])
  const propertyIndent = propertiesIndent + 2
  const starts = lines
    .map((line, index) => ({
      index,
      match:
        index > propertiesIndex &&
        index < rangeEnd &&
        new RegExp(`^\\s{${propertyIndent}}([^\\s:#][^:]*):\\s*$`).exec(line),
    }))
    .filter((entry) => entry.match)
  const required = parseRequiredNames(lines, rangeStart, rangeEnd)

  return starts.map((entry, entryIndex) => {
    const name = unquote(entry.match ? entry.match[1] : '')
    const fieldEnd = starts[entryIndex + 1]?.index ?? rangeEnd
    const block = lines.slice(entry.index, fieldEnd)
    const valueIndent = propertyIndent + 2
    const descriptionIndex = block.findIndex((line) =>
      new RegExp(`^\\s{${valueIndent}}description:`).test(line)
    )
    const type = block
      .map((_line, index) => readSimpleValue(block, index, 'type', valueIndent))
      .find(Boolean)
    const itemType = block
      .map((_line, index) =>
        readSimpleValue(block, index, 'type', valueIndent + 2)
      )
      .find(Boolean)
    const refLine = block.find((line) =>
      line.includes("$ref: '#/components/schemas/")
    )
    const childSchemaName = refLine?.match(
      /#\/components\/schemas\/([^'"]+)/
    )?.[1]
    const children = parseResponseFields(
      block,
      0,
      block.length,
      childSchemaName,
      new Set(seenSchemas)
    )
    const inlineChildren =
      children.length > 0
        ? children
        : parseResponseFields(
            block,
            0,
            block.length,
            undefined,
            new Set(seenSchemas)
          )

    let displayType = type ?? ''
    if (displayType === 'array') {
      displayType = itemType ? `array [${itemType}]` : 'array'
    }

    return {
      children: inlineChildren,
      description:
        descriptionIndex === -1
          ? ''
          : readYamlValue(block, descriptionIndex, 'description', valueIndent),
      example: readExampleValue(block, valueIndent),
      name,
      required: required.has(name),
      type: displayType,
    }
  })
}

function readExampleValue(lines: string[], expectedIndent: number): string {
  const exampleIndex = lines.findIndex((line) =>
    new RegExp(`^\\s{${expectedIndent}}(?:example|examples):`).test(line)
  )
  if (exampleIndex === -1) return ''
  const next = lines[exampleIndex + 1]?.trim() ?? ''
  if (next.startsWith('- ')) return unquote(next.slice(2))
  return readSimpleValue(lines, exampleIndex, 'example', expectedIndent)
}

function parseYamlScalar(value: string): unknown {
  const trimmed = value.trim()
  if (!trimmed) return null
  if (trimmed === 'null' || trimmed === '~') return null
  if (trimmed === 'true') return true
  if (trimmed === 'false') return false
  if (/^-?(?:\d+\.?\d*|\.\d+)$/.test(trimmed)) return Number(trimmed)
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      return JSON.parse(trimmed)
    } catch {
      return trimmed
    }
  }
  return unquote(trimmed)
}

function parseYamlNode(
  lines: string[],
  startIndex: number,
  endIndex: number,
  expectedIndent: number
): { nextIndex: number; value: unknown } {
  let index = startIndex
  while (index < endIndex && !lines[index].trim()) index += 1
  if (index >= endIndex || indentation(lines[index]) < expectedIndent) {
    return { nextIndex: index, value: null }
  }

  const isArray = lines[index].trimStart().startsWith('- ')
  const value: unknown[] | Record<string, unknown> = isArray ? [] : {}

  while (index < endIndex) {
    const line = lines[index]
    if (!line.trim()) {
      index += 1
      continue
    }
    if (indentation(line) !== expectedIndent) break

    if (isArray) {
      if (!line.trimStart().startsWith('- ')) break
      const itemText = line.trimStart().slice(2)
      if (!itemText.includes(':')) {
        ;(value as unknown[]).push(parseYamlScalar(itemText))
        index += 1
        continue
      }

      const item: Record<string, unknown> = {}
      const itemMatch = /^([^:#][^:]*):\s*(.*)$/.exec(itemText)
      if (itemMatch) item[unquote(itemMatch[1])] = parseYamlScalar(itemMatch[2])
      index += 1
      const childIndent = expectedIndent + 2
      while (index < endIndex && indentation(lines[index]) >= childIndent) {
        const childLine = lines[index]
        if (indentation(childLine) !== childIndent) {
          index += 1
          continue
        }
        const childMatch = /^\s*([^:#][^:]*):\s*(.*)$/.exec(childLine)
        if (!childMatch) break
        const childKey = unquote(childMatch[1])
        const childText = childMatch[2]
        index += 1
        if (childText) {
          item[childKey] = parseYamlScalar(childText)
          continue
        }
        const child = parseYamlNode(lines, index, endIndex, childIndent + 2)
        item[childKey] = child.value
        index = child.nextIndex
      }
      ;(value as unknown[]).push(item)
      continue
    }

    const match = new RegExp(
      `^\\s{${expectedIndent}}([^:#][^:]*):\\s*(.*)$`
    ).exec(line)
    if (!match) {
      index += 1
      continue
    }
    const key = unquote(match[1])
    const text = match[2]
    index += 1
    if (text) {
      ;(value as Record<string, unknown>)[key] = parseYamlScalar(text)
      continue
    }
    const child = parseYamlNode(lines, index, endIndex, expectedIndent + 2)
    ;(value as Record<string, unknown>)[key] = child.value
    index = child.nextIndex
  }

  return { nextIndex: index, value }
}

function parseExampleObject(
  lines: string[],
  startIndex: number,
  endIndex: number
) {
  const firstContentIndex = lines.findIndex(
    (line, index) => index > startIndex && index < endIndex && line.trim()
  )
  if (firstContentIndex === -1) return null
  return parseYamlNode(
    lines,
    firstContentIndex,
    endIndex,
    indentation(lines[firstContentIndex])
  ).value
}

function readResponseExample(
  lines: string[],
  startIndex: number,
  endIndex: number
): unknown {
  const exampleIndex = findKeyIndex(lines, 'example', 14, startIndex, endIndex)
  if (exampleIndex === -1) return null
  const exampleEnd = findBlockEnd(lines, exampleIndex, 14)
  return parseExampleObject(lines, exampleIndex, exampleEnd)
}

function parseRequestFields(
  lines: string[],
  methodStart: number,
  methodEnd: number
): ApiRequestField[] {
  const requestBodyIndex = findKeyIndex(
    lines,
    'requestBody',
    6,
    methodStart,
    methodEnd
  )
  if (requestBodyIndex === -1) return []

  const responseIndex = findKeyIndex(
    lines,
    'responses',
    6,
    requestBodyIndex,
    methodEnd
  )
  const requestEnd = responseIndex === -1 ? methodEnd : responseIndex
  const fields = parseFieldsFromProperties(lines, requestBodyIndex, requestEnd)
  if (fields.length > 0) return fields

  const refLine = lines
    .slice(requestBodyIndex, requestEnd)
    .find((line) => line.includes("$ref: '#/components/schemas/"))
  const schemaName = refLine?.match(/#\/components\/schemas\/([^'"]+)/)?.[1]
  return schemaName ? parseReferencedSchema(lines, schemaName) : []
}

function parseResponses(
  lines: string[],
  methodStart: number,
  methodEnd: number
): ApiResponse[] {
  const responsesIndex = findKeyIndex(
    lines,
    'responses',
    6,
    methodStart,
    methodEnd
  )
  if (responsesIndex === -1) return []

  const starts = lines
    .map((line, index) => ({ index, match: /^ {8}'(\d{3})':\s*$/.exec(line) }))
    .filter(
      (entry) =>
        entry.match && entry.index > responsesIndex && entry.index < methodEnd
    )

  return starts.map((entry, entryIndex) => {
    const responseEnd = starts[entryIndex + 1]?.index ?? methodEnd
    const block = lines.slice(entry.index, responseEnd)
    const descriptionIndex = block.findIndex((line) =>
      /^ {10}description:/.test(line)
    )
    const contentIndex = block.findIndex((line) =>
      /^ {10}content:\s*$/.test(line)
    )
    const contentType =
      contentIndex === -1
        ? ''
        : (block
            .slice(contentIndex + 1)
            .map((line) => /^ {12}([^:#][^:]*):\s*$/.exec(line)?.[1] ?? '')
            .find(Boolean) ?? '')
    const refLine = block.find((line) =>
      line.includes("$ref: '#/components/schemas/")
    )
    let schemaName = refLine?.match(/#\/components\/schemas\/([^'"]+)/)?.[1]
    if (!schemaName) {
      const alias = block
        .find((line) => /^\s+schema:\s+\*/.test(line))
        ?.match(/schema:\s+\*([^\s]+)/)?.[1]
      if (alias) {
        const anchorIndex = lines.findIndex((line) =>
          new RegExp(`schema:\\s*&${alias}\\s*$`).test(line)
        )
        let anchorRef: string | undefined
        if (anchorIndex !== -1) {
          anchorRef = lines
            .slice(anchorIndex, anchorIndex + 3)
            .find((line) => line.includes("$ref: '#/components/schemas/"))
        }
        schemaName = anchorRef?.match(/#\/components\/schemas\/([^'"]+)/)?.[1]
      }
    }
    const schemaStart = block.findIndex((line) => /^ {14}schema:\s*/.test(line))
    let fields: ApiResponseField[] = []
    if (schemaName) {
      fields = parseResponseFields(lines, 0, lines.length, schemaName)
    } else if (schemaStart !== -1) {
      fields = parseResponseFields(
        block,
        schemaStart,
        findBlockEnd(block, schemaStart, 14)
      )
    }
    return {
      contentType: unquote(contentType),
      description:
        descriptionIndex === -1
          ? ''
          : readYamlValue(block, descriptionIndex, 'description', 10),
      example: readResponseExample(block, 0, block.length),
      fields,
      status: entry.match?.[1] ?? '',
    }
  })
}

export function extractOpenApiSpecification(document: string): string | null {
  const lines = document.split(/\r?\n/)
  const startIndex = lines.findIndex((line) => /^```ya?ml\s*$/.test(line))
  if (startIndex === -1) return null

  const endIndex = lines.findIndex(
    (line, index) => index > startIndex && line === '```'
  )
  return lines
    .slice(startIndex + 1, endIndex === -1 ? lines.length : endIndex)
    .join('\n')
}

export function parseOpenApiEndpoint(
  specification: string
): ApiEndpointDetails | null {
  const lines = specification.split(/\r?\n/)
  const pathIndex = lines.findIndex((line) => /^\s{2}\/[^:]+:\s*$/.test(line))
  if (pathIndex === -1) return null

  const path = lines[pathIndex].trim().slice(0, -1)
  const methodIndex = lines.findIndex(
    (line, index) =>
      index > pathIndex &&
      /^\s{4}(get|post|put|patch|delete|head|options):\s*$/i.test(line)
  )
  if (methodIndex === -1) return null

  const methodEnd = findSectionEnd(lines, pathIndex)
  const methodMatch = /^\s{4}(get|post|put|patch|delete|head|options):/i.exec(
    lines[methodIndex]
  )
  if (!methodMatch) return null

  const summaryIndex = findKeyIndex(lines, 'summary', 6, methodIndex, methodEnd)
  const descriptionIndex = findKeyIndex(
    lines,
    'description',
    6,
    methodIndex,
    methodEnd
  )

  return {
    description:
      descriptionIndex === -1
        ? ''
        : readYamlValue(lines, descriptionIndex, 'description', 6),
    method: methodMatch[1].toUpperCase(),
    parameters: parseParameterEntries(lines.slice(methodIndex, methodEnd)),
    path,
    requestFields: parseRequestFields(lines, methodIndex, methodEnd),
    responses: parseResponses(lines, methodIndex, methodEnd),
    summary:
      summaryIndex === -1
        ? ''
        : readYamlValue(lines, summaryIndex, 'summary', 6),
  }
}
