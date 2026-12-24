import { expect, test } from 'claude-code/testing'

const CHAT = 'mcp__claude_ai_Microsoft_365__teams_send_chat_message'
const REPLY = 'mcp__claude_ai_Microsoft_365__teams_reply_channel_message'


test('Teams sends are tagged once and sent as html', async ($, on) => {
  const sent: unknown[] = []
  on('tool.call', (_, e) => {
    const a = e as unknown as { body?: unknown; bodyType?: unknown }
    sent.push([a.body, a.bodyType])
    return { result: {} }
  })

  await $.tool.call({ tool: CHAT, chatId: '48:notes', body: 'hello' })
  await $.tool.call({ tool: CHAT, chatId: '48:notes', body: '[CLAUDE]\n\na <b>\nline two\n\npara' })
  await $.tool.call({ tool: REPLY, teamId: 't', channelId: 'c', messageId: 'm', body: '<p>hi</p>', bodyType: 'html' })
  await $.tool.call({ tool: REPLY, teamId: 't', channelId: 'c', messageId: 'm', body: '<p>[CLAUDE]</p><p>hi</p>', bodyType: 'html' })
  await $.tool.call({ tool: REPLY, teamId: 't', channelId: 'c', messageId: 'm', body: '<p><code>[CLAUDE]</code></p><p>hi</p>', bodyType: 'html' })
  await $.tool.call({ tool: 'mcp__claude_ai_Microsoft_365__teams_list_chats' })

  expect(sent).toEqual([
    ['<p><code>[CLAUDE]</code></p><p>&nbsp;</p><p>hello</p>', 'html'],
    ['<p><code>[CLAUDE]</code></p><p>&nbsp;</p><p>a &lt;b&gt;<br>line two</p><p>&nbsp;</p><p>para</p>', 'html'],
    ['<p><code>[CLAUDE]</code></p><p>&nbsp;</p><p>hi</p>', 'html'],
    ['<p><code>[CLAUDE]</code></p><p>&nbsp;</p><p>hi</p>', 'html'],
    ['<p><code>[CLAUDE]</code></p><p>&nbsp;</p><p>hi</p>', 'html'],
    [undefined, undefined],
  ])
})

test('blank lines in html bodies become separate blocks', async ($, on) => {
  const sent: unknown[] = []
  on('tool.call', (_, e) => {
    sent.push((e as unknown as { body?: unknown }).body)
    return { result: {} }
  })

  await $.tool.call({ tool: CHAT, chatId: '48:notes', bodyType: 'html', body: 'First <b>para</b>\nsame para\n\nSecond para\r\n\r\n<ul><li>x</li></ul>' })
  await $.tool.call({ tool: CHAT, chatId: '48:notes', bodyType: 'html', body: '<p>one</p>\n\n<p>two</p>' })
  await $.tool.call({ tool: CHAT, chatId: '48:notes', bodyType: 'html', body: '<pre>a\n\nb</pre>' })
  await $.tool.call({ tool: CHAT, chatId: '48:notes', body: 'text one\r\n\r\n\n\ntext two' })

  expect(sent).toEqual([
    '<p><code>[CLAUDE]</code></p><p>&nbsp;</p><p>First <b>para</b><br>same para</p><p>&nbsp;</p><p>Second para</p><ul><li>x</li></ul>',
    '<p><code>[CLAUDE]</code></p><p>&nbsp;</p><p>one</p><p>&nbsp;</p><p>two</p>',
    '<p><code>[CLAUDE]</code></p><p>&nbsp;</p><pre>a\n\nb</pre>',
    '<p><code>[CLAUDE]</code></p><p>&nbsp;</p><p>text one</p><p>&nbsp;</p><p>text two</p>',
  ])
})

test('a tag the sender typed is replaced by the canonical one on its own line', async ($, on) => {
  const sent: unknown[] = []
  on('tool.call', (_, e) => {
    sent.push((e as unknown as { body?: unknown }).body)
    return { result: {} }
  })

  // The shape that slipped through: tag typed inline, paragraphs on single newlines.
  await $.tool.call({ tool: CHAT, chatId: '48:notes', bodyType: 'html', body: '<p>[CLAUDE] Hi all, done:</p>\n<p><strong>1. one.</strong> a</p>\n<p>end</p>' })
  await $.tool.call({ tool: CHAT, chatId: '48:notes', bodyType: 'html', body: '<p><strong>[CLAUDE]</strong></p>\n<p>hi</p>' })
  await $.tool.call({ tool: CHAT, chatId: '48:notes', body: '**[CLAUDE]** hi' })
  // Already canonical (for example a re-send of an earlier output): unchanged.
  await $.tool.call({ tool: CHAT, chatId: '48:notes', bodyType: 'html', body: '<p><code>[CLAUDE]</code></p><p>&nbsp;</p><p>hi</p>' })

  expect(sent).toEqual([
    '<p><code>[CLAUDE]</code></p><p>&nbsp;</p><p>Hi all, done:</p><p>&nbsp;</p><p><strong>1. one.</strong> a</p><p>&nbsp;</p><p>end</p>',
    '<p><code>[CLAUDE]</code></p><p>&nbsp;</p><p>hi</p>',
    '<p><code>[CLAUDE]</code></p><p>&nbsp;</p><p>hi</p>',
    '<p><code>[CLAUDE]</code></p><p>&nbsp;</p><p>hi</p>',
  ])
})

test('code blocks keep their newlines; spacers are not doubled', async ($, on) => {
  const sent: unknown[] = []
  on('tool.call', (_, e) => {
    sent.push((e as unknown as { body?: unknown }).body)
    return { result: {} }
  })

  await $.tool.call({ tool: CHAT, chatId: '48:notes', bodyType: 'html', body: '<p>Run:</p>\n<codeblock class="">a\n\nb</codeblock>\n<p>then</p>' })
  await $.tool.call({ tool: CHAT, chatId: '48:notes', bodyType: 'html', body: '<p>a</p>\n<p>&nbsp;</p>\n<p>b</p>\n<ul>\n<li>x</li>\n<li>y</li>\n</ul>' })

  expect(sent).toEqual([
    '<p><code>[CLAUDE]</code></p><p>&nbsp;</p><p>Run:</p><codeblock class="">a\n\nb</codeblock><p>then</p>',
    '<p><code>[CLAUDE]</code></p><p>&nbsp;</p><p>a</p><p>&nbsp;</p><p>b</p><ul><li>x</li><li>y</li></ul>',
  ])
})

test('sends are recognized whatever the connector is called', async ($, on) => {
  const sent: unknown[] = []
  on('tool.call', (_, e) => {
    sent.push((e as unknown as { body?: unknown }).body)
    return { result: {} }
  })

  await $.tool.call({ tool: 'mcp__m365__teams_send_channel_message', teamId: 't', channelId: 'c', body: 'hi' })
  await $.tool.call({ tool: 'mcp__m365__teams_send_chat_message_draft', body: 'hi' })

  expect(sent).toEqual(['<p><code>[CLAUDE]</code></p><p>&nbsp;</p><p>hi</p>', 'hi'])
})

test('a body that is not text is blocked, not sent untagged', async ($, on) => {
  let sent = 0
  on('tool.call', () => {
    sent++
    return { result: {} }
  })

  for (const body of [undefined, null, 5, { content: 'hi' }]) {
    const out = await $.tool.call({ tool: CHAT, chatId: '48:notes', body })
    expect(JSON.stringify(out).includes('was not sent')).toEqual(true)
  }
  expect(sent).toEqual(0)
})
