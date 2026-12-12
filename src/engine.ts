import { source, type Strategy } from './java.ts'

export type Lane = 0 | 1
export type Item = { id: number; value: number }
export type Operation = { method: 'push'; value: number } | { method: 'pop' | 'peek' }
export type Metrics = { offers: number; polls: number; transfers: number; reads: number }
export type State = {
  lanes: [Item[], Item[]]
  pushRef: Lane
  popRef: Lane
  nextId: number
  metrics: Metrics
}
export type Animation = { kind: 'insert' | 'remove' | 'transfer' | 'peek'; id: number; from?: Lane; to?: Lane } | { kind: 'reference' }
export type Frame = {
  state: State
  line: number | null
  method: Operation['method'] | null
  detail: string
  variables: Record<string, string | number | boolean>
  condition?: { expression: string; evaluation: string; result: boolean }
  animation?: Animation
}

export const freshState = (): State => ({
  lanes: [[], []], pushRef: 0, popRef: 1, nextId: 1,
  metrics: { offers: 0, polls: 0, transfers: 0, reads: 0 },
})

export const ready = (state = freshState()): Frame => ({
  state, line: null, method: null,
  detail: 'Enter a number and press Push to start.',
  variables: {},
})

export function lifoOrder(lanes: State['lanes']): Item[] {
  // Item IDs follow insertion order. Reading the physical lanes also works while both names refer to one lane.
  return [...lanes[0], ...lanes[1]].sort((first, second) => second.id - first.id)
}

export function trace(strategy: Strategy, initial: State, operation: Operation): Frame[] {
  const state: State = {
    ...initial,
    lanes: [[...initial.lanes[0]], [...initial.lanes[1]]],
    metrics: { ...initial.metrics },
  }
  const frames: Frame[] = []
  const { method } = operation
  const variables: Frame['variables'] = operation.method === 'push' ? { value: operation.value } : {}
  const emit = (
    key: string, detail: string, options: Pick<Frame, 'animation' | 'condition'> = {},
  ) => {
    const line = source[strategy].findIndex(row => row.id === `${method}-${key}`) + 1
    if (!line) throw new Error(`Unmapped source line: ${strategy} ${method}-${key}`)
    frames.push({
      state: { ...state, lanes: [[...state.lanes[0]], [...state.lanes[1]]], metrics: { ...state.metrics } },
      line, method, detail, variables: { ...variables }, ...options,
    })
  }
  const offer = (lane: Lane, item: Item) => {
    state.lanes[lane].push(item)
    state.metrics.offers++
  }
  const poll = (lane: Lane) => {
    const item = state.lanes[lane].shift()!
    state.metrics.polls++
    return item
  }
  const sizeOf = (lane: Lane) => {
    state.metrics.reads++
    return state.lanes[lane].length
  }
  const frontOf = (lane: Lane) => {
    state.metrics.reads++
    return state.lanes[lane][0]
  }
  const transfer = (key = 'transfer') => {
    const { pushRef: from, popRef: to } = state
    const item = poll(from)
    offer(to, item)
    state.metrics.transfers++
    emit(key, `${item.value} moves from the front of Push Queue to the rear of Pop Queue.`, {
      animation: { kind: 'transfer', id: item.id, from, to },
    })
  }
  const swapReferences = () => {
    const temp = state.pushRef
    const laneName = (lane: Lane) => `Queue ${lane === 0 ? 'A' : 'B'}`
    variables.temp = laneName(temp)
    emit('temp', 'Save the original Push Queue in temp before swapping references.')
    state.pushRef = state.popRef
    emit('ref-push', 'Both names now point to the same queue.', {
      animation: { kind: 'reference' },
    })
    state.popRef = temp
    emit('ref-pop', 'Pop Queue now points to the empty queue saved in temp.', {
      animation: { kind: 'reference' },
    })
  }

  emit('start', operation.method === 'push' ? `Start push() with the number ${operation.value}.` : `Start ${method}() by checking whether the stack is empty.`)

  if (operation.method === 'push') {
    const item = { id: state.nextId++, value: operation.value }
    const to = strategy === 'push' ? state.pushRef : state.popRef
    offer(to, item)
    emit('offer', `${item.value} enters the rear of ${strategy === 'push' ? 'Push Queue' : 'Pop Queue'}.`, {
      animation: { kind: 'insert', id: item.id, to },
    })
    if (strategy === 'pop') {
      while (true) {
        const size = sizeOf(state.pushRef)
        const result = size !== 0
        emit('loop', result ? 'Push Queue still has values, so move the front one.' : 'Push Queue is empty, so the transfer loop ends.', {
          condition: { expression: '!pushQueue.isEmpty()', evaluation: `!(${size} == 0)`, result },
        })
        if (!result) break
        transfer()
      }
      swapReferences()
    }
    return frames
  }

  const size = sizeOf(state.pushRef)
  const empty = size === 0
  emit('guard', empty ? 'Push Queue is empty, so there is no value to return.' : 'Push Queue has values, so execution continues.', {
    condition: { expression: 'pushQueue.isEmpty()', evaluation: `${size} == 0`, result: empty },
  })
  if (empty) {
    variables.return = 'null'
    emit('empty', 'The stack is empty, so the method returns null.')
    return frames
  }

  if (strategy === 'pop') {
    const from = state.pushRef
    const item = method === 'pop' ? poll(from) : frontOf(from)
    variables.return = item.value
    emit('return', method === 'pop'
      ? `Remove and return ${item.value}, the newest value at the front of Push Queue.`
      : `Read ${item.value} from the front of Push Queue without removing it.`, {
      animation: { kind: method === 'pop' ? 'remove' : 'peek', id: item.id, from },
    })
    return frames
  }

  while (true) {
    const size = sizeOf(state.pushRef)
    const result = size > 1
    emit('loop', result ? `${size} > 1 is true, so move the front value.` : 'Only the newest value remains, so the transfer loop ends.', {
      condition: { expression: 'pushQueue.size() > 1', evaluation: `${size} > 1`, result },
    })
    if (!result) break
    transfer()
  }

  const from = state.pushRef
  const item = method === 'pop' ? poll(from) : frontOf(from)
  variables.top = item.value
  emit('top', method === 'pop'
    ? `Remove ${item.value}, the only value left in Push Queue.`
    : `Save ${item.value} from the front before restoring the queue.`, {
    animation: { kind: method === 'pop' ? 'remove' : 'peek', id: item.id, from },
  })
  if (method === 'peek') transfer('preserve')
  swapReferences()
  variables.return = item.value
  emit('return', method === 'pop'
    ? `Return ${item.value} to complete the pop.`
    : `Return ${item.value} and leave the stack in its original order.`)
  return frames
}

export const push = (value: number): Operation => ({ method: 'push', value })
export const pop: Operation = { method: 'pop' }
export const peek: Operation = { method: 'peek' }

export const demos = [
  { title: 'Push 10, 20, 30 and Pop', operations: [push(10), push(20), push(30), pop] },
  { title: 'Pop repeatedly', operations: [push(4), push(8), push(15), push(16), pop, pop, pop, pop] },
  { title: 'Compare both strategies', operations: [push(10), push(20), push(30), pop, peek, pop], compare: true },
  { title: 'Peek at the top', operations: [push(5), push(15), push(25), peek] },
  { title: 'Empty-stack handling', operations: [pop, peek, push(10), pop, pop] },
]

export function parseSequence(input: string): Operation[] {
  const commands = input.trim().split(/[\n,;]+/).map(part => part.trim()).filter(Boolean)
  if (!commands.length || commands.length > 30) throw new Error('Enter between 1 and 30 operations.')
  return commands.map(command => {
    if (/^pop\s*(?:\(\s*\))?$/i.test(command)) return pop
    if (/^peek\s*(?:\(\s*\))?$/i.test(command)) return peek
    const match = /^push(?:\s+(-?\d+)|\s*\(\s*(-?\d+)\s*\))$/i.exec(command)
    if (match) {
      const value = Number(match[1] ?? match[2])
      if (isJavaInteger(value)) return push(value)
    }
    throw new Error(`“${command}” is invalid. Use push 10, pop, or peek with Java int values.`)
  })
}

export function isJavaInteger(value: number) {
  return Number.isInteger(value) && value >= -2147483648 && value <= 2147483647
}
