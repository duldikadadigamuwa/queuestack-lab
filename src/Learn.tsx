import { useState, type FormEvent } from 'react'
import { isJavaInteger, type Item } from './engine'
import { strategies, type Strategy } from './java'

const example = [{ id: 1, value: 10 }, { id: 2, value: 20 }, { id: 3, value: 30 }]

export function Learn({ openSimulator }: { openSimulator: (strategy: Strategy) => void }) {
  const [value, setValue] = useState('40')
  const [stack, setStack] = useState<Item[]>([...example].reverse())
  const [queue, setQueue] = useState<Item[]>(example)
  const [nextId, setNextId] = useState(4)
  const [feedback, setFeedback] = useState('Add a value or remove one to see which number comes out.')
  function add(event: FormEvent) {
    event.preventDefault()
    if (!/^-?\d+$/.test(value.trim()) || !isJavaInteger(Number(value))) {
      setFeedback('Enter a whole number in the Java int range.')
      return
    }
    const item = { id: nextId, value: Number(value) }
    setNextId(nextId + 1)
    setStack([item, ...stack])
    setQueue([...queue, item])
    setFeedback(`${item.value} is at the top of the stack and the rear of the queue.`)
  }
  function reset() {
    setStack([...example].reverse())
    setQueue(example)
    setNextId(4)
    setFeedback('Reset to the original values.')
  }
  return (
    <>
      <section className="lesson">
        <h2>Stacks and queues</h2>
        <form className="operation-bar" onSubmit={add}>
          <div className="value-input"><label htmlFor="learn-value">Number</label><input id="learn-value" inputMode="numeric" value={value} onChange={event => setValue(event.target.value)} /></div>
          <button className="button primary">Add to both</button>
          <button className="text-button reset-button" type="button" onClick={reset}>Reset</button>
        </form>
        <div className="learn-examples">
          <section className="learn-example">
            <h3>Stack</h3>
            <p>A stack follows <strong>Last In, First Out (LIFO)</strong>. Push and pop both work at the top.</p>
            <div className="learn-tiles" aria-label="Stack, top first">{stack.map(item => <span className="tile tone-neutral" key={item.id}>{item.value}</span>)}{!stack.length && 'Empty stack'}</div>
            <button className="button" disabled={!stack.length} onClick={() => { setFeedback(`Stack popped ${stack[0].value}, the last value added to it.`); setStack(stack.slice(1)) }}>Pop stack</button>
          </section>
          <section className="learn-example">
            <h3>Queue</h3>
            <p>A queue follows <strong>First In, First Out (FIFO)</strong>. Values join at the rear and leave at the front.</p>
            <div className="learn-tiles" aria-label="Queue, front first">{queue.map(item => <span className="tile tone-push" key={item.id}>{item.value}</span>)}{!queue.length && 'Empty queue'}</div>
            <button className="button" disabled={!queue.length} onClick={() => { setFeedback(`Queue removed ${queue[0].value}, the first value added to it.`); setQueue(queue.slice(1)) }}>Dequeue front</button>
          </section>
        </div>
        <p className="learn-feedback" role="status">{feedback}</p>
      </section>
      <section className="lesson">
        <h2>How do two queues make a stack?</h2>
        <p>QueueStack implements LIFO using only FIFO operations. Moving elements between two queues lets us reach the newest value through the front of a queue. The exercise shows how the same interface can offer different performance depending on when its implementation rearranges the data.</p>
        <div className="strategy-lessons">
          {(['push', 'pop'] as const).map(strategy => (
            <section className="learn-strategy" key={strategy}>
              <h3>{strategies[strategy].name} Stack</h3>
              <p>{strategies[strategy].description}</p>
              <button className="button" onClick={() => openSimulator(strategy)}>Open in simulator</button>
            </section>
          ))}
        </div>
      </section>
    </>
  )
}
