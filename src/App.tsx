import { useEffect, useRef, useState } from 'react'
import { CodePanel } from './CodePanel'
import { CustomDemo, OperationBar, PlaybackBar } from './Controls'
import { demos, lifoOrder, push, ready, type Operation } from './engine'
import { strategies, type Strategy } from './java'
import { Learn } from './Learn'
import { idle, starter, timeline, usePlayback } from './playback'
import { QueueLanes, StackView } from './Visuals'

type Page = 'simulator' | 'resources' | 'compare'
const implementations: Strategy[] = ['push', 'pop']

export function App() {
  const [page, setPage] = useState<Page>('simulator')
  const [strategy, setStrategy] = useState<Strategy>('push')
  const [value, setValue] = useState('40')
  const [custom, setCustom] = useState(false)
  const [presentation, setPresentation] = useState(false)
  const shell = useRef<HTMLDivElement>(null)
  const sim = usePlayback(() => timeline(['push'], [starter('push', [10, 20])], [push(30)]))
  const compare = usePlayback(() => [idle(implementations.map(option => starter(option)))])
  const playback = page === 'compare' ? compare : sim
  const frame = sim.moment.frames[0]

  function navigate(next: Page) {
    playback.pause()
    setPage(next)
  }

  function selectStrategy(next: Strategy) {
    if (next === strategy) return
    const values = lifoOrder(frame.state.lanes).reverse().map(item => item.value)
    setStrategy(next)
    sim.replace([idle([ready(starter(next, values).state)])])
  }

  function operate(operation: Operation) {
    if (!playback.canOperate) return
    const algorithms = page === 'compare' ? implementations : [strategy]
    playback.replace(timeline(algorithms, playback.moment.frames, [operation]), true)
  }

  function runDemo(operations: Operation[], inCompare = false) {
    const algorithms = inCompare ? implementations : [strategy]
    const target = inCompare ? compare : sim
    navigate(inCompare ? 'compare' : 'simulator')
    target.replace(timeline(algorithms, algorithms.map(() => ready()), operations), true)
    setCustom(false)
  }

  function reset() {
    playback.replace([idle(playback.moment.frames.map(() => ready()))])
    setValue('10')
  }

  function togglePresentation() {
    if (presentation) {
      setPresentation(false)
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
      return
    }
    if (page !== 'simulator') navigate('simulator')
    setPresentation(true)
    void shell.current?.requestFullscreen?.().catch(() => undefined)
  }

  useEffect(() => {
    const onFullscreen = () => { if (!document.fullscreenElement) setPresentation(false) }
    document.addEventListener('fullscreenchange', onFullscreen)
    return () => document.removeEventListener('fullscreenchange', onFullscreen)
  }, [])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || custom) return
      if (event.key === 'Escape' && presentation) { togglePresentation(); return }
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable], .code-viewport, .queue-track')) return
      if (event.key.toLowerCase() === 'f') { togglePresentation(); return }
      if (page === 'resources') return
      if (event.key === ' ' && !(event.target instanceof HTMLElement && event.target.closest('button, summary'))) {
        event.preventDefault()
        playback.toggle()
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault()
        playback.move(event.key === 'ArrowLeft' ? -1 : 1)
      }
      if (event.key.toLowerCase() === 'r' && playback.end) playback.restart()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  const operations = <OperationBar value={value} setValue={setValue} onOperation={operate} reset={reset} disabled={!playback.canOperate} includePeek={page === 'compare'} />

  return (
    <div className={`app-shell${presentation ? ' presentation' : ''}`} ref={shell}>
      <div className="page-shell">
        <header className="masthead">
          {page === 'simulator' ? <h1>QueueStack Lab</h1> : <button className="wordmark" onClick={() => navigate('simulator')}>QueueStack Lab</button>}
          {presentation
            ? <button className="text-button" onClick={togglePresentation}>Exit fullscreen</button>
            : <button className="text-button" onClick={() => navigate(page === 'resources' ? 'simulator' : 'resources')}>{page === 'resources' ? 'Back to simulator' : 'Teaching resources'}</button>}
        </header>
        <main>
          {page === 'simulator' && (
            <div className="simulator">
              <div className="strategy-selector" role="group" aria-label="Stack implementation">
                {implementations.map(option => (
                  <button key={option} aria-pressed={strategy === option} disabled={!sim.canOperate && strategy !== option} onClick={() => selectStrategy(option)}>
                    {strategies[option].name}
                  </button>
                ))}
              </div>
              <QueueLanes frame={frame} speed={sim.speed} />
              <StackView lanes={frame.state.lanes} speed={sim.speed} />
              {operations}
              <PlaybackBar playback={sim} />
              <CodePanel frame={frame} strategy={strategy} />
            </div>
          )}
          {page === 'resources' && (
            <div className="resources">
              <h1>Teaching resources</h1>
              <section className="resource-section">
                <h2>Classroom demos</h2>
                <div className="resource-actions">
                  {demos.map(demo => <button className="button" key={demo.title} onClick={() => runDemo(demo.operations, demo.compare)}>{demo.title}</button>)}
                  <button className="button" onClick={() => setCustom(true)}>Custom sequence</button>
                </div>
              </section>
              <section className="resource-section">
                <h2>Classroom controls</h2>
                <div className="resource-actions">
                  <button className="button" onClick={togglePresentation}>Enter fullscreen</button>
                  <button className="button" onClick={() => navigate('compare')}>Compare implementations</button>
                </div>
                <p><kbd>←</kbd> Previous, <kbd>→</kbd> Next, <kbd>Space</kbd> Play or pause, <kbd>R</kbd> Restart, <kbd>F</kbd> Fullscreen</p>
              </section>
              <Learn openSimulator={next => { selectStrategy(next); navigate('simulator') }} />
            </div>
          )}
          {page === 'compare' && (
            <div className="resources comparison">
              <h1>Compare implementations</h1>
              {operations}
              <PlaybackBar playback={compare} />
              <div className="comparison-queues">
                {implementations.map((option, index) => (
                  <section key={option} className="comparison-strategy" aria-label={strategies[option].name}>
                    <h2>{strategies[option].name}</h2>
                    <QueueLanes frame={compare.moment.frames[index]} speed={compare.speed} />
                    <p className="step-explanation">{compare.moment.frames[index].detail}</p>
                  </section>
                ))}
              </div>
              <table>
                <thead><tr><th scope="col">Queue work</th>{implementations.map(option => <th key={option} scope="col">{strategies[option].name}</th>)}</tr></thead>
                <tbody>
                  {['Push', 'Pop', 'Peek'].map((method, index) => (
                    <tr key={method}><th scope="row">{method} complexity</th>{implementations.map(option => <td key={option}>{strategies[option].costs[index]}</td>)}</tr>
                  ))}
                  {(['offers', 'polls', 'transfers', 'total'] as const).map((key, index) => (
                    <tr key={key}>
                      <th scope="row">{['Insertions', 'Removals', 'Transfers', 'Total queue operations'][index]}</th>
                      {compare.moment.frames.map(({ state: { metrics } }, column) => <td key={column}>{key === 'total' ? metrics.offers + metrics.polls + metrics.reads : metrics[key]}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>Each transfer counts as an insertion and a removal. Total queue operations also include checks and peeks.</p>
            </div>
          )}
          {custom && <CustomDemo onClose={() => setCustom(false)} onRun={runDemo} />}
        </main>
      </div>
    </div>
  )
}
