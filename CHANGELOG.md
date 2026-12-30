# Changelog

## 1.0.2 (2026-12-30)

- **License:** MIT, instead of the Unlicense. The code is the same as 1.0.1.

## 1.0.1 (2026-12-24)

- **README:** names the three Teams tools whose input the plugin changes, and how. The code is the same as 1.0.0.

## 1.0.0 (2026-12-24)

First public release.

- **Teams tag:** every Teams message Claude sends starts with a `[CLAUDE]` tag on its own line. A tag Claude typed itself
  is replaced, not doubled.
- **Any connection name:** the Teams tools are recognized whatever the Microsoft 365 connector is called in your setup.
- **Blocked when it can't be tagged:** a message whose body isn't text, or that the tagging code fails on, is not sent.
- **Formatting:** Markdown becomes HTML that Teams displays with sensible spacing.
- **List numbers:** a numbered list that skips numbers keeps the ones that were written.
