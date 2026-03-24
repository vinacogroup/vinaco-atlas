import OpenAI from "openai";

export enum Intent {
  DEBUG = "DEBUG",
  FEATURE_DEVELOPMENT = "FEATURE_DEVELOPMENT",
  REFACTOR = "REFACTOR",
  EXPLORATION = "EXPLORATION",
}

export interface IntentLLMConfig {
  model: string;
  apiKey?: string;
  baseURL?: string;
  enabled?: boolean;
}

export class IntentDetector {
  private client?: OpenAI;
  private config: IntentLLMConfig;

  constructor(config?: IntentLLMConfig) {
    this.config = {
      model: config?.model || "gpt-4.1-mini",
      apiKey: config?.apiKey,
      baseURL: config?.baseURL,
      enabled: config?.enabled || false,
    };

    if (this.config.enabled && this.config.apiKey) {
      this.client = new OpenAI({
        apiKey: this.config.apiKey,
        baseURL: this.config.baseURL,
      });
    }
  }

  async detectIntent(query: string, sessionHistory: string[] = []): Promise<Intent> {
    if (!query || typeof query !== "string") {
      return Intent.EXPLORATION;
    }

    if (!this.client) {
      return this.detectIntentHeuristic(query);
    }

    try {
      const response = await this.client.chat.completions.create({
        model: this.config.model,
        temperature: 0.1,
        messages: [
          {
            role: "system",
            content:
              "Classify user intent into exactly one of DEBUG, FEATURE_DEVELOPMENT, REFACTOR, EXPLORATION. Return only the label.",
          },
          {
            role: "user",
            content: `Query: ${query}\nRecent: ${sessionHistory.slice(-5).join(" | ")}`,
          },
        ],
      });

      const value = response.choices[0]?.message?.content?.trim() || "EXPLORATION";
      return this.parseIntent(value);
    } catch {
      return this.detectIntentHeuristic(query);
    }
  }

  detectIntentHeuristic(query: string): Intent {
    const lower = query.toLowerCase();

    if (/\b(bug|error|fix|crash|fail|broken|trace|debug)\b/.test(lower)) {
      return Intent.DEBUG;
    }

    if (/\b(add|create|implement|new|feature|build)\b/.test(lower)) {
      return Intent.FEATURE_DEVELOPMENT;
    }

    if (/\b(refactor|rename|move|reorganize|cleanup|improve structure)\b/.test(lower)) {
      return Intent.REFACTOR;
    }

    return Intent.EXPLORATION;
  }

  private parseIntent(raw: string): Intent {
    if (raw in Intent) {
      return Intent[raw as keyof typeof Intent];
    }

    if (raw.includes("DEBUG")) {
      return Intent.DEBUG;
    }
    if (raw.includes("FEATURE")) {
      return Intent.FEATURE_DEVELOPMENT;
    }
    if (raw.includes("REFACTOR")) {
      return Intent.REFACTOR;
    }

    return Intent.EXPLORATION;
  }
}
