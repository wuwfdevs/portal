import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

import { DateRangeMenu } from './DateRangeMenu'

// The menu's choices are a draft until Apply. A cancelled draft must never be applied later, and the draft follows the address.

afterEach(() => {
  cleanup()
  push.mockClear()
})

const menu = (params: Record<string, string>) =>
  React.createElement(DateRangeMenu, { base: '/admin/analytics', params, today: '2026-12-03', earliest: null, label: 'Last 28 days', compareLabel: null })
const pushed = () => new URLSearchParams(String(push.mock.calls.at(-1)?.[0]).split('?')[1] ?? '')
const openMenu = () => fireEvent.click(screen.getByRole('button', { name: /Last 28 days/ }))

describe('DateRangeMenu: a cancelled choice is not applied later', () => {
  it('reopening after Cancel starts from the range in the address', () => {
    render(menu({ range: '28d' }))
    openMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Last 7 days' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    openMenu()
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'last_year' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    expect(pushed().get('range')).toBe('28d')
    expect(pushed().get('compare')).toBe('last_year')
  })

  it('reopening after Escape does the same, and a cancelled comparison is dropped too', () => {
    render(menu({ range: '28d' }))
    openMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Last 90 days' }))
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'none' } })
    fireEvent.keyDown(document, { key: 'Escape' })
    openMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    expect(pushed().get('range')).toBe('28d')
    expect(pushed().get('compare')).toBeNull()
  })

  it('follows the address when it changes (back and forward) without a remount', () => {
    const { rerender } = render(menu({ range: '28d' }))
    rerender(menu({ range: '7d' }))
    openMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    expect(pushed().get('range')).toBe('7d')
  })
})
