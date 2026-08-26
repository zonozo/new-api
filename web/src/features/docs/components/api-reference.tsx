import { ArrowDown01Icon, FileCodeIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Badge } from '@/components/ui/badge'
import { Markdown } from '@/components/ui/markdown'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

import apiReferenceData from '../data/api-reference.json'
import {
  extractOpenApiSpecification,
  parseOpenApiEndpoint,
  type ApiEndpointDetails,
  type ApiRequestField,
  type ApiResponseField,
} from '../lib/api-reference-parser'
import { getMarkdownHeadings } from '../lib/markdown-headings'
import { CodeBlock } from './code-block'

type ApiReferencePage = {
  description: string
  group: string
  id: string
  title: string
}

type ApiReferenceData = {
  documents: Record<string, string>
  pages: ApiReferencePage[]
}

const { pages, documents } = apiReferenceData as ApiReferenceData
const VIDEO_CHANNEL_GUIDE_ID = '8679961m0'

function groupPages(
  pageList: ApiReferencePage[]
): Map<string, ApiReferencePage[]> {
  return pageList.reduce((groups, page) => {
    const group = groups.get(page.group) ?? []
    group.push(page)
    groups.set(page.group, group)
    return groups
  }, new Map<string, ApiReferencePage[]>())
}

function InlineText(props: { text: string }) {
  const normalized = props.text.replaceAll(/\[([^\]]+)\]\([^)]+\)/g, '$1')
  const parts = normalized.split(/(`[^`]+`|\*\*[^*]+\*\*)/g)
  const occurrences = new Map<string, number>()

  return (
    <>
      {parts.map((part) => {
        const occurrence = occurrences.get(part) ?? 0
        occurrences.set(part, occurrence + 1)
        const key = `${part}-${occurrence}`
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <code
              key={key}
              className='bg-muted rounded px-1 py-0.5 text-[0.9em]'
            >
              {part.slice(1, -1)}
            </code>
          )
        }
        if (part.startsWith('**') && part.endsWith('**')) {
          return <strong key={key}>{part.slice(2, -2)}</strong>
        }
        return <span key={key}>{part}</span>
      })}
    </>
  )
}

function stripDocumentHeading(document: string): string {
  return document.replace(/^\s*#\s+[^\n]+\r?\n+/, '')
}

function getLocationLabel(location: string, t: (key: string) => string) {
  if (location === 'header') return t('Header')
  if (location === 'path') return t('Path')
  if (location === 'query') return t('Query')
  return location
}

function FieldTable(props: {
  fields: ApiRequestField[]
  t: (key: string) => string
}) {
  if (props.fields.length === 0) return null

  return (
    <div className='border-border overflow-x-auto rounded-lg border'>
      <table className='w-full min-w-[620px] text-left text-sm'>
        <thead className='bg-muted/50 text-muted-foreground'>
          <tr>
            <th className='px-3 py-2 font-medium'>{props.t('Name')}</th>
            <th className='px-3 py-2 font-medium'>{props.t('Type')}</th>
            <th className='px-3 py-2 font-medium'>{props.t('Required')}</th>
            <th className='px-3 py-2 font-medium'>{props.t('Description')}</th>
            <th className='px-3 py-2 font-medium'>{props.t('Example')}</th>
          </tr>
        </thead>
        <tbody>
          {props.fields.map((field) => (
            <tr key={field.name} className='border-border border-t align-top'>
              <td className='px-3 py-2'>
                <code className='text-xs'>{field.name}</code>
              </td>
              <td className='text-muted-foreground px-3 py-2'>
                <code className='text-xs'>{field.type || '-'}</code>
              </td>
              <td className='px-3 py-2'>
                {field.required ? (
                  <Badge variant='secondary'>{props.t('Required')}</Badge>
                ) : (
                  <span className='text-muted-foreground'>-</span>
                )}
              </td>
              <td className='text-muted-foreground max-w-md px-3 py-2 leading-6'>
                {field.description ? (
                  <InlineText text={field.description} />
                ) : (
                  '-'
                )}
              </td>
              <td className='text-muted-foreground max-w-xs px-3 py-2'>
                {field.example ? (
                  <code className='text-xs break-all'>{field.example}</code>
                ) : (
                  '-'
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ParameterTable(props: {
  endpoint: ApiEndpointDetails
  t: (key: string) => string
}) {
  if (props.endpoint.parameters.length === 0) return null

  return (
    <div className='border-border overflow-x-auto rounded-lg border'>
      <table className='w-full min-w-[680px] text-left text-sm'>
        <thead className='bg-muted/50 text-muted-foreground'>
          <tr>
            <th className='px-3 py-2 font-medium'>{props.t('Name')}</th>
            <th className='px-3 py-2 font-medium'>{props.t('Type')}</th>
            <th className='px-3 py-2 font-medium'>{props.t('Location')}</th>
            <th className='px-3 py-2 font-medium'>{props.t('Required')}</th>
            <th className='px-3 py-2 font-medium'>{props.t('Description')}</th>
            <th className='px-3 py-2 font-medium'>{props.t('Example')}</th>
          </tr>
        </thead>
        <tbody>
          {props.endpoint.parameters.map((parameter) => (
            <tr
              key={`${parameter.in}-${parameter.name}`}
              className='border-border border-t align-top'
            >
              <td className='px-3 py-2'>
                <code className='text-xs'>{parameter.name}</code>
              </td>
              <td className='text-muted-foreground px-3 py-2'>
                <code className='text-xs'>{parameter.type || '-'}</code>
              </td>
              <td className='text-muted-foreground px-3 py-2'>
                {getLocationLabel(parameter.in, props.t)}
              </td>
              <td className='px-3 py-2'>
                {parameter.required ? (
                  <Badge variant='secondary'>{props.t('Required')}</Badge>
                ) : (
                  <span className='text-muted-foreground'>-</span>
                )}
              </td>
              <td className='text-muted-foreground max-w-md px-3 py-2 leading-6'>
                {parameter.description ? (
                  <InlineText text={parameter.description} />
                ) : (
                  '-'
                )}
              </td>
              <td className='text-muted-foreground max-w-xs px-3 py-2'>
                {parameter.example ? (
                  <code className='text-xs break-all'>{parameter.example}</code>
                ) : (
                  '-'
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ResponseFields(props: {
  fields: ApiResponseField[]
  t: (key: string) => string
}) {
  return (
    <div className='divide-border divide-y'>
      {props.fields.map((field) => (
        <div key={field.name} className='py-3 first:pt-0 last:pb-0'>
          <div className='flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm'>
            <code className='font-medium'>{field.name}</code>
            <code className='text-muted-foreground text-xs'>
              {field.type || 'object'}
            </code>
            {field.required ? (
              <Badge variant='secondary'>{props.t('Required')}</Badge>
            ) : (
              <span className='text-muted-foreground text-xs'>
                {props.t('Optional')}
              </span>
            )}
          </div>
          {field.description ? (
            <p className='text-muted-foreground mt-1 text-sm leading-6'>
              <InlineText text={field.description} />
            </p>
          ) : null}
          {field.example ? (
            <p className='text-muted-foreground mt-1 text-xs'>
              {props.t('Example')}: <code>{field.example}</code>
            </p>
          ) : null}
          {field.children.length > 0 ? (
            <div className='border-border mt-3 ml-3 border-l pl-3'>
              <ResponseFields fields={field.children} t={props.t} />
            </div>
          ) : null}
        </div>
      ))}
    </div>
  )
}

function ResponseItem(props: {
  response: ApiEndpointDetails['responses'][number]
  t: (key: string) => string
}) {
  const statusDescriptions: Record<string, string> = {
    200: props.t('Success'),
    400: props.t('Request error'),
    401: props.t('Unauthorized'),
    403: props.t('Forbidden'),
    429: props.t('Too many requests'),
    500: props.t('Server error'),
  }
  const statusDescription = statusDescriptions[props.response.status] ?? ''
  const responseSummary = props.response.status.startsWith('2')
    ? props.response.description || statusDescription || props.t('Response')
    : statusDescription || props.response.description || props.t('Response')
  const example =
    props.response.example === null
      ? ''
      : JSON.stringify(props.response.example, null, 2)

  return (
    <details className='border-border group overflow-hidden rounded-lg border'>
      <summary className='hover:bg-muted/50 flex cursor-pointer list-none flex-wrap items-baseline gap-3 px-3 py-3 text-sm transition-colors [&::-webkit-details-marker]:hidden'>
        <Badge
          variant={
            props.response.status.startsWith('2') ? 'default' : 'secondary'
          }
        >
          {props.response.status}
        </Badge>
        <span className='text-muted-foreground min-w-0 flex-1'>
          {responseSummary}
        </span>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          className='text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-180'
          strokeWidth={2}
          aria-hidden='true'
        />
      </summary>
      <div className='border-border grid gap-6 border-t p-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]'>
        <div className='min-w-0 space-y-4'>
          {props.response.contentType ? (
            <div>
              <p className='text-muted-foreground text-xs font-medium uppercase'>
                {props.t('Content type')}
              </p>
              <code className='mt-1 block text-sm'>
                {props.response.contentType}
              </code>
            </div>
          ) : null}
          {props.response.fields.length > 0 ? (
            <div>
              <div className='flex flex-wrap items-baseline gap-2'>
                <h3 className='text-sm font-semibold'>{props.t('Body')}</h3>
                {props.response.contentType ? (
                  <code className='text-muted-foreground text-xs'>
                    {props.response.contentType}
                  </code>
                ) : null}
              </div>
              <div className='border-border mt-3 rounded-md border p-3'>
                <ResponseFields fields={props.response.fields} t={props.t} />
              </div>
            </div>
          ) : null}
        </div>
        {example ? (
          <CodeBlock code={example} label={props.t('Example')} />
        ) : null}
      </div>
    </details>
  )
}

function ResponseList(props: {
  responses: ApiEndpointDetails['responses']
  t: (key: string) => string
}) {
  if (props.responses.length === 0) return null

  return (
    <div className='space-y-2'>
      {props.responses.map((response) => (
        <ResponseItem key={response.status} response={response} t={props.t} />
      ))}
    </div>
  )
}

function DocumentContent(props: {
  document: string
  pageId: string
  serverAddress: string
}) {
  const { t } = useTranslation()
  const specification = useMemo(
    () => extractOpenApiSpecification(props.document),
    [props.document]
  )
  const endpoint = useMemo(
    () => (specification ? parseOpenApiEndpoint(specification) : null),
    [specification]
  )
  const content = useMemo(
    () => stripDocumentHeading(props.document),
    [props.document]
  )
  const headings = useMemo(() => getMarkdownHeadings(content), [content])

  if (!endpoint || !specification) {
    if (props.pageId === VIDEO_CHANNEL_GUIDE_ID) {
      return (
        <div className='grid gap-10 xl:grid-cols-[minmax(0,1fr)_12rem]'>
          <Markdown headingIds={headings.map((heading) => heading.id)}>
            {content}
          </Markdown>
          <aside className='hidden xl:block'>
            <nav
              aria-label={t('Article contents')}
              className='border-border/70 sticky top-24 max-h-[calc(100svh-7rem)] overflow-y-auto border-l pl-4'
            >
              <p className='text-foreground mb-3 text-sm font-medium'>
                {t('Article contents')}
              </p>
              <div className='flex flex-col gap-1'>
                {headings
                  .filter((heading) => heading.level >= 2)
                  .map((heading) => (
                    <a
                      key={heading.id}
                      href={`#${heading.id}`}
                      className={cn(
                        'text-muted-foreground hover:bg-muted hover:text-foreground rounded-md px-2 py-1.5 text-sm leading-5 transition-colors',
                        heading.level >= 3 && 'ml-3 text-xs'
                      )}
                    >
                      {heading.title}
                    </a>
                  ))}
              </div>
            </nav>
          </aside>
        </div>
      )
    }

    return <Markdown>{content}</Markdown>
  }

  const baseUrl = `${props.serverAddress.replace(/\/+$/, '')}/v1`
  return (
    <div className='space-y-8'>
      <section className='border-border bg-muted/20 rounded-lg border p-4'>
        <div className='flex flex-wrap items-center gap-2'>
          <Badge>{endpoint.method}</Badge>
          <code className='text-sm font-semibold'>
            {baseUrl}
            {endpoint.path}
          </code>
        </div>
        {endpoint.summary ? (
          <p className='text-muted-foreground mt-3 text-sm leading-6'>
            <InlineText text={endpoint.summary} />
          </p>
        ) : null}
      </section>

      {endpoint.description ? (
        <Markdown className='text-sm'>{endpoint.description}</Markdown>
      ) : null}

      {endpoint.parameters.length > 0 ? (
        <section className='space-y-3'>
          <h2 className='text-lg font-semibold'>{t('Parameters')}</h2>
          <ParameterTable endpoint={endpoint} t={t} />
        </section>
      ) : null}

      {endpoint.requestFields.length > 0 ? (
        <section className='space-y-3'>
          <h2 className='text-lg font-semibold'>{t('Request')}</h2>
          <FieldTable fields={endpoint.requestFields} t={t} />
        </section>
      ) : null}

      {endpoint.responses.length > 0 ? (
        <section className='space-y-3'>
          <h2 className='text-lg font-semibold'>{t('Response')}</h2>
          <ResponseList responses={endpoint.responses} t={t} />
        </section>
      ) : null}
    </div>
  )
}

export function ApiReference(props: { serverAddress: string }) {
  const { t } = useTranslation()
  const [selectedId, setSelectedId] = useState<string>(pages[0]?.id ?? '')
  const groups = useMemo(() => groupPages(pages), [])
  const activePage = pages.find((page) => page.id === selectedId) ?? pages[0]
  const selectedDocument = activePage ? documents[activePage.id] : undefined

  return (
    <section className='px-4 py-12 md:py-16'>
      <div className='mx-auto grid max-w-7xl gap-10 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-14'>
        <aside className='hidden lg:block'>
          <nav
            aria-label={t('Documentation sections')}
            className='border-border/70 sticky top-24 max-h-[calc(100svh-7rem)] overflow-y-auto border-l pl-4'
          >
            <p className='text-foreground mb-3 text-sm font-medium'>
              {t('On this page')}
            </p>
            <div className='flex flex-col gap-1'>
              {groups.size === 0 ? (
                <p className='text-muted-foreground py-2 text-sm'>
                  {t('No results found')}
                </p>
              ) : null}
              {[...groups.entries()].map(([group, groupPagesList]) => (
                <div key={group} className='mb-4 last:mb-0'>
                  <p className='text-muted-foreground px-2 pb-1 text-[11px] font-semibold tracking-wide uppercase'>
                    {group}
                  </p>
                  {groupPagesList.map((page) => (
                    <button
                      key={page.id}
                      type='button'
                      aria-current={
                        page.id === activePage?.id ? 'page' : undefined
                      }
                      className={cn(
                        'text-muted-foreground hover:bg-muted hover:text-foreground w-full rounded-md px-2 py-2 text-left text-sm transition-colors',
                        page.id === activePage?.id && 'bg-muted text-foreground'
                      )}
                      onClick={() => setSelectedId(page.id)}
                    >
                      {page.title}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </nav>
        </aside>

        <div className='min-w-0'>
          <div className='mb-6 lg:hidden'>
            <Select
              value={activePage?.id ?? ''}
              onValueChange={(value) => value && setSelectedId(value)}
            >
              <SelectTrigger className='w-full'>
                <SelectValue>{activePage?.title}</SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {[...groups.entries()].map(([group, groupPagesList]) => (
                  <SelectGroup key={group}>
                    <SelectLabel>{group}</SelectLabel>
                    {groupPagesList.map((page) => (
                      <SelectItem key={page.id} value={page.id}>
                        {page.title}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </div>

          <article className='min-w-0'>
            {activePage ? (
              <header className='border-border/70 mb-6 border-b pb-5'>
                <div className='text-muted-foreground flex items-center gap-2 text-xs font-medium tracking-wide uppercase'>
                  <HugeiconsIcon
                    icon={FileCodeIcon}
                    className='size-4'
                    strokeWidth={2}
                    aria-hidden='true'
                  />
                  <span>{activePage.group}</span>
                </div>
                <h1 className='mt-2 text-2xl font-semibold tracking-tight md:text-3xl'>
                  {activePage.title}
                </h1>
                {activePage.description ? (
                  <p className='text-muted-foreground mt-2 max-w-3xl leading-7'>
                    <InlineText text={activePage.description} />
                  </p>
                ) : null}
              </header>
            ) : null}

            {selectedDocument ? (
              <DocumentContent
                document={selectedDocument}
                pageId={activePage.id}
                serverAddress={props.serverAddress}
              />
            ) : (
              <p className='text-muted-foreground py-16 text-center text-sm'>
                {t('No data')}
              </p>
            )}
          </article>
        </div>
      </div>
    </section>
  )
}
