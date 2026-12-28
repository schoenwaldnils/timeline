import type { ResolvedRelation } from './boundaries'
import type { Constraint } from './constraints'
import { Constraints } from './constraints'
import type { SequenceEntry, SequenceLayoutOptions } from './types'

/** A horizontal position, as a node of the constraints. */
type Point = number

/** Translates "starts right of" and "overlaps" into distances between starts and ends. */
export class Canvas {
  readonly constraints = new Constraints()
  readonly starts: Point[]
  readonly ends: Point[]
  /** The width each label needs. */
  readonly widths: number[]

  constructor(
    entries: SequenceEntry[],
    readonly options: SequenceLayoutOptions,
  ) {
    this.widths = entries.map((entry) => options.measure(entry))
    this.starts = entries.map(() => this.createPoint())
    this.ends = entries.map(() => this.createPoint())
    this.widths.forEach((width, index) => this.add(this.starts[index], this.ends[index], width))
  }

  createPoint(): Point {
    return this.constraints.createNode()
  }

  /** Keeps `to` at least `distance` right of `from`, unless earlier constraints forbid it. */
  add(from: Point, to: Point, distance: number): boolean {
    return this.constraints.add({ from, to, distance })
  }

  addRelation({ entry, target, statement }: ResolvedRelation): boolean {
    if (statement.relation === 'after') return this.addSequence(target, entry)
    if (statement.relation === 'before') return this.addSequence(entry, target)
    if (entry === target) return true
    return this.constraints.add(this.startsWithin(entry, target), this.startsWithin(target, entry))
  }

  /** Lets an entry start visibly before another one ends. */
  addStartWithin(entry: number, other: number): boolean {
    return this.constraints.add(this.startsWithin(entry, other))
  }

  /** Keeps an entry as wide as its label, unless something else needs it to be wider. */
  limitWidth(entry: number): boolean {
    return this.add(this.ends[entry], this.starts[entry], -this.widths[entry])
  }

  startPosition(entry: number): number {
    return this.constraints.positionOf(this.starts[entry])
  }

  endPosition(entry: number): number {
    return this.constraints.positionOf(this.ends[entry])
  }

  private addSequence(earlier: number, later: number): boolean {
    return this.add(this.ends[earlier], this.starts[later], this.options.gap)
  }

  private startsWithin(entry: number, other: number): Constraint {
    return { from: this.starts[entry], to: this.ends[other], distance: this.options.stagger }
  }
}
