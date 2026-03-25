export interface AllocatedTokenBudget {
  symbolBudget: number;
  snippetBudget: number;
  flowBudget: number;
  summaryBudget: number;
  totalBudget: number;
}

export class TokenAllocator {
  private readonly minBudget = 400;

  allocate(totalBudget: number): AllocatedTokenBudget {
    const safeBudget = Math.max(this.minBudget, totalBudget);

    return {
      symbolBudget: Math.floor(safeBudget * 0.35),
      snippetBudget: Math.floor(safeBudget * 0.35),
      flowBudget: Math.floor(safeBudget * 0.15),
      summaryBudget: Math.floor(safeBudget * 0.15),
      totalBudget: safeBudget,
    };
  }

  estimateTokens(text: string): number {
    if (!text) return 0;
    return Math.ceil(text.length / 4);
  }

  truncateToBudget(text: string, tokenBudget: number): string {
    if (!text) return "";
    const charBudget = Math.max(0, tokenBudget * 4);
    if (text.length <= charBudget) {
      return text;
    }
    return `${text.slice(0, Math.max(0, charBudget - 3))}...`;
  }
}
