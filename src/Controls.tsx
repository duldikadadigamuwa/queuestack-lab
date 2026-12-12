import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { isJavaInteger, parseSequence, push, pop, peek, type Operation } from './engine'
import { speeds, type Playback } from './playback'

export function OperationBar({ value, setValue, onOperation, reset, disabled, includePeek }: {
  value: string
  setValue: (value: string) => void
  onOperation: (operation: Operation) => void
  reset: () => void
  disabled: boolean
  includePeek: boolean
}) {
  const [error, setError] = useState(false)
  const numberId = useId()

  function submit(event: FormEvent) {
    event.preventDefault()
    const number = Number(value)
    if (!/^-?\d+$/.test(value.trim()) || !isJavaInteger(number)) {
      setError(true)
      return
    }
    setError(false)
    onOperation(push(number))
  }

  return (
    <div className="operation-area">
      <form className="operation-bar" onSubmit={submit} aria-label="Stack operations">
        <div className="value-input">
          <label htmlFor={numberId}>Number</label>
          <input
            id={numberId} inputMode="numeric" value={value}
            aria-invalid={error} aria-describedby={error ? `${numberId}-error` : undefined}
            onChange={event => { setValue(event.target.value); setError(false) }}
          />
        </div>
        <button className="button primary" type="submit" disabled={disabled}>Push</button>
        <button className="button" type="button" disabled={disabled} onClick={() => onOperation(pop)}>Pop</button>
        {includePeek && <button className="button" type="button" disabled={disabled} onClick={() => onOperation(peek)}>Peek</button>}
        <button className="text-button reset-button" type="button" onClick={() => { setError(false); reset() }}>Reset</button>
      </form>
      {error && <p className="form-error" id={`${numberId}-error`} role="alert">Enter a whole number between −2,147,483,648 and 2,147,483,647.</p>}
    </div>
  )
}

export function PlaybackBar({ playback }: { playback: Playback }) {
  return (
    <section className="playback-bar" aria-label="Playback controls">
      <div className="transport">
        <button className="transport-button" disabled={!playback.index} aria-label="Previous step" aria-keyshortcuts="ArrowLeft" onClick={() => playback.move(-1)}>
          <ChevronLeft size={18} /> Previous
        </button>
        <button className="transport-button play-button" disabled={!playback.playing && playback.index === playback.end} aria-keyshortcuts="Space" onClick={playback.toggle}>
          {playback.playing ? <><Pause size={15} fill="currentColor" /> Pause</> : <><Play size={15} fill="currentColor" /> Play</>}
        </button>
        <button className="transport-button" disabled={playback.index === playback.end} aria-label="Next step" aria-keyshortcuts="ArrowRight" onClick={() => playback.move(1)}>
          Next <ChevronRight size={18} />
        </button>
      </div>
      <label className="speed-control"><span>Speed</span>
        <span className="select-wrap">
          <select aria-label="Playback speed" value={playback.speed} onChange={event => playback.setSpeed(Number(event.target.value))}>
            {speeds.map(speed => <option key={speed} value={speed}>{speed}×</option>)}
          </select>
          <ChevronDown size={15} />
        </span>
      </label>
    </section>
  )
}

export function CustomDemo({ onClose, onRun }: { onClose: () => void; onRun: (operations: Operation[]) => void }) {
  const [sequence, setSequence] = useState('push 10\npush 20\npush 30\npeek\npop')
  const [error, setError] = useState('')
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  function run(event: FormEvent) {
    event.preventDefault()
    try { onRun(parseSequence(sequence)) }
    catch (cause) { setError((cause as Error).message) }
  }

  return (
    <dialog aria-labelledby="custom-title" className="dialog" ref={ref} onCancel={onClose}>
      <div className="dialog-header"><h2 id="custom-title">Custom sequence</h2><button className="text-button" onClick={onClose}>Close</button></div>
      <form className="custom-form" onSubmit={run}>
        <label htmlFor="custom-operations">Enter up to 30 operations, one per line or separated by commas.</label>
        <textarea id="custom-operations" rows={6} value={sequence} onChange={event => { setSequence(event.target.value); setError('') }} />
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="button primary">Run sequence</button>
      </form>
    </dialog>
  )
}
