// Max heap with indexed replacement. Positive comparison means higher priority.
export class PriorityQueue<T extends { id: string }> {
  private heap: T[] = []
  private positions = new Map<string, number>()
  private compare: (a: T, b: T) => number
  constructor(compare: (a: T, b: T) => number) {
    this.compare = compare
  }
  get size() {
    return this.heap.length
  }
  private set(i: number, value: T) {
    this.heap[i] = value
    this.positions.set(value.id, i)
  }
  private swap(i: number, j: number) {
    const value = this.heap[i]
    this.set(i, this.heap[j])
    this.set(j, value)
  }
  private sink(i: number) {
    for (;;) {
      const left = i * 2 + 1,
        right = left + 1
      if (left >= this.size) return
      const child =
        right < this.size && this.compare(this.heap[right], this.heap[left]) > 0 ? right : left
      if (this.compare(this.heap[child], this.heap[i]) <= 0) return
      this.swap(child, i)
      i = child
    }
  }
  push(value: T) {
    let i = this.positions.get(value.id) ?? this.size
    this.set(i, value)
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2)
      if (this.compare(value, this.heap[parent]) <= 0) break
      this.swap(parent, i)
      i = parent
    }
    this.sink(i)
  }
  pop() {
    if (!this.size) return
    const first = this.heap[0],
      last = this.heap.pop()!
    this.positions.delete(first.id)
    if (this.size) {
      this.set(0, last)
      this.sink(0)
    }
    return first
  }
}
