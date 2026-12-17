import { atom, read, update } from 'claude-code'
import type { PluginOptions, Register, SessionContextUsage, SessionRateLimit } from 'claude-code'

import type { ContextFill, LimitWindow, Reading } from '../types'

// Change the tag when Reading's fields change: it declines what an earlier
// version stored, which outlives a reload.
const reading = atom({ plugin: 'usage-band', key: 'reading' } as const, null, {
  shape: 'reading-1',
})
const now = atom({ plugin: 'usage-band', key: 'now' } as const, 0)

const TICK_MS = 30_000

type Settings = {
  showFiveHour: boolean
  showWeek: boolean
  showContext: boolean
  barLength: number
  fill: string
  track: string
  warnAt: number
  dangerAt: number
}

const flag = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback)

const whole = (value: unknown, fallback: number, lo: number, hi: number) =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.max(lo, Math.min(hi, Math.round(value)))
    : fallback

const toSettings = (options: PluginOptions): Settings => {
  const isBlocks = options.barStyle === 'blocks'
  const warnAt = whole(options.warnAt, 60, 1, 100)

  return {
    showFiveHour: flag(options.showFiveHour, true),
    showWeek: flag(options.showWeek, true),
    showContext: flag(options.showContext, true),
    barLength: whole(options.barLength, 8, 3, 30),
    fill: isBlocks ? '█' : '━',
    track: isBlocks ? '░' : '─',
    warnAt,
    dangerAt: Math.max(warnAt, whole(options.dangerAt, 85, 1, 100)),
  }
}

const toWindow = (limits: readonly SessionRateLimit[], kind: string): LimitWindow | null => {
  const found = limits.find(one => one.kind === kind)

  return found ? { percentUsed: found.percentUsed, resetsAt: found.resetsAt } : null
}

const toReading = (limits: readonly SessionRateLimit[], context: SessionContextUsage): Reading => ({
  fiveHour: toWindow(limits, 'five_hour'),
  week: toWindow(limits, 'seven_day'),
  context: { tokens: context.tokens, window: context.window, percent: context.percent },
})

const clampPct = (pct: number) => Math.max(0, Math.min(100, pct))


const shortPct = (pct: number) => `${Math.round(pct)}%`

const shortTokens = (n: number) => {
  if (n >= 1_000_000) {
    const m = n / 1_000_000

    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`
  }

  if (n >= 1_000) {
    return `${Math.round(n / 1_000)}k`
  }

  return `${n}`
}

const untilReset = (resetsAt: string | undefined, at: number) => {
  if (!resetsAt || at === 0) {
    return null
  }

  const left = Date.parse(resetsAt) - at

  if (!Number.isFinite(left)) {
    return null
  }

  if (left <= 0) {
    return 'now'
  }

  const minutes = Math.floor(left / 60_000)
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const mins = minutes % 60

  if (days > 0) {
    return `${days}d ${hours}h`
  }

  if (hours > 0) {
    return `${hours}h ${mins}m`
  }

  return mins > 0 ? `${mins}m` : '<1m'
}

export const register: Register = (on, options) => {
  const settings = toSettings(options)
  const tone = (pct: number) =>
    pct >= settings.dangerAt ? 'error' : pct >= settings.warnAt ? 'warning' : 'success'

  on('session.start', async ($, e, next) => {
    const first = await $.session.usage()
    await update($, reading, () => toReading(first.rateLimits, first.context))
    const at = await $.clock.now()
    await update($, now, () => at)

    $.clock.every(TICK_MS, async () => {
      const tick = await $.clock.now()
      await update($, now, () => tick)
    })

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await update($, reading, () => toReading(e.rateLimits, e.context))

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const current = await read($, reading)

    const isEmpty =
      current === null ||
      ((!settings.showFiveHour || current.fiveHour === null) &&
        (!settings.showWeek || current.week === null) &&
        (!settings.showContext || current.context === null))

    if (e.props.hasSurvey || current === null || isEmpty) {
      return next(e)
    }

    const at = await read($, now)
    const { Box, Text } = $.ui.resolve(e)

    const bar = (pct: number) => {
      const filled = Math.round((clampPct(pct) / 100) * settings.barLength)

      return (
        <Box flexDirection="row">
          <Text mono color={tone(pct)}>
            {settings.fill.repeat(filled)}
          </Text>
          <Text mono dimColor>
            {settings.track.repeat(settings.barLength - filled)}
          </Text>
        </Box>
      )
    }

    const limit = (label: string, w: LimitWindow) => {
      const reset = untilReset(w.resetsAt, at)

      return (
        <Box flexDirection="row" columnGap={1}>
          <Text dimColor>{label}</Text>
          {bar(w.percentUsed)}
          <Text weight="semibold">{shortPct(w.percentUsed)}</Text>
          {reset !== null && <Text dimColor>↻ {reset}</Text>}
        </Box>
      )
    }

    const context = (c: ContextFill) => (
      <Box flexDirection="row" columnGap={1}>
        <Text dimColor>Ctx</Text>
        {bar(c.percent ?? 0)}
        <Text weight="semibold">{c.percent === undefined ? '—' : shortPct(c.percent)}</Text>
        <Text dimColor>
          {c.tokens === undefined ? '—' : shortTokens(c.tokens)}/{shortTokens(c.window)}
        </Text>
      </Box>
    )

    return (
      <Box flexDirection="row" flexWrap="wrap" columnGap={3}>
        {settings.showFiveHour && current.fiveHour !== null && limit('5h', current.fiveHour)}
        {settings.showWeek && current.week !== null && limit('Week', current.week)}
        {settings.showContext && current.context !== null && context(current.context)}
      </Box>
    )
  })
}
