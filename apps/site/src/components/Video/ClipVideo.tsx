'use client'

import React, { useEffect, useRef } from 'react'

import { clearAttentionPage, attentionClock, setAttentionPage } from '@/lib/analytics/attention-tab'
import { analytics } from '@/lib/analytics/dispatch'
import type { AudioPercent, VideoRef } from '@/lib/analytics/events'
import { marksReached } from '@/lib/analytics/listening'

/**
 * A clip's video in the browser's own player (controls, captions, nothing downloaded before play), with its measurement: `video_started` the first
 * time it plays in this page view, `video_progressed` at each quarter once, and its playing seconds as watching attention
 * (`lib/analytics/attention.ts`). The clip is also the page's content for attention, so time spent on its page without playing is reading.
 * Everything goes through `analytics.track`. The decorative autoplay video elsewhere (`Media/VideoMedia`) is not measured.
 */
export function ClipVideo({
  video,
  label,
  poster,
  className,
  children,
}: {
  video: VideoRef
  label: string
  poster: string | null
  className?: string
  children: React.ReactNode
}) {
  const { content_id, video_id, series_id } = video
  const started = useRef(false)
  const marks = useRef(new Set<AudioPercent>())

  useEffect(() => {
    const page = { content_id, content_kind: 'clip' as const }
    setAttentionPage(page)
    started.current = false
    marks.current = new Set()
    return () => {
      attentionClock()?.setVideo(null)
      clearAttentionPage(page)
    }
  }, [content_id])

  const ref = { content_id, video_id, series_id }
  const onPlaying = () => {
    attentionClock()?.setVideo({ content_id, content_kind: 'clip' })
    if (started.current) return
    started.current = true
    analytics.track({ name: 'video_started', ...ref })
  }
  const onStopped = () => attentionClock()?.setVideo(null)
  const onTime = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const el = e.currentTarget
    for (const percent of marksReached(el.currentTime, el.duration, marks.current)) {
      marks.current.add(percent)
      analytics.track({ name: 'video_progressed', ...ref, percent })
    }
  }

  return (
    <video
      aria-label={label}
      className={className}
      controls
      onEmptied={onStopped}
      onEnded={onStopped}
      onPause={onStopped}
      onPlaying={onPlaying}
      onTimeUpdate={onTime}
      onWaiting={onStopped}
      playsInline
      poster={poster ?? undefined}
      preload="metadata"
    >
      {children}
    </video>
  )
}
