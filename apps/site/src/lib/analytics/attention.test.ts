import { describe, expect, it } from 'vitest'

import { ACTIVE_WINDOW_MS, addCredit, creditFor, drain, newViewId, noteScroll, PLAYING_FLUSH_MS, type AttentionRef, type AttentionState, type Ledger, type PageAttentionRef } from './attention'
import { createAttentionClock } from './attention-clock'
import { listItemTrackContent, storyTrackContent } from './engagement'
import { parseEvent, type ContentAttentionEvent, type PageAttentionEvent } from './events'

const story: AttentionRef = { content_id: '881', content_kind: 'story' }
const episode: AttentionRef = { content_id: '902', content_kind: 'episode' }
const clip: AttentionRef = { content_id: '12', content_kind: 'clip' }
const home: PageAttentionRef = { page_id: '3', page_kind: 'home' }

const state = (over: Partial<AttentionState> = {}): AttentionState => ({ visible: true, lastActivityAt: 0, page: story, audio: null, video: null, ...over })

describe('which bucket a second goes in', () => {
  it('puts video first, then audio, then reading', () => {
    expect(creditFor(state({ audio: episode, video: clip }), 0, 1000)).toEqual({ bucket: 'watch', ref: clip, ms: 1000 })
    expect(creditFor(state({ audio: episode }), 0, 1000)).toEqual({ bucket: 'listen', ref: episode, ms: 1000 })
    expect(creditFor(state(), 0, 1000)).toEqual({ bucket: 'read', ref: story, ms: 1000 })
  })
  it('credits audio to what is playing, wherever the reader is, even in a hidden tab', () => {
    expect(creditFor(state({ page: null, audio: episode, visible: false, lastActivityAt: null }), 0, 30_000)).toEqual({ bucket: 'listen', ref: episode, ms: 30_000 })
  })
  it('does not count a video playing in a hidden tab as watched; audio playing then still counts', () => {
    expect(creditFor(state({ video: clip, visible: false }), 0, 1000)).toBeNull()
    expect(creditFor(state({ video: clip, audio: episode, visible: false }), 0, 1000)).toEqual({ bucket: 'listen', ref: episode, ms: 1000 })
  })
  it('reads only in a visible tab, on a page that is content, until five seconds after the last sign of life', () => {
    expect(creditFor(state({ visible: false }), 0, 1000)).toBeNull()
    expect(creditFor(state({ page: null }), 0, 1000)).toBeNull()
    expect(creditFor(state({ lastActivityAt: null }), 0, 1000)).toBeNull()
    expect(creditFor(state({ lastActivityAt: 0 }), 0, 60_000)).toEqual({ bucket: 'read', ref: story, ms: ACTIVE_WINDOW_MS })
    expect(creditFor(state({ lastActivityAt: 0 }), 10_000, 20_000)).toBeNull()
    expect(creditFor(state({ lastActivityAt: 8_000 }), 10_000, 20_000)?.ms).toBe(3_000)
  })
  it('credits nothing for an empty or backwards stretch', () => {
    expect(creditFor(state(), 1000, 1000)).toBeNull()
    expect(creditFor(state({ audio: episode }), 2000, 1000)).toBeNull()
  })
})

describe('the ledger', () => {
  it('sends whole seconds and keeps the part of a second for the next event', () => {
    let ledger: Ledger = new Map()
    ledger = addCredit(ledger, { bucket: 'read', ref: story, ms: 2_600 })
    ledger = addCredit(ledger, { bucket: 'listen', ref: episode, ms: 999 })
    const first = drain(ledger)
    expect(first.events).toEqual([{ ...story, read_seconds: 2, listen_seconds: 0, watch_seconds: 0, max_scroll_pct: null }])
    const second = drain(addCredit(first.rest, { bucket: 'read', ref: story, ms: 400 }))
    expect(second.events).toEqual([{ ...story, read_seconds: 1, listen_seconds: 0, watch_seconds: 0, max_scroll_pct: null }])
    // The episode's 999 ms are still there, never rounded up or lost.
    const third = drain(addCredit(second.rest, { bucket: 'listen', ref: episode, ms: 1 }))
    expect(third.events).toEqual([{ ...episode, read_seconds: 0, listen_seconds: 1, watch_seconds: 0, max_scroll_pct: null }])
  })
  it('keeps the deepest scroll only, and sends it once when it changes', () => {
    let ledger: Ledger = noteScroll(new Map(), story, 0.42)
    ledger = noteScroll(ledger, story, 0.3)
    const first = drain(ledger)
    expect(first.events).toEqual([{ ...story, read_seconds: 0, listen_seconds: 0, watch_seconds: 0, max_scroll_pct: 42 }])
    expect(drain(first.rest).events).toEqual([])
    expect(drain(noteScroll(first.rest, story, 2)).events[0]?.max_scroll_pct).toBe(100)
  })
  it('makes a page view id that passes the id check', () => {
    const id = newViewId((n) => new Uint8Array(n).map((_, i) => i * 37))
    expect(id).toMatch(/^[A-Za-z0-9]{16}$/)
  })
})

function harness({ visible = true } = {}) {
  let now = 1_000_000
  let byte = 0
  const sent: (ContentAttentionEvent | PageAttentionEvent)[] = []
  const content = () => sent.filter((e): e is ContentAttentionEvent => e.name === 'content_attention')
  const clock = createAttentionClock({
    now: () => now,
    send: (e) => sent.push(e),
    random: (n) => new Uint8Array(n).map(() => byte++ % 256),
    path: '/2026-12-01/a-story',
    visible,
  })
  return {
    clock,
    sent,
    content,
    wait: (ms: number) => (now += ms),
    total: (field: 'read_seconds' | 'listen_seconds' | 'watch_seconds', ref: AttentionRef) => content().filter((e) => e.content_id === ref.content_id).reduce((n, e) => n + e[field], 0),
  }
}

describe('the clock', () => {
  it('counts reading while the reader is active, and stops when they go quiet', () => {
    const { clock, sent, wait, total } = harness()
    clock.setPage(story, '/2026-12-01/a-story')
    wait(3_000)
    clock.activity()
    wait(60_000)
    clock.flush()
    // 3 s before the scroll, then 5 s after it: the minute of quiet is not counted.
    expect(total('read_seconds', story)).toBe(8)
    expect(sent.every((e) => parseEvent(e) !== null)).toBe(true)
  })
  it('counts each second once, in one bucket, when audio plays while the reader reads another story', () => {
    const { clock, wait, total } = harness()
    clock.setPage(story, '/2026-12-01/a-story')
    clock.setAudio(episode)
    for (let i = 0; i < 20; i++) {
      wait(1_000)
      clock.activity()
    }
    clock.flush()
    expect(total('listen_seconds', episode)).toBe(20)
    expect(total('read_seconds', story)).toBe(0)
  })
  it('sends when the tab is hidden, and nothing more from a hidden tab with nothing playing', () => {
    const { clock, sent, wait } = harness()
    clock.setPage(story, '/2026-12-01/a-story')
    wait(4_000)
    clock.setVisible(false)
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ read_seconds: 4, max_scroll_pct: null })
    wait(10 * 60_000)
    clock.tick()
    clock.flush()
    expect(sent).toHaveLength(1)
  })
  it('sends about once a minute while audio plays, even in a hidden tab, and not before', () => {
    const { clock, sent, wait, total } = harness({ visible: false })
    clock.setAudio(episode)
    wait(PLAYING_FLUSH_MS - 5_000)
    clock.tick()
    expect(sent).toHaveLength(0)
    wait(5_000)
    clock.tick()
    expect(sent).toHaveLength(1)
    wait(PLAYING_FLUSH_MS)
    clock.tick()
    expect(sent).toHaveLength(2)
    expect(total('listen_seconds', episode)).toBe(120)
  })
  it('gives each page view its own id, and credits audio to the view it played through', () => {
    const { clock, sent, wait, content } = harness()
    clock.setPage(story, '/2026-12-01/a-story')
    clock.setAudio(episode)
    wait(10_000)
    clock.clearPage(story)
    clock.navigate('/')
    wait(10_000)
    clock.flush()
    expect(content().map((e) => [e.content_id, e.listen_seconds])).toEqual([
      ['902', 10],
      ['902', 10],
    ])
    expect(sent[0]!.view_id).not.toBe(sent[1]!.view_id)
  })
  it('starts a new view when a page names a new path before the layout does', () => {
    const { clock, wait, content } = harness()
    clock.setPage(story, '/2026-12-01/a-story')
    wait(2_000)
    const first = clock.viewId
    clock.clearPage(story)
    clock.setPage(episode, '/shows/x/2026-12-01/ep')
    expect(clock.viewId).not.toBe(first)
    clock.navigate('/shows/x/2026-12-01/ep')
    wait(2_000)
    clock.flush()
    expect(content().map((e) => [e.content_id, e.read_seconds])).toEqual([
      ['881', 2],
      ['902', 2],
    ])
  })
  it('counts watching only while the video plays in a visible tab', () => {
    const { clock, wait, total } = harness()
    clock.setPage(clip, '/video/a-clip')
    clock.setVideo(clip)
    wait(30_000)
    clock.setVisible(false)
    wait(30_000)
    clock.setVisible(true)
    clock.setVideo(null)
    wait(1_000)
    clock.flush()
    expect(total('watch_seconds', clip)).toBe(30)
    expect(total('read_seconds', clip)).toBe(1)
  })
})

describe('a page that is not content', () => {
  it('earns reading as page_attention, apart from content, with its scroll', () => {
    const { clock, sent, wait } = harness()
    clock.navigate('/')
    clock.setPage(home, '/')
    clock.scroll(0.4)
    wait(6_000)
    clock.flush()
    expect(sent).toEqual([{ name: 'page_attention', view_id: clock.viewId, page_id: '3', page_kind: 'home', read_seconds: 5, max_scroll_pct: 40 }])
    expect(sent.every((e) => parseEvent(e) !== null)).toBe(true)
  })
  it('never earns listening: audio started on the home page is credited to its story, and the page keeps only the seconds nothing played', () => {
    const { clock, sent, wait, total } = harness()
    clock.navigate('/')
    clock.setPage(home, '/')
    wait(3_000)
    clock.activity()
    clock.setAudio(episode)
    wait(30_000)
    clock.flush()
    expect(total('listen_seconds', episode)).toBe(30)
    expect(sent.filter((e) => e.name === 'page_attention').map((e) => e.read_seconds)).toEqual([3])
  })
  it('keeps a page and a story with the same id apart, and moving from one to the other is a new view', () => {
    const { clock, sent, wait } = harness()
    const section: PageAttentionRef = { page_id: '881', page_kind: 'section' }
    clock.navigate('/local-news')
    clock.setPage(section, '/local-news')
    wait(2_000)
    clock.clearPage(section)
    clock.setPage(story, '/2026-12-01/a-story')
    wait(2_000)
    clock.flush()
    expect(sent.map((e) => [e.name, e.read_seconds])).toEqual([
      ['page_attention', 2],
      ['content_attention', 2],
    ])
  })
  it('is a reading credit only, never a listening or watching one', () => {
    expect(creditFor(state({ page: home }), 0, 1000)).toEqual({ bucket: 'read', ref: home, ms: 1000 })
    expect(drain(addCredit(new Map(), { bucket: 'read', ref: home, ms: 2500 })).events).toEqual([{ page_id: '3', page_kind: 'home', read_seconds: 2, max_scroll_pct: 0 }])
  })
})

describe('what a track belongs to', () => {
  it('is an episode for a show\'s audio, else a story, and nothing without an id', () => {
    expect(storyTrackContent({ id: 9, format: 'audio', production: { id: 4 } })).toEqual({ content_id: '9', content_kind: 'episode' })
    expect(storyTrackContent({ id: 9, format: 'audio' })).toEqual({ content_id: '9', content_kind: 'story' })
    expect(storyTrackContent({ format: 'audio' })).toBeNull()
    expect(storyTrackContent(null)).toBeNull()
  })
  it('reads a List entry\'s story from its id, and nothing for a show or an artist', () => {
    expect(listItemTrackContent('post-17')).toEqual({ content_id: '17', content_kind: 'story' })
    expect(listItemTrackContent('show-3')).toBeNull()
    expect(listItemTrackContent('artist-3')).toBeNull()
  })
})
