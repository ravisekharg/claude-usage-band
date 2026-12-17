# usage-band

A Claude Code mod that adds a band above the prompt showing how much of your plan you've used, and how full the conversation's context is:

![The usage band: 5-hour and weekly usage bars with reset countdowns, and context fill, in the default line style and the blocks style](docs/preview.png)

- **5h** and **Week**: your plan's 5-hour and weekly usage limits, with a countdown to each reset.
- **Ctx**: how full the current conversation's context window is, as a percentage and in tokens.
- Bars turn amber and then red as they fill. The band works in the terminal, the desktop app, VS Code and mobile.

The figures come from Claude Code itself and update after each reply. On an API key (no subscription) there are no plan limits, so only **Ctx** shows.

## Install

At the prompt of a Claude Code session in a terminal:

```
/plugin install usage-band --marketplace ravisekharg/claude-usage-band
```

Answer `y` to add the marketplace, then pick a scope (user scope loads it in every session).

From a shell:

```bash
claude plugin install usage-band --marketplace ravisekharg/claude-usage-band
```

In the Claude desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `ravisekharg/claude-usage-band`, then **Add plugin**.

## Settings

| Setting | Default | What it does |
|---|---|---|
| `showFiveHour` | `true` | Show the 5-hour limit |
| `showWeek` | `true` | Show the weekly limit |
| `showContext` | `true` | Show context fill |
| `barLength` | `8` | Bar length in characters (3 to 30) |
| `barStyle` | `line` | `line` draws `━━──`, `blocks` draws `██░░` |
| `warnAt` | `60` | A bar turns amber from this percentage |
| `dangerAt` | `85` | A bar turns red from this percentage |

Set them interactively in a terminal session with `/plugin configure usage-band@claude-usage-band`, or from a shell:

```bash
echo '{"barLength": 12, "barStyle": "blocks", "showWeek": false}' | claude plugin configure usage-band@claude-usage-band --values-stdin
```

Changes apply in the next new session.

## Hide or remove

Collapse the band with the `[-]` beside it (or `ctrl+x ctrl+a` in the terminal). To turn it off or remove it:

```bash
claude plugin disable usage-band@claude-usage-band
```

```bash
claude plugin uninstall usage-band@claude-usage-band
```

## Develop

```bash
claude plugin validate .
```

```bash
claude plugin test .
```

## License

MIT
