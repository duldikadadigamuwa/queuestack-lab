import assert from 'node:assert/strict'
import { test } from 'node:test'
import { demos, freshState, isJavaInteger, lifoOrder, parseSequence, peek, pop, push, trace } from '../src/engine.ts'
import { source } from '../src/java.ts'

function seed(strategy, values) {
  return values.reduce((state, value) => trace(strategy, state, push(value)).at(-1).state, freshState())
}

for (const strategy of ['push', 'pop']) {
  test(`${strategy}-friendly traces match a reference stack across mixed operations`, () => {
    let state = freshState()
    const expected = []
    for (const operation of [...demos.flatMap(demo => demo.operations), push(-1), push(-1), pop, peek, push(0), pop]) {
      const previous = structuredClone(state)
      const frames = trace(strategy, state, operation)
      const final = frames.at(-1)
      const top = expected[0] ?? 'null'
      if (operation.method === 'push') expected.unshift(operation.value)
      if (operation.method === 'pop') expected.shift()
      if (operation.method !== 'push') assert.equal(final.variables.return, top)
      assert.deepEqual(state, previous, 'Building a trace leaves its starting state intact')
      const stack = lifoOrder(final.state.lanes)
      assert.deepEqual(stack.map(item => item.value), expected)
      const pushLane = final.state.lanes[final.state.pushRef].map(item => item.value)
      assert.deepEqual(pushLane, strategy === 'pop' ? expected : [...expected].reverse())
      assert.deepEqual(final.state.lanes[final.state.popRef], [])
      assert.equal(new Set(stack.map(item => item.id)).size, expected.length)
      for (const frame of frames) {
        const line = source[strategy][frame.line - 1]
        assert.ok(line.id.startsWith(`${operation.method}-`))
        if (frame.condition) assert.ok(line.text.includes(frame.condition.expression))
      }
      state = final.state
    }
  })
}

test('push-friendly pop keeps the stack through transfers and removes the top on poll', () => {
  const initial = seed('push', [10, 20, 30])
  const frames = trace('push', initial, pop)
  assert.deepEqual(frames.flatMap(frame => frame.condition ? [frame.condition.result] : []), [false, true, true, false])
  const transfers = frames.filter(frame => frame.animation?.kind === 'transfer')
  assert.deepEqual(transfers.map(frame => frame.state.lanes[frame.state.popRef].at(-1).value), [10, 20])
  const removal = frames.findIndex(frame => frame.animation?.kind === 'remove')
  assert.equal(source.push[frames[removal].line - 1].text.trim(), 'int top = pushQueue.poll();')
  const original = lifoOrder(initial.lanes)
  for (const frame of frames.slice(0, removal)) assert.deepEqual(lifoOrder(frame.state.lanes), original)
  for (const frame of frames.slice(removal)) assert.deepEqual(lifoOrder(frame.state.lanes), original.slice(1))
  const swaps = frames.filter(frame => frame.animation?.kind === 'reference')
  assert.equal(swaps.length, 2)
  assert.deepEqual(swaps[0].state.lanes, swaps[1].state.lanes)
  assert.equal(swaps[0].state.pushRef, swaps[0].state.popRef)
  assert.notEqual(swaps[1].state.pushRef, swaps[1].state.popRef)
  assert.deepEqual(frames.at(-1).state.metrics, { offers: 5, polls: 3, transfers: 2, reads: 4 })
})

test('pop-friendly push counts transfers and a direct pop removes once', () => {
  const insertion = trace('pop', seed('pop', [10, 20]), push(30))
  assert.deepEqual(lifoOrder(insertion[0].state.lanes).map(item => item.value), [20, 10])
  assert.equal(source.pop[insertion[1].line - 1].text.trim(), 'popQueue.offer(value);')
  for (const frame of insertion.slice(1)) assert.deepEqual(lifoOrder(frame.state.lanes).map(item => item.value), [30, 20, 10])
  const initial = insertion.at(-1).state
  assert.deepEqual(initial.metrics, { offers: 6, polls: 3, transfers: 3, reads: 6 })
  const result = trace('pop', initial, pop).at(-1)
  assert.equal(result.variables.return, 30)
  assert.deepEqual(lifoOrder(result.state.lanes).map(item => item.value), [20, 10])
  assert.deepEqual(result.state.metrics, { offers: 6, polls: 4, transfers: 3, reads: 7 })
})

test('peek preserves duplicate identities, FIFO order, and the logical stack', () => {
  for (const strategy of ['push', 'pop']) {
    const initial = seed(strategy, [9, 9, -5, 9])
    const frames = trace(strategy, initial, peek)
    const final = frames.at(-1)
    assert.equal(final.variables.return, 9)
    for (const frame of frames) assert.deepEqual(lifoOrder(frame.state.lanes), lifoOrder(initial.lanes))
    assert.deepEqual(final.state.lanes[final.state.pushRef], initial.lanes[initial.pushRef])
    assert.equal(final.state.metrics.transfers - initial.metrics.transfers, strategy === 'push' ? 4 : 0)
  }
})

test('empty pop and peek return null after a single queue check', () => {
  for (const strategy of ['push', 'pop']) {
    for (const operation of [pop, peek]) {
      const initial = freshState()
      const frames = trace(strategy, initial, operation)
      assert.equal(frames[1].condition.result, true)
      assert.equal(frames.at(-1).variables.return, 'null')
      assert.deepEqual(frames.at(-1).state, { ...initial, metrics: { ...initial.metrics, reads: 1 } })
    }
  }
})

test('custom sequences validate operations and Java int bounds', () => {
  assert.deepEqual(parseSequence('PUSH -10, Pop(),\npeek; push(2147483647)'), [push(-10), pop, peek, push(2147483647)])
  assert.throws(() => parseSequence('push 2147483648'))
  assert.throws(() => parseSequence('push 1.5'))
  assert.throws(() => parseSequence(''))
  assert.equal(isJavaInteger(-2147483648), true)
})
