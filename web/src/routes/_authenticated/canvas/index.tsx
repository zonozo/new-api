import { createFileRoute, redirect } from '@tanstack/react-router'
import { useCallback, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { Main } from '@/components/layout'
import { useTheme } from '@/context/theme-provider'
import { createInfiniteCanvasConfigMessage } from '@/features/canvas/lib/canvas-bridge'
import { useActiveChatKey } from '@/features/chat/hooks/use-active-chat-key'
import { useChatPresets } from '@/features/chat/hooks/use-chat-presets'
import { isSidebarModuleEnabled } from '@/lib/nav-modules'

export const Route = createFileRoute('/_authenticated/canvas/')({
  beforeLoad: () => {
    if (!isSidebarModuleEnabled('chat', 'canvas')) {
      throw redirect({ to: '/dashboard' })
    }
  },
  component: InfiniteCanvasPage,
})

function InfiniteCanvasPage() {
  const { i18n, t } = useTranslation()
  const { resolvedTheme } = useTheme()
  const { serverAddress } = useChatPresets()
  const { data: activeKey } = useActiveChatKey(true)
  const frameRef = useRef<HTMLIFrameElement>(null)

  const syncCanvas = useCallback(() => {
    frameRef.current?.contentWindow?.postMessage(
      createInfiniteCanvasConfigMessage({
        activeKey,
        language: i18n.resolvedLanguage,
        resolvedTheme,
        serverAddress,
      }),
      window.location.origin
    )
  }, [activeKey, i18n.resolvedLanguage, resolvedTheme, serverAddress])

  useEffect(() => {
    syncCanvas()
  }, [syncCanvas])

  return (
    <Main className='p-0'>
      {/* Trusted same-origin build: sandboxing would disable its persistent canvas storage. */}
      {/* oxlint-disable-next-line react/iframe-missing-sandbox */}
      <iframe
        ref={frameRef}
        src='/infinite-canvas/index.html?embed=1#/canvas'
        className='h-full w-full border-0'
        title={t('Infinite Canvas')}
        allow='clipboard-read; clipboard-write'
        onLoad={syncCanvas}
      />
    </Main>
  )
}
