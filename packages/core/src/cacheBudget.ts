export interface CacheBudgetLimits {
  readonly maxEntries: number;
  readonly maxMemoryBytes: number;
  readonly maxQueueDepth: number;
}

export interface CacheEntryMetadata {
  readonly key: string;
  readonly byteSize: number;
  readonly insertedAtMs: number;
  readonly lastAccessMs: number;
}

export interface CacheBudgetStats {
  readonly entryCount: number;
  readonly totalBytes: number;
  readonly peakBytes: number;
  readonly evictionCount: number;
  readonly rejectedOversizeCount: number;
  readonly droppedQueueCount: number;
}

export const DEFAULT_CACHE_BUDGET_LIMITS: CacheBudgetLimits = {
  maxEntries: 64,
  maxMemoryBytes: 32 * 1024 * 1024, // 32 MiB cap for local browser stability
  maxQueueDepth: 8
};

/**
 * Deterministic LRU + hard-byte-cap cache budget tracker (C44).
 * Prevents unbounded memory growth across long simulated or replay sessions.
 */
export class BoundedCacheBudget<T> {
  private readonly limits: CacheBudgetLimits;
  private readonly items = new Map<string, { value: T; meta: CacheEntryMetadata }>();
  private totalBytes = 0;
  private peakBytes = 0;
  private evictionCount = 0;
  private rejectedOversizeCount = 0;
  private droppedQueueCount = 0;

  public constructor(limits: Partial<CacheBudgetLimits> = {}) {
    this.limits = { ...DEFAULT_CACHE_BUDGET_LIMITS, ...limits };
  }

  public get maxQueueDepth(): number {
    return this.limits.maxQueueDepth;
  }

  public get(key: string, nowMs: number): T | undefined {
    const found = this.items.get(key);
    if (!found) return undefined;
    // Refresh LRU order
    this.items.delete(key);
    this.items.set(key, {
      value: found.value,
      meta: { ...found.meta, lastAccessMs: nowMs }
    });
    return found.value;
  }

  public put(key: string, value: T, byteSize: number, nowMs: number): boolean {
    if (!Number.isFinite(byteSize) || byteSize < 0 || byteSize > this.limits.maxMemoryBytes) {
      this.rejectedOversizeCount += 1;
      return false;
    }

    const existing = this.items.get(key);
    if (existing) {
      this.totalBytes -= existing.meta.byteSize;
      this.items.delete(key);
    }

    while (
      this.items.size >= this.limits.maxEntries ||
      this.totalBytes + byteSize > this.limits.maxMemoryBytes
    ) {
      const oldestKey = this.items.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = this.items.get(oldestKey)!;
      this.totalBytes -= oldest.meta.byteSize;
      this.items.delete(oldestKey);
      this.evictionCount += 1;
    }

    this.items.set(key, {
      value,
      meta: { key, byteSize, insertedAtMs: nowMs, lastAccessMs: nowMs }
    });
    this.totalBytes += byteSize;
    if (this.totalBytes > this.peakBytes) {
      this.peakBytes = this.totalBytes;
    }
    return true;
  }

  public recordQueueDrop(count = 1): void {
    this.droppedQueueCount += count;
  }

  public clear(): void {
    this.items.clear();
    this.totalBytes = 0;
  }

  public getStats(): CacheBudgetStats {
    return {
      entryCount: this.items.size,
      totalBytes: this.totalBytes,
      peakBytes: this.peakBytes,
      evictionCount: this.evictionCount,
      rejectedOversizeCount: this.rejectedOversizeCount,
      droppedQueueCount: this.droppedQueueCount
    };
  }
}
