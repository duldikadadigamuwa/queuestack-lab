export type Strategy = 'push' | 'pop'
export type Method = 'push' | 'pop' | 'peek' | 'isEmpty'

export const strategies = {
  push: {
    name: 'Push-Friendly',
    description: 'Push in constant time. Rearrange the queues only when you pop or peek.',
    costs: ['O(1)', 'O(n)', 'O(n)'],
  },
  pop: {
    name: 'Pop-Friendly',
    description: 'Rearrange the queues on push so the newest item is always at the front.',
    costs: ['O(n)', 'O(1)', 'O(1)'],
  },
}

const row = (id: string, text: string) => ({ id, text })

const header = (name: string) => [
  row('import-queue', 'import java.util.Queue;'),
  row('import-deque', 'import java.util.ArrayDeque;'),
  row('blank-header', ''),
  row('class', `public class ${name} {`),
  row('field-push', '    private Queue<Integer> pushQueue = new ArrayDeque<>();'),
  row('field-pop', '    private Queue<Integer> popQueue = new ArrayDeque<>();'),
  row('blank-fields', ''),
]

const body = (method: Method, lines: [string, string][]) =>
  lines.map(([id, text]) => row(`${method}-${id}`, text))

const guard: [string, string][] = [
  ['guard', '        if (pushQueue.isEmpty()) {'],
  ['empty', '            return null;'],
  ['guard-end', '        }'],
]

const swap: [string, string][] = [
  ['temp', '        Queue<Integer> temp = pushQueue;'],
  ['ref-push', '        pushQueue = popQueue;'],
  ['ref-pop', '        popQueue = temp;'],
]

const close: [string, string] = ['close', '    }']
const space: [string, string] = ['space', '']

const pushFriendlyRead = (method: 'pop' | 'peek') => body(method, [
  ['start', `    public Integer ${method}() {`],
  ...guard,
  ['loop', '        while (pushQueue.size() > 1) {'],
  ['transfer', '            popQueue.offer(pushQueue.poll());'],
  ['loop-end', '        }'],
  ['top', `        int top = pushQueue.${method === 'pop' ? 'poll' : 'peek'}();`],
  ...(method === 'peek' ? [['preserve', '        popQueue.offer(pushQueue.poll());'] as [string, string]] : []),
  ...swap,
  ['return', '        return top;'],
  close,
  space,
])

const popFriendlyRead = (method: 'pop' | 'peek') => body(method, [
  ['start', `    public Integer ${method}() {`],
  ...guard,
  ['return', `        return pushQueue.${method === 'pop' ? 'poll' : 'peek'}();`],
  close,
  space,
])

const footer = [
  row('isEmpty-start', '    public boolean isEmpty() {'),
  row('isEmpty-return', '        return pushQueue.isEmpty();'),
  row('isEmpty-close', '    }'),
  row('class-close', '}'),
]

export const source = {
  push: [
    ...header('PushFriendlyStack'),
    ...body('push', [
      ['start', '    public void push(int value) {'],
      ['offer', '        pushQueue.offer(value);'],
      close,
      space,
    ]),
    ...pushFriendlyRead('pop'),
    ...pushFriendlyRead('peek'),
    ...footer,
  ],
  pop: [
    ...header('PopFriendlyStack'),
    ...body('push', [
      ['start', '    public void push(int value) {'],
      ['offer', '        popQueue.offer(value);'],
      ['loop', '        while (!pushQueue.isEmpty()) {'],
      ['transfer', '            popQueue.offer(pushQueue.poll());'],
      ['loop-end', '        }'],
      ...swap,
      close,
      space,
    ]),
    ...popFriendlyRead('pop'),
    ...popFriendlyRead('peek'),
    ...footer,
  ],
}

export const javaText = (strategy: Strategy) => source[strategy].map(line => line.text).join('\n')
