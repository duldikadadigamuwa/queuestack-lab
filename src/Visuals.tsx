import { useId, useLayoutEffect, useRef, type RefObject } from 'react'
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { ArrowDown, ArrowLeft, ArrowUp } from 'lucide-react'
import { lifoOrder, type Frame, type Item, type Lane, type State } from './engine'

type TilePosition = { box: DOMRect; value: number; lane: Lane; element: HTMLElement }

function useQueueMotion(root: RefObject<HTMLDivElement | null>, frame: Frame, speed: number) {
  const prior = useRef<Map<number, TilePosition> | null>(null)
  const reduced = useReducedMotion()
  useLayoutEffect(() => {
    const stage = root.current
    if (!stage) return
    const animation = frame.animation
    if (animation && 'id' in animation) {
      const targetLane = animation.to ?? animation.from
      const track = stage.querySelector<HTMLElement>(`[data-queue-track="${targetLane}"]`)
      if (track) track.scrollLeft = animation.to === undefined ? 0 : track.scrollWidth
    }
    const next = new Map<number, TilePosition>()
    for (const element of stage.querySelectorAll<HTMLElement>('[data-queue-tile]')) {
      next.set(Number(element.dataset.queueTile), {
        box: element.getBoundingClientRect(), value: Number(element.dataset.value),
        lane: Number(element.dataset.lane) as Lane, element,
      })
    }
    const last = prior.current
    prior.current = next
    if (reduced || !last || last.size === 0 && !frame.animation || !stage.animate) return
    const animations: Animation[] = []
    const flyers: HTMLElement[] = []
    const duration = Math.max(170, Math.min(640, 570 / speed))
    const easing = 'cubic-bezier(.25,.75,.25,1)'

    function fly(from: TilePosition, to: TilePosition, direction: 'move' | 'out') {
      const flyer = document.createElement('div')
      const { left, top, width, height } = from.box
      flyer.className = `tile queue-flyer ${from.element.dataset.tone ?? 'tone-push'} ${String(from.value).length >= 5 ? 'long-number' : ''}`
      flyer.textContent = String(from.value)
      flyer.setAttribute('aria-hidden', 'true')
      flyer.style.cssText = `left:${left}px;top:${top}px;width:${width}px;height:${height}px`
      const overlay = document.fullscreenElement ?? document.body
      overlay.append(flyer)
      flyers.push(flyer)
      const x = to.box.left - left
      const y = to.box.top - top
      const flight = flyer.animate([
        { transform: 'translate(0, 0)', opacity: 1 },
        { transform: `translate(${x * .5 + 24}px, ${y * .5}px) scale(1.06)`, opacity: .98, offset: .48 },
        { transform: `translate(${x}px, ${y}px)`, opacity: direction === 'out' ? 0 : 1 },
      ], { duration, easing, fill: 'both' })
      flight.onfinish = () => flyer.remove()
      animations.push(flight)
    }

    for (const [id, after] of next) {
      const before = last.get(id)
      if (before?.lane !== undefined && before.lane !== after.lane) {
        fly(before, after, 'move')
        animations.push(after.element.animate([{ opacity: 0 }, { opacity: 0, offset: .85 }, { opacity: 1 }], { duration, fill: 'backwards' }))
      } else if (before && Math.abs(before.box.left - after.box.left) > 1) {
        const offset = before.box.left - after.box.left
        animations.push(after.element.animate([{ transform: `translateX(${offset}px)` }, { transform: 'translateX(0)' }], { duration, easing }))
      } else if (!before) {
        animations.push(after.element.animate([
          { opacity: 0, transform: 'translate(52px, 0) scale(.9)' },
          { opacity: 1, transform: 'translate(0, 0) scale(1)' },
        ], { duration, easing }))
      }
    }
    if (frame.animation?.kind === 'remove') {
      const before = last.get(frame.animation.id)
      if (before && !next.has(frame.animation.id)) {
        const target = { ...before, box: new DOMRect(before.box.left - 76, before.box.top - 16, before.box.width, before.box.height) }
        fly(before, target, 'out')
      }
    }

    return () => {
      animations.forEach(animation => animation.cancel())
      flyers.forEach(flyer => flyer.remove())
    }
  }, [frame, reduced, root, speed])
}

function Tile({ item, lane, tone, active }: { item: Item; lane: Lane; tone: string; active: boolean }) {
  return (
    <div
      className={`tile queue-tile ${tone} ${active ? 'tile-active' : ''} ${String(item.value).length >= 5 ? 'long-number' : ''}`}
      data-queue-tile={item.id} data-lane={lane} data-value={item.value} data-tone={tone}
      title={String(item.value)}
    >{item.value}</div>
  )
}

export function QueueLanes({ frame, speed }: { frame: Frame; speed: number }) {
  const root = useRef<HTMLDivElement>(null)
  const group = useId()
  const reduced = useReducedMotion()
  useQueueMotion(root, frame, speed)
  const transition = { duration: reduced ? 0 : Math.min(.5, .43 / speed) }
  return (
    <div className="queue-lanes" ref={root}>
      <LayoutGroup id={group}>
        {([0, 1] as const).map(lane => {
          const isPush = frame.state.pushRef === lane
          const isPop = frame.state.popRef === lane
          const tone = isPush ? 'tone-push' : isPop ? 'tone-pop' : 'tone-neutral'
          const items = frame.state.lanes[lane]
          const reference = isPush && isPop ? 'Push Queue · Pop Queue' : isPush ? 'Push Queue' : isPop ? 'Pop Queue' : 'Saved in temp'
          return (
            <section className={`queue-lane ${tone}`} key={lane} aria-label={reference}>
              <h2 className="lane-heading" aria-label={reference}>
                {isPush && <motion.span layoutId="push-reference" className="push-reference" transition={transition}>Push Queue</motion.span>}
                {isPush && isPop && <span className="shared-reference" aria-hidden="true">·</span>}
                {isPop && <motion.span layoutId="pop-reference" className="pop-reference" transition={transition}>Pop Queue</motion.span>}
                {!isPush && !isPop && <span className="temp-reference">Saved in temp</span>}
              </h2>
              <p className="structure-caption">
                <span><strong>FIFO</strong> — First In, First Out</span>
                Elements enter from the Rear. Elements leave from the Front.
              </p>
              <div className="queue-track" role="list" data-queue-track={lane} aria-label={`${reference} from front to rear`}>
                {items.length ? items.map(item => (
                  <div className="tile-wrap" role="listitem" key={item.id}>
                    <Tile item={item} lane={lane} tone={tone} active={frame.animation?.kind === 'peek' && frame.animation.id === item.id} />
                  </div>
                )) : <div className="queue-empty">Empty</div>}
              </div>
              <div className="lane-direction">
                <span><ArrowLeft size={15} aria-hidden="true" /> Front</span>
                <span>Rear <ArrowLeft size={15} aria-hidden="true" /></span>
              </div>
            </section>
          )
        })}
      </LayoutGroup>
    </div>
  )
}

export function StackView({ lanes, speed }: { lanes: State['lanes']; speed: number }) {
  const items = lifoOrder(lanes)
  const top = items[0]?.id
  const well = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const distance = reduced ? 0 : -20
  const transition = { duration: reduced ? 0 : Math.min(.43, .34 / speed), ease: 'easeOut' as const }

  useLayoutEffect(() => {
    if (well.current) well.current.scrollTop = 0
  }, [top])

  return (
    <section className="logical-stack" aria-label="Stack" aria-describedby="stack-caption">
      <h2 className="lane-heading">Stack</h2>
      <p className="structure-caption" id="stack-caption">
        <span><strong>LIFO</strong> — Last In, First Out</span>
        Elements enter and leave from the Top.
      </p>
      <div className="stack-direction">
        <ArrowDown size={15} aria-hidden="true" />
        <span>TOP</span>
        <ArrowUp size={15} aria-hidden="true" />
      </div>
      <div className="stack-well" ref={well} tabIndex={0} aria-label="Stack elements, top first">
        <ol className="stack-values" role="list">
          <AnimatePresence initial={false} mode="popLayout">
            {items.map(item => (
              <motion.li
                className={`tile stack-tile${String(item.value).length >= 5 ? ' long-number' : ''}`}
                data-stack-tile={item.id}
                key={item.id}
                layout={reduced ? false : 'position'}
                initial={{ y: distance, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: distance, opacity: 0 }}
                transition={transition}
              >
                {item.value}
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
        {!items.length && <span className="stack-empty">Empty</span>}
      </div>
    </section>
  )
}
