export interface BatchProcessorConfig {
  batchSize: number;
  delayMs: number; // Rate limiting
  maxRetries: number;
}

export class BatchProcessor {
  private config: BatchProcessorConfig;

  constructor(
    config: BatchProcessorConfig = {
      batchSize: 10,
      delayMs: 1000,
      maxRetries: 3,
    },
  ) {
    this.config = config;
  }

  async processBatch<T, R>(
    items: T[],
    processor: (item: T) => Promise<R>,
    onProgress?: (processed: number, total: number) => void,
  ): Promise<R[]> {
    const results: R[] = [];

    for (let i = 0; i < items.length; i += this.config.batchSize) {
      const batch = items.slice(i, i + this.config.batchSize);

      try {
        const batchResults = await Promise.all(
          batch.map((item) => this.retryWrapper(processor, item)),
        );

        results.push(...batchResults);

        if (onProgress) {
          onProgress(
            Math.min(i + this.config.batchSize, items.length),
            items.length,
          );
        }
      } catch (error: any) {
        throw new Error(
          `Batch processing failed at index ${i}: ${error.message}`,
        );
      }

      if (i + this.config.batchSize < items.length) {
        await this.delay(this.config.delayMs);
      }
    }

    return results;
  }

  private async retryWrapper<T, R>(
    processor: (item: T) => Promise<R>,
    item: T,
  ): Promise<R> {
    let lastError: Error;

    for (let attempt = 0; attempt < this.config.maxRetries; attempt++) {
      try {
        return await processor(item);
      } catch (error: any) {
        lastError = error;

        if (attempt < this.config.maxRetries - 1) {
          await this.delay(Math.pow(2, attempt) * 1000);
        }
      }
    }

    throw lastError!;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
