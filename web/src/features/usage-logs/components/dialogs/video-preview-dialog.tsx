import { Download, ExternalLink, Video } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Dialog } from '@/components/dialog'
import { Button } from '@/components/ui/button'
import { IconBadge } from '@/components/ui/icon-badge'
import { api } from '@/lib/api'

interface VideoPreviewDialogProps {
  videoUrl: string
  taskId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function VideoPreviewDialog({
  videoUrl,
  taskId,
  open,
  onOpenChange,
}: VideoPreviewDialogProps) {
  const { t } = useTranslation()
  const [mediaUrl, setMediaUrl] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [hasError, setHasError] = useState(false)
  const [retryAttempt, setRetryAttempt] = useState(0)
  const blobUrlRef = useRef<string | null>(null)

  useEffect(() => {
    let cancelled = false

    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current)
      blobUrlRef.current = null
    }
    setMediaUrl(null)
    setHasError(false)

    if (!open) {
      setIsLoading(false)
      return () => {
        cancelled = true
      }
    }

    setIsLoading(true)
    const loadVideo = async () => {
      try {
        const response = await api.get(videoUrl, {
          responseType: 'blob',
          skipErrorHandler: true,
          disableDuplicate: true,
        })
        if (cancelled) return

        const blob = response.data as Blob
        if (
          !blob ||
          blob.size === 0 ||
          blob.type.toLowerCase().includes('application/json')
        ) {
          throw new Error('Invalid video response')
        }
        const nextMediaUrl = URL.createObjectURL(blob)
        blobUrlRef.current = nextMediaUrl
        setMediaUrl(nextMediaUrl)
      } catch {
        if (!cancelled) setHasError(true)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    void loadVideo()

    return () => {
      cancelled = true
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current)
        blobUrlRef.current = null
      }
    }
  }, [open, retryAttempt, videoUrl])

  useEffect(
    () => () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current)
    },
    []
  )

  const openInNewTab = () => {
    if (mediaUrl) window.open(mediaUrl, '_blank', 'noopener,noreferrer')
  }

  const downloadVideo = () => {
    if (!mediaUrl) return
    const link = document.createElement('a')
    link.href = mediaUrl
    link.download = `${taskId || 'video'}.mp4`
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  let videoContent
  if (isLoading) {
    videoContent = (
      <p className='text-muted-foreground text-sm'>{t('Loading...')}</p>
    )
  } else if (hasError) {
    videoContent = (
      <div className='flex flex-col items-center gap-3 p-6 text-center'>
        <p className='text-destructive text-sm'>{t('Failed to load video')}</p>
        <Button
          variant='outline'
          size='sm'
          onClick={() => setRetryAttempt((attempt) => attempt + 1)}
        >
          {t('Retry')}
        </Button>
      </div>
    )
  } else {
    videoContent = (
      <video
        src={mediaUrl ?? undefined}
        controls
        playsInline
        preload='metadata'
        className='max-h-[60vh] w-full object-contain'
        onError={() => setHasError(true)}
      />
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={
        <span className='flex items-center gap-2'>
          <IconBadge tone='chart-4' size='sm'>
            <Video />
          </IconBadge>
          {t('Video Preview')}
        </span>
      }
      description={`${t('Task ID:')} ${taskId}`}
      contentClassName='sm:max-w-3xl'
      contentHeight='auto'
      bodyClassName='space-y-4'
      footer={
        <div className='flex w-full flex-wrap justify-end gap-2'>
          <Button variant='outline' onClick={openInNewTab} disabled={!mediaUrl}>
            <ExternalLink />
            {t('Open in new tab')}
          </Button>
          <Button onClick={downloadVideo} disabled={!mediaUrl}>
            <Download />
            {t('Download')}
          </Button>
        </div>
      }
    >
      <div className='space-y-3'>
        <div className='bg-muted/50 relative flex min-h-[240px] items-center justify-center overflow-hidden rounded-lg border sm:min-h-[360px]'>
          {videoContent}
        </div>
        <p className='text-muted-foreground text-xs leading-relaxed'>
          {t(
            'Video files are temporarily stored for 24 hours. Please download them promptly. After expiration, they must be generated again.'
          )}
        </p>
      </div>
    </Dialog>
  )
}
