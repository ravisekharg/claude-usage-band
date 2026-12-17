import { expect, mock, test } from 'claude-code/testing'

const BAND = {
  plugin: 'usage-band',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 120,
    scroll: { offset: 0, bodyRows: 9 },
    view: {},
  },
} as const

const NOW = Date.parse('2026-12-17T10:00:00Z')
const hours = (h: number) => new Date(NOW + h * 3_600_000).toISOString()

const EMPTY = { startedAt: NOW, context: { window: 1_000_000 }, rateLimits: [] }

test('the band shows the 5h, weekly and context figures, on every surface', async ($, on) => {
  mock.clock(on, { now: NOW })
  on('session.usage', () => ({ value: EMPTY }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.measure', (_, e) => ({ changed: e.changed }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.session.measure({
    context: { tokens: 116_000, window: 1_000_000, percent: 12 },
    rateLimits: [
      { kind: 'five_hour', percentUsed: 6, resetsAt: hours(2 + 54 / 60) },
      { kind: 'seven_day', percentUsed: 7, resetsAt: hours(5 * 24 + 3) },
    ],
    changed: ['context', 'rateLimits'],
  })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect((await ui.find({ type: 'Text', text: /^6%$/ }))?.text).toBe('6%')
    expect((await ui.find({ type: 'Text', text: /↻ 2h/ }))?.text).toBe('↻ 2h 54m')
    expect((await ui.find({ type: 'Text', text: /↻ 5d/ }))?.text).toBe('↻ 5d 3h')
    expect((await ui.find({ type: 'Text', text: /^12%$/ }))?.text).toBe('12%')
    expect((await ui.find({ type: 'Text', text: /\/1M/ }))?.text).toBe('116k/1M')
    await ui.unmount()
  }
})

test('off a subscription only the context shows', async ($, on) => {
  mock.clock(on, { now: NOW })
  on('session.usage', () => ({ value: EMPTY }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })

  expect(await ui.find({ type: 'Text', text: /^5h$/ })).toBeUndefined()
  expect((await ui.find({ type: 'Text', text: /\/1M/ }))?.text).toBe('—/1M')
  await ui.unmount()
})

const MEASURE = {
  context: { tokens: 116_000, window: 1_000_000, percent: 12 },
  rateLimits: [
    { kind: 'five_hour', percentUsed: 50, resetsAt: hours(2) },
    { kind: 'seven_day', percentUsed: 7, resetsAt: hours(30) },
  ],
  changed: ['context', 'rateLimits'],
} as const

test(
  'settings hide the weekly limit and draw a 4-cell block bar',
  { options: { showWeek: false, barLength: 4, barStyle: 'blocks' } },
  async ($, on) => {
    mock.clock(on, { now: NOW })
    on('session.usage', () => ({ value: EMPTY }))
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('session.measure', (_, e) => ({ changed: e.changed }))

    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    await $.session.measure(MEASURE)

    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })

    expect(await ui.find({ type: 'Text', text: /^Week$/ })).toBeUndefined()
    expect((await ui.find({ type: 'Text', text: /^█+$/ }))?.text).toBe('██')
    expect((await ui.find({ type: 'Text', text: /^░+$/ }))?.text).toBe('░░')
    await ui.unmount()
  },
)

test(
  'with nothing left to show the band hands its row back',
  { options: { showContext: false } },
  async ($, on) => {
    on('session.usage', () => ({ value: EMPTY }))
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('ui.render', ($, e) => {
      const { Text } = $.ui.resolve(e)

      return <Text>engine</Text>
    })

    // Off a subscription with context hidden, nothing is left to show.
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })

    expect((await ui.find({ type: 'Text', text: /engine/ }))?.text).toBe('engine')
    expect(await ui.find({ type: 'Text', text: /\/1M/ })).toBeUndefined()
    await ui.unmount()
  },
)
