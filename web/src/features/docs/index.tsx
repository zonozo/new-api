/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import {
  ArrowRight01Icon,
  BookOpen01Icon,
  FileCodeIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Footer } from '@/components/layout/components/footer'
import { PublicLayout } from '@/components/layout/components/public-layout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { useStatus } from '@/hooks/use-status'

import { ApiExamples } from './components/api-examples'
import { ApiReference } from './components/api-reference'
import { ClientGuides } from './components/client-guides'
import { ConnectionDetails } from './components/connection-details'
import { QuickStart } from './components/quick-start'
import { Troubleshooting } from './components/troubleshooting'
import { getApiEndpoints, getServerAddress } from './lib/connection-config'

type DocumentationSection = {
  href: string
  label: string
  number: string
}

export function Docs() {
  const { t } = useTranslation()
  const { status } = useStatus()
  const [view, setView] = useState<'reference' | 'guide'>('reference')
  const serverAddress = getServerAddress(status, window.location.origin)
  const endpoints = getApiEndpoints(serverAddress)
  const sections: DocumentationSection[] = [
    { href: '#quick-start', label: t('Quick start'), number: '01' },
    {
      href: '#connection-details',
      label: t('Connection details'),
      number: '02',
    },
    {
      href: '#first-request',
      label: t('Make your first request'),
      number: '03',
    },
    { href: '#app-guides', label: t('App setup'), number: '04' },
    { href: '#troubleshooting', label: t('Troubleshooting'), number: '05' },
  ]

  return (
    <PublicLayout showMainContainer={false}>
      <main>
        <section className='border-border/70 bg-muted/30 border-b px-4 pt-28 pb-12 md:pt-32 md:pb-16'>
          <div className='mx-auto max-w-7xl'>
            <Badge variant='secondary'>
              <HugeiconsIcon
                icon={BookOpen01Icon}
                strokeWidth={2}
                data-icon='inline-start'
                aria-hidden='true'
              />
              {view === 'reference'
                ? t('API reference')
                : t('Beginner API guide')}
            </Badge>

            <p className='text-muted-foreground mt-5 max-w-2xl text-base leading-7 md:text-lg'>
              {view === 'reference'
                ? t(
                    'Generate and edit images, create asynchronous video jobs, track their status, and download completed files through OpenAI-compatible endpoints.'
                  )
                : t(
                    'Create an account, generate a key, verify the API, and connect popular coding agents and desktop clients with copy-ready examples.'
                  )}
            </p>

            <div
              className='mt-7 flex flex-wrap items-center gap-2'
              role='tablist'
            >
              <Button
                type='button'
                size='lg'
                variant={view === 'reference' ? 'default' : 'outline'}
                role='tab'
                aria-selected={view === 'reference'}
                onClick={() => setView('reference')}
              >
                <HugeiconsIcon
                  icon={FileCodeIcon}
                  strokeWidth={2}
                  aria-hidden='true'
                />
                {t('API reference')}
              </Button>
              <Button
                type='button'
                size='lg'
                variant={view === 'guide' ? 'default' : 'outline'}
                role='tab'
                aria-selected={view === 'guide'}
                onClick={() => setView('guide')}
              >
                <HugeiconsIcon
                  icon={BookOpen01Icon}
                  strokeWidth={2}
                  aria-hidden='true'
                />
                {t('Beginner API guide')}
              </Button>
            </div>

            {view === 'guide' ? (
              <div className='mt-3 flex flex-wrap gap-3'>
                <Button size='lg' render={<Link to='/sign-up' />}>
                  {t('Create an account')}
                  <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    strokeWidth={2}
                    data-icon='inline-end'
                  />
                </Button>
                <Button
                  size='lg'
                  variant='outline'
                  render={<Link to='/keys' />}
                >
                  {t('Manage API keys')}
                </Button>
              </div>
            ) : null}

            {view === 'guide' ? (
              <nav
                aria-label={t('Documentation sections')}
                className='mt-10 flex gap-2 overflow-x-auto pb-1 lg:hidden'
              >
                {sections.map((section) => (
                  <Button
                    key={section.href}
                    size='sm'
                    variant='outline'
                    className='shrink-0'
                    render={<a href={section.href} />}
                  >
                    <span className='text-muted-foreground font-mono text-[11px]'>
                      {section.number}
                    </span>
                    {section.label}
                  </Button>
                ))}
              </nav>
            ) : null}
          </div>
        </section>

        {view === 'reference' ? (
          <ApiReference serverAddress={serverAddress} />
        ) : (
          <div className='mx-auto grid max-w-7xl gap-10 px-4 py-12 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-14 lg:py-16'>
            <aside className='hidden lg:block'>
              <nav
                aria-label={t('Documentation sections')}
                className='border-border/70 sticky top-24 max-h-[calc(100svh-7rem)] overflow-y-auto border-l pl-4'
              >
                <p className='text-foreground mb-3 text-sm font-medium'>
                  {t('On this page')}
                </p>
                <div className='flex flex-col gap-1'>
                  {sections.map((section) => (
                    <a
                      key={section.href}
                      href={section.href}
                      className='text-muted-foreground hover:bg-muted hover:text-foreground flex items-center gap-2 rounded-md px-2 py-2 text-sm transition-colors'
                    >
                      <span className='text-muted-foreground/70 w-4 font-mono text-[11px]'>
                        {section.number}
                      </span>
                      <span>{section.label}</span>
                    </a>
                  ))}
                </div>
              </nav>
            </aside>

            <div className='min-w-0'>
              <div className='flex flex-col gap-14 md:gap-16'>
                <QuickStart />
                <Separator />
                <ConnectionDetails endpoints={endpoints} />
                <Separator />
                <ApiExamples
                  serverAddress={serverAddress}
                  endpoints={endpoints}
                />
                <Separator />
                <ClientGuides endpoints={endpoints} />
                <Separator />
                <Troubleshooting />
              </div>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </PublicLayout>
  )
}
