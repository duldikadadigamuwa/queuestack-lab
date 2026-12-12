import { useLayoutEffect, useRef, useState } from 'react'
import { javaText, source, type Strategy } from './java'
import type { Frame } from './engine'

const keywords = new Set(['import', 'public', 'private', 'class', 'new', 'void', 'int', 'if', 'while', 'return', 'boolean', 'null'])
const types = new Set(['Queue', 'Integer', 'ArrayDeque', 'PushFriendlyStack', 'PopFriendlyStack'])
function highlighted(text: string) {
  return [...text.matchAll(/\w+|[^\w]+/g)].map((match, index) => {
    const token = match[0]
    const rest = text.slice(match.index + token.length)
    const className = keywords.has(token) ? 'token-keyword' : types.has(token) ? 'token-type'
      : /^\d+$/.test(token) ? 'token-number' : /^\w+$/.test(token) && rest.startsWith('(') ? 'token-method' : ''
    return className ? <span className={className} key={index}>{token}</span> : token
  })
}

export function CodePanel({ frame, strategy }: { frame: Frame; strategy: Strategy }) {
  const [expanded, setExpanded] = useState(false)
  const [copied, setCopied] = useState<'idle' | 'ok' | 'error'>('idle')
  const viewport = useRef<HTMLDivElement>(null)
  const activeLine = useRef<HTMLDivElement>(null)
  const method = frame.method ?? 'push'
  const fileName = strategy === 'push' ? 'PushFriendlyStack.java' : 'PopFriendlyStack.java'

  useLayoutEffect(() => {
    const container = viewport.current
    const active = activeLine.current
    if (!container) return
    if (!active) { container.scrollTop = 0; return }
    const top = active.offsetTop
    const bottom = top + active.offsetHeight
    if (top < container.scrollTop || bottom > container.scrollTop + container.clientHeight) {
      container.scrollTop = Math.max(0, top - container.clientHeight * .35)
    }
  }, [frame.line, method, strategy, expanded])

  async function copy() {
    try {
      await navigator.clipboard.writeText(javaText(strategy))
      setCopied('ok')
    } catch {
      setCopied('error')
    }
    window.setTimeout(() => setCopied('idle'), 1800)
  }

  return (
    <section className="code-panel" aria-label="Java code execution">
      <div className="code-header">
        <h2>Java</h2>
        <div className="code-actions">
          {expanded && <button className="text-button" onClick={copy} aria-label="Copy Java code">{copied === 'ok' ? 'Copied' : copied === 'error' ? 'Copy unavailable' : 'Copy'}</button>}
          <button className="text-button" aria-expanded={expanded} aria-controls="java-code" onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Show method only' : 'Show full class'}
          </button>
        </div>
      </div>
      <div id="java-code" className={`code-viewport${expanded ? ' code-full' : ''}`} tabIndex={0} ref={viewport} aria-label={expanded ? fileName : `${method}() Java source`}>
        <div className="code-lines">
          {source[strategy].map((line, index) => {
            if (!expanded && (!line.id.startsWith(`${method}-`) || !line.text)) return null
            const active = frame.line === index + 1
            return (
              <div className={`code-line${active ? ' line-active' : ''}`} key={line.id} ref={active ? activeLine : null} aria-current={active || undefined}>
                <span className="line-number" aria-hidden="true">{index + 1}</span>
                <code>{highlighted((expanded ? line.text : line.text.slice(4)) || ' ')}</code>
              </div>
            )
          })}
        </div>
      </div>
      <p className="step-explanation" aria-live="polite">{frame.detail}</p>
    </section>
  )
}
