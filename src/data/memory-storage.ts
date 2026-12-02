/** An in-memory Storage for tests, recording which keys were written. */
export function memoryStorage(initial: Record<string, string> = {}): Storage & { writes: string[] } {
  const values = new Map(Object.entries(initial))
  const writes: string[] = []
  return {
    writes,
    get length() {
      return values.size
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => void values.delete(key),
    setItem: (key, value) => {
      writes.push(key)
      values.set(key, value)
    },
  }
}
