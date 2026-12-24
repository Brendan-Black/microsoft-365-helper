// Turns a message body into HTML that Teams renders with sane spacing. What Teams does, as seen in
// its web client (December 2026):
// - Adjacent <p>, headings and tables have no gap between them: a gap has to be an empty paragraph.
// - Lists have their own margins, and Teams puts an empty paragraph on each side of a <pre>.
// - Whitespace between the tags of a list or table is turned into stray paragraphs and <br>s.
// - The connector strips <blockquote>, so a quote has to be styled some other way.

export const SPACER = '<p>&nbsp;</p>'

export const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const lf = (s: string) => s.replace(/\r\n?/g, '\n')
const br = (s: string) => s.trim().replace(/[ \t]*\n[ \t]*/g, '<br>')

// ---- Spacing ----

const kind = (block: string) => (/^<([a-z][a-z0-9]*)/i.exec(block)?.[1] ?? '').toLowerCase()
const ownMargins = (k: string) => /^(?:ul|ol|pre|codeblock)$/.test(k)
const isHeading = (block: string) =>
  /^h[1-6]$/.test(kind(block)) || /^<p><strong>(?:(?!<\/strong>).)*<\/strong><\/p>$/i.test(block)
const isSpacer = (block: string) => /^<p>(?:\s|&nbsp;|\u00a0|<br\s*\/?>)*<\/p>$/i.test(block)

export const joinBlocks = (blocks: string[]) =>
  blocks
    .filter(b => b && !isSpacer(b))
    .reduce((out, b, i, all) => {
      const prev = all[i - 1]
      if (prev === undefined) return b
      const tight = isHeading(prev) || ownMargins(kind(prev)) || ownMargins(kind(b))
      return out + (tight ? '' : SPACER) + b
    }, '')

const quote = (inner: string) => `<p><em>${inner}</em></p>`

// ---- HTML bodies ----

const BLOCK_TAG = /<(\/?)(p|div|ul|ol|table|h[1-6]|blockquote|pre|codeblock|hr)(?=[\s>/])[^>]*>/gi

const looseText = (s: string) => s.split(/\n\s*\n/).map(br).filter(Boolean).map(c => `<p>${c}</p>`)

const blockHtml = (name: string, inner: string, raw: string): string[] => {
  switch (name) {
    case 'pre':
    case 'codeblock':
      return [raw]
    case 'div':
      return splitBlocks(inner)
    case 'blockquote':
      return splitBlocks(inner).map(b => (/^<p>[\s\S]*<\/p>$/i.test(b) ? quote(b.slice(3, -4)) : b))
    case 'ul':
    case 'ol':
    case 'table':
      // Newlines next to a tag are layout; any other newline is a space, as in HTML.
      return [raw.replace(/>\s*\n\s*/g, '>').replace(/\s*\n\s*</g, '<').replace(/\s*\n\s*/g, ' ')]
    default:
      return [raw.replace(/>\s*\n\s*/g, '>').replace(/\s*\n\s*(?=<\/)/g, '').replace(/\n/g, '<br>')]
  }
}

// The top-level blocks of an HTML fragment. Text outside any block becomes paragraphs.
function splitBlocks(html: string): string[] {
  const blocks: string[] = []
  let pos = 0
  while (pos < html.length) {
    BLOCK_TAG.lastIndex = pos
    const open = BLOCK_TAG.exec(html)
    if (!open) break
    blocks.push(...looseText(html.slice(pos, open.index)))
    const bodyStart = open.index + open[0].length
    const name = open[2]!.toLowerCase()
    pos = bodyStart
    if (open[1]) continue // A closing tag with no opening one: drop it.
    if (name === 'hr') {
      blocks.push(open[0])
      continue
    }
    const same = new RegExp(`<(/?)${name}(?=[\\s>/])[^>]*>`, 'gi')
    same.lastIndex = bodyStart
    let depth = 1
    let close: RegExpExecArray | null = null
    while (depth > 0 && (close = same.exec(html))) depth += close[1] ? -1 : 1
    // Never closed: send the rest as written, since guessing could lose text.
    if (!close) return [...blocks, html.slice(open.index)]
    pos = same.lastIndex
    blocks.push(...blockHtml(name, html.slice(bodyStart, close.index), html.slice(open.index, pos)))
  }
  return [...blocks, ...looseText(html.slice(pos))]
}

// A tag can itself be wrapped over lines; those newlines are never content.
const unwrapTags = (html: string) => html.replace(/<[a-z][^<>]*>/gi, t => t.replace(/\s*\n\s*/g, ' '))

export const formatHtml = (html: string) => joinBlocks(splitBlocks(unwrapTags(lf(html))))

// ---- Text bodies: the Markdown that models write ----

const LINK = /\[([^\]\n]+)\]\(((?:https?:\/\/|mailto:)[^\s()]*(?:\([^\s()]*\)[^\s()]*)*)\)/g

// Works on text that is already escaped. Code and links are set aside as they are found, so
// nothing inside them is read as emphasis. A single underscore is never emphasis: it is far more
// often part of an identifier.
export const inline = (text: string) => {
  const kept: string[] = []
  const keep = (html: string) => `\u0000${kept.push(html) - 1}\u0000`
  const emphasis = (s: string) =>
    s
      .replace(/\*\*(?=\S)([^\n]+?)(?<=\S)\*\*/g, '<strong>$1</strong>')
      .replace(/~~(?=\S)([^\n]+?)(?<=\S)~~/g, '<s>$1</s>')
      .replace(/(?<![\w*])\*(?=[^\s*])([^*\n]+?)(?<=[^\s*])\*(?![\w*])/g, '<em>$1</em>')
  const marked = emphasis(
    escape(text.replace(/\u0000/g, ''))
      .replace(/(?<!`)(`+)(?!`)([^\n]*?[^`\n])\1(?!`)/g, (_, _ticks, code: string) => keep(`<code>${code.trim()}</code>`))
      .replace(LINK, (_, label: string, url: string) => keep(`<a href="${url}">${emphasis(label)}</a>`)),
  )
  const restore = (s: string): string => s.replace(/\u0000(\d+)\u0000/g, (_, i) => restore(kept[Number(i)]!))
  return restore(marked)
}

const FENCE = /^\s*(`{3,}|~{3,})[^`]*$/
const HEADING = /^#{1,6}\s+(.+?)\s*#*$/
const ITEM = /^(\s*)(?:([-*+])|(\d{1,3})[.)])\s+(.*)$/
const QUOTE = /^\s*>\s?(.*)$/
const TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/

const indentOf = (line: string) => /^\s*/.exec(line)![0].replace(/\t/g, '    ').length

type Item = { indent: number; ordered: boolean; number: number; lines: string[] }

// An item with the more deeply indented items that follow it.
type Entry = { item: Item; children: Item[] }

const entriesOf = (items: Item[]): Entry[] => {
  const base = items[0]!.indent
  const entries: Entry[] = []
  let i = 0
  while (i < items.length) {
    const item = items[i++]!
    const children: Item[] = []
    while (i < items.length && items[i]!.indent > base) children.push(items[i++]!)
    entries.push({ item, children })
  }
  return entries
}

// Teams numbers a list 1, 2, 3 whatever was written. That suits 1, 2, 3 and the all-1s shorthand;
// any other numbering is content ("see step 5") and has to stay as typed.
const keepsNumbers = (entries: Entry[]) =>
  entries.every(e => e.item.ordered) &&
  !entries.every((e, n) => e.item.number === n + 1) &&
  !entries.every(e => e.item.number === 1)

const itemHtml = (item: Item) => item.lines.map(inline).join('<br>')

const renderNested = (items: Item[]): string => {
  const entries = entriesOf(items)
  return keepsNumbers(entries)
    ? entries.map(e => `<br>${e.item.number}. ${itemHtml(e.item)}${e.children.length ? renderNested(e.children) : ''}`).join('')
    : listHtml(entries)
}

const listHtml = (entries: Entry[]): string => {
  const tag = entries[0]!.item.ordered ? 'ol' : 'ul'
  const li = (e: Entry) => `<li>${itemHtml(e.item)}${e.children.length ? renderNested(e.children) : ''}</li>`
  return `<${tag}>${entries.map(li).join('')}</${tag}>`
}

// The blocks for a whole list: one list, or paragraphs when its own numbers have to be kept.
const renderList = (items: Item[]): string[] => {
  const entries = entriesOf(items)
  if (!keepsNumbers(entries)) return [listHtml(entries)]
  const blocks: string[] = []
  let lines: string[] = []
  const flush = () => {
    if (lines.length) blocks.push(`<p>${lines.join('<br>')}</p>`)
    lines = []
  }
  for (const { item, children } of entries) {
    lines.push(`${item.number}. ${itemHtml(item)}`)
    if (children.length) {
      flush()
      blocks.push(...renderList(children))
    }
  }
  flush()
  return blocks
}

const cells = (row: string) =>
  row.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => inline(c.trim().replace(/\\\|/g, '|')))
const tableRow = (row: string, tag: string) =>
  `<tr>${cells(row).map(c => `<${tag}>${c}</${tag}>`).join('')}</tr>`

export const formatText = (text: string) => {
  const lines = lf(text).split('\n')
  const blocks: string[] = []
  let para: string[] = []
  const flush = () => {
    if (para.length) blocks.push(`<p>${para.map(l => inline(l.trim())).join('<br>')}</p>`)
    para = []
  }
  // A list starts only at a bullet or at 1. Teams restarts numbering, so "3. foo" on its own has
  // to stay as typed or it would be shown as 1.
  const startsList = (line: string) => {
    const m = ITEM.exec(line)
    return !!m && (!!m[2] || Number(m[3]) === 1)
  }

  let i = 0
  while (i < lines.length) {
    const line = lines[i]!
    const fence = FENCE.exec(line)
    if (fence) {
      const isEnd = (l: string) => l.trim().startsWith(fence[1]!) && /^(`+|~+)$/.test(l.trim())
      const end = lines.findIndex((l, n) => n > i && isEnd(l))
      if (end > 0) {
        flush()
        blocks.push(`<pre>${escape(lines.slice(i + 1, end).join('\n'))}</pre>`)
        i = end + 1
        continue
      }
    }
    if (!line.trim()) {
      flush()
      i++
      continue
    }
    const heading = HEADING.exec(line)
    if (heading) {
      flush()
      blocks.push(`<p><strong>${inline(heading[1]!.replace(/\*\*/g, ''))}</strong></p>`)
      i++
      continue
    }
    if (QUOTE.test(line)) {
      flush()
      const quoted: string[] = []
      while (i < lines.length && QUOTE.test(lines[i]!)) quoted.push(QUOTE.exec(lines[i++]!)![1]!)
      blocks.push(quote(quoted.map(inline).join('<br>')))
      continue
    }
    if (line.includes('|') && lines[i + 1]?.includes('|') && TABLE_RULE.test(lines[i + 1]!)) {
      flush()
      let html = tableRow(line, 'th')
      i += 2
      while (i < lines.length && lines[i]!.trim() && lines[i]!.includes('|')) html += tableRow(lines[i++]!, 'td')
      blocks.push(`<table>${html}</table>`)
      continue
    }
    if (startsList(line)) {
      flush()
      const items: Item[] = []
      const base = indentOf(line)
      while (i < lines.length) {
        const cur = lines[i]!
        const m = ITEM.exec(cur)
        const last = items[items.length - 1]
        if (m) {
          const indent = indentOf(cur)
          // Back at the outer level with the other kind of marker: a new list.
          if (last && indent <= base && !!m[3] !== items[0]!.ordered) break
          items.push({ indent: Math.max(indent, base), ordered: !!m[3], number: Number(m[3]), lines: [m[4]!] })
          i++
        } else if (!cur.trim()) {
          // A blank line ends the list unless another item of it follows.
          let next = i
          while (next < lines.length && !lines[next]!.trim()) next++
          const after = ITEM.exec(lines[next] ?? '')
          if (!after || (indentOf(lines[next]!) <= base && !!after[3] !== items[0]!.ordered)) break
          i = next
        } else if (last && indentOf(cur) > last.indent && !FENCE.test(cur)) {
          last.lines.push(cur.trim())
          i++
        } else break
      }
      blocks.push(...renderList(items))
      continue
    }
    para.push(line)
    i++
  }
  flush()
  return joinBlocks(blocks)
}
