export type MarkdownHeading = {
  id: string
  level: number
  title: string
}

export function getMarkdownHeadings(document: string): MarkdownHeading[] {
  const headings: MarkdownHeading[] = []
  let isInCodeBlock = false

  for (const line of document.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) {
      isInCodeBlock = !isInCodeBlock
      continue
    }
    if (isInCodeBlock) continue

    const match = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line)
    if (!match) continue

    headings.push({
      id: `article-heading-${headings.length + 1}`,
      level: match[1].length,
      title: match[2].replaceAll(/[`*]/g, ''),
    })
  }

  return headings
}
