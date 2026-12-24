# Privacy

microsoft-365-helper is a small piece of code that runs inside Claude Code on your machine. It has no server, analytics or
tracking, and its author receives no data from it.

## What it reads

Claude Code shows it each tool call Claude makes. It checks the tool's name, and for Teams messages it reads the message
body. It passes every other call along unchanged.

## What it changes

The body of the Teams messages Claude sends: it adds the tag and the formatting. It saves nothing.

## Where data goes

The plugin makes no network requests. The message goes to Microsoft Teams through the Microsoft 365 connector, as it would
without this plugin. Claude Code itself sends your conversation to Anthropic or whichever model provider you have set up.
See [Claude Code's data usage page](https://code.claude.com/docs/en/data-usage).

## Questions

Open an issue at https://github.com/Brendan-Black/microsoft-365-helper/issues. Issues are public, so leave out anything private.
