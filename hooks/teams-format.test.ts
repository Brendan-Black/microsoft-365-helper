import { expect, test } from 'claude-code/testing'
import { formatHtml, formatText } from './rules/teams-format'

const GAP = '<p>&nbsp;</p>'
const same = (cases: [input: string, output: string][], format: (s: string) => string) =>
  expect(cases.map(([input]) => format(input))).toEqual(cases.map(([, output]) => output))

test('html: spacing does not depend on newlines between the tags', () => {
  const tight = '<p>a</p><p>b</p><h3>H</h3><p>c</p><ul><li>x</li><li>y</li></ul><p>d</p><table><tr><td>1</td></tr></table><p>e</p>'
  const want = `<p>a</p>${GAP}<p>b</p>${GAP}<h3>H</h3><p>c</p><ul><li>x</li><li>y</li></ul><p>d</p>${GAP}<table><tr><td>1</td></tr></table>${GAP}<p>e</p>`
  same([[tight, want], [tight.replace(/></g, '>\n<'), want], [tight.replace(/></g, '>\r\n\r\n<'), want]], formatHtml)
  expect(formatHtml(want)).toEqual(want)
})

test('html: wrappers, quotes, loose text and broken markup keep their text', () => same([
  ['<div><p>a</p><p>b</p></div>', `<p>a</p>${GAP}<p>b</p>`],
  ['<div>plain</div>', '<p>plain</p>'],
  ['<blockquote><p>q1</p><p>q2</p></blockquote>', `<p><em>q1</em></p>${GAP}<p><em>q2</em></p>`],
  ['intro <b>x</b><ul><li>y</li></ul>outro', '<p>intro <b>x</b></p><ul><li>y</li></ul><p>outro</p>'],
  ['<ul><li>a<ul><li>b</li></ul></li></ul><p>c</p>', '<ul><li>a<ul><li>b</li></ul></li></ul><p>c</p>'],
  ['<p>a <a\n  href="https://x.y">l</a></p>', '<p>a <a href="https://x.y">l</a></p>'],
  ['<p>a</p><p>never closed', `<p>a</p>${GAP}<p>never closed`],
  ['a</p>b', `<p>a</p>${GAP}<p>b</p>`],
  ['<pre>  a\n\n  b</pre>', '<pre>  a\n\n  b</pre>'],
  ['', ''],
], formatHtml))

test('text: inline markdown', () => same([
  ['**b** and *i* and ~~s~~ and `c`', '<p><strong>b</strong> and <em>i</em> and <s>s</s> and <code>c</code></p>'],
  ['[a **b**](https://x.y/z?a=1&b=2)', '<p><a href="https://x.y/z?a=1&amp;b=2">a <strong>b</strong></a></p>'],
  ['[w](https://en.wikipedia.org/wiki/A_(b))', '<p><a href="https://en.wikipedia.org/wiki/A_(b)">w</a></p>'],
  ['**see [d](https://x.y)** `**raw** <i>`', '<p><strong>see <a href="https://x.y">d</a></strong> <code>**raw** &lt;i&gt;</code></p>'],
  ['**use `x`**', '<p><strong>use <code>x</code></strong></p>'],
], formatText))

test('text: things that only look like markdown are left alone', () => same([
  ['snake_case_name, __init__, 2 * 3 * 4, a*b*c, src/**/*.ts', '<p>snake_case_name, __init__, 2 * 3 * 4, a*b*c, src/**/*.ts</p>'],
  ['[x](javascript:alert) [CU-1] #123', '<p>[x](javascript:alert) [CU-1] #123</p>'],
  ['a -b\n-5 degrees', '<p>a -b<br>-5 degrees</p>'],
  ['3. third on its own', '<p>3. third on its own</p>'],
  ['a | b', '<p>a | b</p>'],
  ['```\nnever closed', '<p>```<br>never closed</p>'],
  ['x < y && z > "w"', '<p>x &lt; y &amp;&amp; z &gt; &quot;w&quot;</p>'],
], formatText))

test('text: blocks', () => same([
  ['# T\nbody', '<p><strong>T</strong></p><p>body</p>'],
  ['Todo:\n- a\n- b\n\nafter', '<p>Todo:</p><ul><li>a</li><li>b</li></ul><p>after</p>'],
  ['1. a\n\n2. b\n   more\n   - c\n3. d', '<ol><li>a</li><li>b<br>more<ul><li>c</li></ul></li><li>d</li></ol>'],
  ['- a\n1. b', '<ul><li>a</li></ul><ol><li>b</li></ol>'],
  ['```ts\nif (a < b) {\n\n  **x**\n}\n```', '<pre>if (a &lt; b) {\n\n  **x**\n}</pre>'],
  ['> a\n> b', '<p><em>a<br>b</em></p>'],
  ['| A | B |\n|---|:-:|\n| `x` | a\\|b |', '<table><tr><th>A</th><th>B</th></tr><tr><td><code>x</code></td><td>a|b</td></tr></table>'],
], formatText))

test('long hostile input finishes quickly', () => {
  const start = Date.now()
  for (const s of ['*'.repeat(20000), '`'.repeat(20000), '[a]('.repeat(5000), '**a '.repeat(5000), '|'.repeat(20000), '<p>'.repeat(5000), '<p'.repeat(9000), '<'.repeat(20000)]) {
    formatText(s)
    formatHtml(s)
  }
  expect(Date.now() - start < 3000).toEqual(true)
})

test('text: list numbers that Teams would change are kept as typed', () => same([
  ['1. a\n3. b\n5. c', '<p>1. a<br>3. b<br>5. c</p>'],
  ['1. a\n1. b\n1. c', '<ol><li>a</li><li>b</li><li>c</li></ol>'],
  ['1. a\n   - x\n3. b', '<p>1. a</p><ul><li>x</li></ul><p>3. b</p>'],
  ['- a\n  2. x\n  4. y\n- b', '<ul><li>a<br>2. x<br>4. y</li><li>b</li></ul>'],
], formatText))
