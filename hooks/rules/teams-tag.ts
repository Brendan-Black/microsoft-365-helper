import type { Register } from 'claude-code'
import { formatHtml, formatText, SPACER } from './teams-format'

// Matched on the tool's own name, whatever the connector is called: that part differs between setups,
// and a send that isn't recognized would go out untagged.
const SEND_TOOL = /^mcp__.+__teams_(?:send_chat|send_channel|reply_channel)_message$/

// Inline code, as backticks give in the Teams composer, so it stands out. The spacer puts the tag
// on a line of its own above the message.
const TAG = `<p><code>[CLAUDE]</code></p>${SPACER}`
// A tag the sender typed itself, in any of the shapes models write it: plain, inline code,
// bold, alone in its paragraph or leading the first sentence. It is removed and the canonical
// TAG put back, so every message carries the same tag on its own line however it was written.
const LEAD_HTML_TAG = /^\s*<p>\s*(?:<(code|strong|b)>\s*)?\[CLAUDE\]\s*(?:<\/\1>)?\s*/i
const TEXT_TAG = /^\s*(?:\*\*|`)?\[CLAUDE\](?:\*\*|`)?\s*/i

const untagHtml = (html: string) => {
  const m = LEAD_HTML_TAG.exec(html)
  if (!m) return html
  const rest = html.slice(m[0].length)
  // Tag alone in its paragraph: drop that paragraph and the spacer after it, if any.
  return /^<\/p>/i.test(rest)
    ? rest.replace(/^<\/p>\s*(?:<p>\s*(?:&nbsp;|\u00a0)?\s*<\/p>\s*)?/i, '')
    : `<p>${rest}`
}

export const tag = (body: string, bodyType: unknown) =>
  bodyType === 'html'
    ? `${TAG}${formatHtml(untagHtml(body))}`
    : `${TAG}${formatText(body.replace(TEXT_TAG, ''))}`

const isSend = (tool: string): boolean => SEND_TOOL.test(tool)

export const registerTeamsTag: Register = on => {
  on('tool.call', ($, e, next) => {
    const args = e as unknown as { body?: unknown; bodyType?: unknown }
    if (!isSend(e.tool)) return next(e)
    if (typeof args.body !== 'string')
      return { deny: `${$.plugin.name}: the message body is not text, so it could not be tagged and was not sent.` }
    return next({ ...e, body: tag(args.body, args.bodyType), bodyType: 'html' } as typeof e)
  }).catch(($, e, next) =>
    // Never let a message go out untagged because the hook itself broke.
    next.called || !isSend(e.tool) ? next(e) : { deny: `${$.plugin.name}: could not add the [CLAUDE] tag, so the message was not sent.` },
  )
}
