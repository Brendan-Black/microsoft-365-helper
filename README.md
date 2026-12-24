# microsoft-365-helper

A Claude Code plugin that tags every Microsoft Teams message Claude sends, so the people reading it know who wrote it.

When Claude sends a Teams message for you, it goes out under your name. With this plugin, each one starts with a
`[CLAUDE]` tag on its own line. The tag is added by code, not by asking Claude to remember it.

## Install

In Claude Code:

```
/plugin install microsoft-365-helper --marketplace Brendan-Black/claude-plugins
```

Then start a new session. You also need the Microsoft 365 connector on your Claude account; without it, the plugin does
nothing.

Install it at user scope and it covers every folder you open. There is nothing to configure.

## What it does

- **Tags** chat messages, channel messages and channel replies. If Claude typed a `[CLAUDE]` tag itself, it is replaced,
  not doubled.
- **Formats** the message for Teams. Markdown (bold, italics, code, links, headings, lists, quotes and tables) becomes
  HTML with sensible spacing.
- **Blocks** the message if it can't be tagged, and tells Claude why.

## What it changes

It changes the input of three of the connector's tools before they run:

- `teams_send_chat_message`
- `teams_send_channel_message`
- `teams_reply_channel_message`

In each, `body` gets the tag and the formatting, and `bodyType` is set to `html`. Every other tool call passes through
unchanged.

## What it doesn't do

- It doesn't ask you before sending. Claude Code's own permission settings do that.
- It covers messages sent through the connector's Teams tools. Emails, and messages sent any other way, such as a script
  or a webhook, are not tagged.
- It works only where the plugin is installed and running, which doesn't include Claude's web or phone apps.

## Privacy

It runs on your machine, stores nothing and makes no network requests of its own. See [PRIVACY.md](PRIVACY.md).

## Development

Each rule is one file under `hooks/rules/`, called from `hooks/register.ts`. To add one:

1. Create `hooks/rules/<rule>.ts` exporting a `Register`. Give it its own `.catch` if a failure must not let the action
   through.
2. Import it in `hooks/register.ts` and call it directly. The loader rejects calls through a variable, such as a loop over
   a list.
3. Add tests under `hooks/`, then run `claude plugin test .` and `claude plugin validate .`

`tsconfig.json` extends editor types that Claude Code generates in `.claude-plugin/types/`. They are not committed.

## License

Public domain, under the [Unlicense](LICENSE). Copy it, change it, share it; no credit needed.

Not affiliated with Microsoft or Anthropic.
