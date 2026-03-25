import * as fs from "fs/promises";
import * as os from "os";
import * as path from "path";
import { AnalyticsConfig } from "./types.js";

const DEFAULT_CONFIG: AnalyticsConfig = {
  baseline: "hybrid-self-plus-target",
  weights: {
    timeLeverage: 0.4,
    tokenLeverage: 0.3,
    taskAcceleration: 0.2,
    reliabilityConfidence: 0.1,
  },
  targets: {
    compositeLeverageScore: 65,
    tokenEfficiencyGain: 55,
    tasksAccelerated: 50,
    debugMttrImprovement: 25,
  },
};

export class AnalyticsConfigStore {
  private readonly configPath: string;

  constructor(fileName = "analytics-config.json") {
    this.configPath = path.join(os.homedir(), ".code-atlas", fileName);
  }

  async getConfig(): Promise<AnalyticsConfig> {
    await this.ensureFile();
    try {
      const content = await fs.readFile(this.configPath, "utf8");
      const parsed = JSON.parse(content) as Partial<AnalyticsConfig>;
      return this.mergeWithDefaults(parsed);
    } catch {
      await this.writeConfig(DEFAULT_CONFIG);
      return DEFAULT_CONFIG;
    }
  }

  async updateConfig(
    nextConfig: Partial<AnalyticsConfig>,
  ): Promise<AnalyticsConfig> {
    const current = await this.getConfig();
    const merged = this.mergeWithDefaults({
      ...current,
      ...nextConfig,
      weights: {
        ...current.weights,
        ...nextConfig.weights,
      },
      targets: {
        ...current.targets,
        ...nextConfig.targets,
      },
    });

    this.validate(merged);
    await this.writeConfig(merged);
    return merged;
  }

  private async ensureFile() {
    await fs.mkdir(path.dirname(this.configPath), { recursive: true });
    try {
      await fs.access(this.configPath);
    } catch {
      await this.writeConfig(DEFAULT_CONFIG);
    }
  }

  private async writeConfig(config: AnalyticsConfig) {
    await fs.writeFile(this.configPath, JSON.stringify(config, null, 2));
  }

  private mergeWithDefaults(
    config?: Partial<AnalyticsConfig>,
  ): AnalyticsConfig {
    return {
      baseline: "hybrid-self-plus-target",
      weights: {
        ...DEFAULT_CONFIG.weights,
        ...(config?.weights || {}),
      },
      targets: {
        ...DEFAULT_CONFIG.targets,
        ...(config?.targets || {}),
      },
    };
  }

  private validate(config: AnalyticsConfig) {
    const weightValues = Object.values(config.weights);
    const total = weightValues.reduce((sum, value) => sum + value, 0);

    if (weightValues.some((value) => value < 0 || value > 1)) {
      throw new Error("Weight values must be between 0 and 1");
    }

    if (Math.abs(total - 1) > 0.01) {
      throw new Error("Weight values must sum to 1");
    }

    const targetValues = Object.values(config.targets);
    if (targetValues.some((value) => value < 0 || value > 100)) {
      throw new Error("Target values must be between 0 and 100");
    }
  }
}
