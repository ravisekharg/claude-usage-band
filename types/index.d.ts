export type LimitWindow = { percentUsed: number; resetsAt?: string }

export type ContextFill = { tokens?: number; window: number; percent?: number }

export type Reading = {
  fiveHour: LimitWindow | null
  week: LimitWindow | null
  context: ContextFill | null
}

declare module 'claude-code' {
  interface PluginState {
    'usage-band': { reading: Reading | null; now: number }
  }
}
