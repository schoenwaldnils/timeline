/** `to` lies at least `distance` right of `from`. A negative distance limits how far left it is. */
export type Constraint = { from: number; to: number; distance: number }

type Link = { to: number; distance: number }

/** Ignores rounding errors, which could otherwise keep a circle of distances moving forever. */
const TOLERANCE = 1e-6

/**
 * Finds the leftmost positions that respect a set of minimum distances. A constraint that cannot be
 * met together with the earlier ones is refused, so the order of adding is the priority.
 */
export class Constraints {
  private readonly outgoing: Link[][] = []
  /** Some solution for all nodes. It only serves to detect constraints that cannot be met. */
  private readonly solution: number[] = []
  /** The actual positions. -Infinity means that nothing holds the node in place yet. */
  private readonly positions: number[] = []

  createNode(): number {
    this.outgoing.push([])
    this.solution.push(0)
    this.positions.push(-Infinity)
    return this.outgoing.length - 1
  }

  positionOf(node: number): number {
    return this.positions[node]
  }

  /** Adds all constraints, or none of them if they cannot be met. */
  add(...constraints: Constraint[]): boolean {
    const previous = new Map<number, number>()
    const changed: Link[][] = []
    const isPossible = constraints.every(({ from, to, distance }) => {
      this.outgoing[from].push({ to, distance })
      changed.push(this.outgoing[from])
      // All was well before, so an endless circle must lead back to where the new link starts.
      return this.push(this.solution, [{ from, to, distance }], from, previous)
    })
    if (!isPossible) {
      previous.forEach((value, node) => (this.solution[node] = value))
      changed.forEach((links) => links.pop())
      return false
    }
    this.push(this.positions, constraints)
    return true
  }

  /** Holds the nodes at 0 or further right, together with everything that depends on them. */
  anchor(nodes: number[]): void {
    nodes.forEach((node) => (this.positions[node] = Math.max(this.positions[node], 0)))
    // From left to right nearly every node is final when it is reached, so a few passes are enough.
    const fromLeft = this.solution
      .map((_, node) => node)
      .sort((a, b) => this.solution[a] - this.solution[b])
    let hasMoved = true
    while (hasMoved) {
      hasMoved = false
      fromLeft.forEach((node) =>
        this.outgoing[node].forEach(({ to, distance }) => {
          const position = this.positions[node] + distance
          if (position <= this.positions[to] + TOLERANCE) return
          this.positions[to] = position
          hasMoved = true
        }),
      )
    }
  }

  /** Moves a node as far right as possible without moving any of the fixed nodes. */
  placeRightmost(node: number, isFixed: (node: number) => boolean): boolean {
    const distances = new Map([[node, 0]])
    const queue = [node]
    for (const from of queue) {
      if (from !== node && isFixed(from)) continue
      this.outgoing[from].forEach(({ to, distance }) => {
        const total = (distances.get(from) ?? 0) + distance
        if (total <= (distances.get(to) ?? -Infinity) + TOLERANCE) return
        distances.set(to, total)
        queue.push(to)
      })
    }

    const limits = [...distances]
      .filter(([other]) => other !== node && isFixed(other))
      .map(([from, distance]) => ({ from, to: node, distance: -distance }))
    if (!limits.length) return false
    const positionBy = ({ from, distance }: Constraint) => this.positions[from] + distance
    return this.add(limits.reduce((a, b) => (positionBy(b) < positionBy(a) ? b : a)))
  }

  /** Moves nodes right until the constraints hold. Returns false if `origin` would have to move. */
  private push(
    values: number[],
    constraints: Constraint[],
    origin?: number,
    previous?: Map<number, number>,
  ): boolean {
    const queue: number[] = []
    const waiting = new Set<number>()
    const move = (to: number, value: number): boolean => {
      if (value <= values[to] + TOLERANCE) return true
      if (to === origin) return false
      if (previous && !previous.has(to)) previous.set(to, values[to])
      values[to] = value
      if (!waiting.has(to)) queue.push(to)
      waiting.add(to)
      return true
    }

    if (!constraints.every(({ from, to, distance }) => move(to, values[from] + distance))) {
      return false
    }
    // `queue` grows while it is iterated.
    for (const node of queue) {
      waiting.delete(node)
      const isPossible = this.outgoing[node].every(({ to, distance }) =>
        move(to, values[node] + distance),
      )
      if (!isPossible) return false
    }
    return true
  }
}
