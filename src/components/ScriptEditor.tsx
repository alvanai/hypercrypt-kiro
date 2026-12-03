import { useId, useMemo, useRef } from 'react'
import { parse } from '../lib/script'

const SNIPPETS: { label: string; text: string }[] = [
  { label: 'on click … end click', text: 'on click\n  \nend click\n' },
  { label: 'on openCard … end openCard', text: 'on openCard\n  \nend openCard\n' },
  { label: 'go to card "Name"', text: 'go to card "Name"' },
  { label: 'go next / prev / first / last', text: 'go next' },
  { label: 'put … into field', text: 'put "text" into field "name"' },
  { label: 'put … into var', text: 'put 1 into var "count"' },
  { label: 'add … to var', text: 'add 1 to var "count"' },
  { label: 'subtract … from var', text: 'subtract 1 from var "count"' },
  { label: 'if … then … else … end if', text: 'if var "count" is 3 then\n  answer "Yes"\nelse\n  answer "No"\nend if' },
  { label: 'show part', text: 'show part "name"' },
  { label: 'hide part', text: 'hide part "name"' },
  { label: 'answer', text: 'answer "Hello"' },
  { label: 'play sound', text: 'play "chime"' },
]

interface Props {
  value: string
  onChange: (value: string) => void
  label: string
  /** Which handlers make sense here, shown in the hint. */
  hint?: string
}

export default function ScriptEditor({ value, onChange, label, hint }: Props) {
  const id = useId()
  const ref = useRef<HTMLTextAreaElement>(null)
  const errors = useMemo(() => (value.trim() === '' ? [] : parse(value).errors), [value])

  const insert = (text: string) => {
    const el = ref.current
    const start = el?.selectionStart ?? value.length
    const end = el?.selectionEnd ?? value.length
    const needsBreak = start > 0 && value[start - 1] !== '\n' && text.includes('\n')
    const piece = (needsBreak ? '\n' : '') + text
    onChange(value.slice(0, start) + piece + value.slice(end))
    requestAnimationFrame(() => {
      el?.focus()
      const pos = start + piece.length
      el?.setSelectionRange(pos, pos)
    })
  }

  return (
    <div className="script-editor">
      <label htmlFor={id} className="insp-label">
        {label}
      </label>
      {hint && <p className="insp-hint">{hint}</p>}
      <textarea
        id={id}
        ref={ref}
        className="script-text"
        value={value}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        rows={9}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={`${id}-status`}
      />
      <div id={`${id}-status`} className={errors.length ? 'script-status script-bad' : 'script-status'} role="status">
        {value.trim() === '' && 'No script.'}
        {value.trim() !== '' && errors.length === 0 && 'Script OK.'}
        {errors.map((e, i) => (
          <div key={i}>
            Line {e.line}: {e.message}
          </div>
        ))}
      </div>
      <select
        className="insp-select"
        aria-label="Insert snippet"
        value=""
        onChange={(e) => {
          const s = SNIPPETS[Number(e.target.value)]
          if (s) insert(s.text)
        }}
      >
        <option value="">Insert snippet…</option>
        {SNIPPETS.map((s, i) => (
          <option key={s.label} value={i}>
            {s.label}
          </option>
        ))}
      </select>
      <details className="script-help">
        <summary>Syntax help</summary>
        <p>
          A script holds handlers: <code>on click</code> (parts) and <code>on openCard</code> (cards), each closed
          by <code>end click</code> or <code>end openCard</code>.
        </p>
        <ul>
          <li><code>go to card "name"</code>, <code>go next|prev|first|last</code></li>
          <li><code>put EXPR into field "name"</code> or <code>into var "name"</code></li>
          <li><code>add EXPR to var "n"</code>, <code>subtract EXPR from var "n"</code></li>
          <li><code>show part "name"</code>, <code>hide part "name"</code></li>
          <li><code>answer "text"</code>, <code>play "sound"</code></li>
          <li><code>if COND then … else … end if</code></li>
        </ul>
        <p>
          Values: <code>"text"</code>, numbers, <code>true</code>/<code>false</code>, <code>field "x"</code>,{' '}
          <code>var "x"</code>, <code>it</code>, <code>the card</code>. Operators: <code>&amp;</code>{' '}
          <code>+ - * / mod</code> <code>is</code> <code>is not</code> <code>&lt; &gt; &lt;= &gt;=</code>{' '}
          <code>and or not</code>. Comments start with <code>--</code>.
        </p>
        <p>Sounds: click, creak, chime, thud, whisper, scream.</p>
      </details>
    </div>
  )
}