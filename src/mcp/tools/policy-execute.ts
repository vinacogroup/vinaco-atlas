import { Intent, IntentDetector } from "../../context/intent/IntentDetector.js";
import { autoContextTool } from "./auto_context.js";
import { contextTool } from "./context.js";
import { impactTool } from "./impact.js";
import { queryTool } from "./query.js";
import { renameTool } from "./rename.js";

interface PolicyStepResult {
  tool: string;
  status: "success" | "error" | "skipped";
  output: any;
}

export async function policyExecuteTool(params: {
  sessionId: string;
  focus: string;
  repo?: string;
  intent?: keyof typeof Intent;
  maxSteps?: number;
  renameFrom?: string;
  renameTo?: string;
  taskId?: string;
}) {
  if (!params.sessionId || !params.focus) {
    return {
      error: "sessionId and focus are required",
      steps: [],
    };
  }

  const maxSteps = Math.min(5, Math.max(1, params.maxSteps || 3));
  const detectedIntent = params.intent
    ? Intent[params.intent]
    : await new IntentDetector(getIntentDetectorConfigFromEnv()).detectIntent(
        params.focus,
        [],
      );

  const plan = buildPolicyPlan(detectedIntent, params);
  const steps: PolicyStepResult[] = [];

  let seedSymbolName: string | undefined;

  for (const stage of plan.slice(0, maxSteps)) {
    try {
      if (stage === "auto_context") {
        const result = await autoContextTool({
          sessionId: params.sessionId,
          focus: params.focus,
          repo: params.repo,
          taskId: params.taskId,
          intent: detectedIntent as keyof typeof Intent,
        });
        seedSymbolName = result?.nodes?.[0]?.name;
        steps.push({
          tool: stage,
          status: result?.error ? "error" : "success",
          output: result,
        });
        continue;
      }

      if (stage === "query") {
        const result = await queryTool({
          query: params.focus,
          repo: params.repo,
          sessionId: params.sessionId,
          taskId: params.taskId,
          intent: detectedIntent,
          origin: "mcp_policy",
        } as any);
        seedSymbolName = result?.results?.[0]?.name;
        steps.push({
          tool: stage,
          status: result?.error ? "error" : "success",
          output: result,
        });
        continue;
      }

      if (stage === "impact") {
        if (!seedSymbolName) {
          steps.push({
            tool: stage,
            status: "skipped",
            output: { reason: "No seed symbol available" },
          });
          continue;
        }
        const direction =
          detectedIntent === Intent.REFACTOR ? "downstream" : "upstream";
        const result = await impactTool({
          target: seedSymbolName,
          direction,
          repo: params.repo,
          sessionId: params.sessionId,
          taskId: params.taskId,
          intent: detectedIntent,
        });
        steps.push({ tool: stage, status: "success", output: result });
        continue;
      }

      if (stage === "context") {
        if (!seedSymbolName) {
          steps.push({
            tool: stage,
            status: "skipped",
            output: { reason: "No seed symbol available" },
          });
          continue;
        }

        const result = await contextTool({
          name: seedSymbolName,
          repo: params.repo,
          sessionId: params.sessionId,
          taskId: params.taskId,
          intent: detectedIntent,
        });
        steps.push({
          tool: stage,
          status: result?.error ? "error" : "success",
          output: result,
        });
        continue;
      }

      if (stage === "rename") {
        if (!params.renameFrom || !params.renameTo) {
          steps.push({
            tool: stage,
            status: "skipped",
            output: { reason: "renameFrom/renameTo not provided" },
          });
          continue;
        }

        const result = await renameTool({
          oldName: params.renameFrom,
          newName: params.renameTo,
          dryRun: true,
          repo: params.repo,
          sessionId: params.sessionId,
          taskId: params.taskId,
          intent: detectedIntent,
        });
        steps.push({
          tool: stage,
          status: result?.error ? "error" : "success",
          output: result,
        });
      }
    } catch (error) {
      steps.push({
        tool: stage,
        status: "error",
        output: {
          error: error instanceof Error ? error.message : String(error),
        },
      });
      break;
    }
  }

  const successfulSteps = steps.filter(
    (step) => step.status === "success",
  ).length;

  return {
    intent: detectedIntent,
    executedSteps: steps.length,
    successfulSteps,
    maxSteps,
    steps,
  };
}

function buildPolicyPlan(
  intent: Intent,
  params: { renameFrom?: string; renameTo?: string },
): Array<"auto_context" | "query" | "impact" | "context" | "rename"> {
  if (intent === Intent.DEBUG) {
    return ["auto_context", "impact", "context"];
  }

  if (intent === Intent.REFACTOR) {
    return params.renameFrom && params.renameTo
      ? ["query", "impact", "rename"]
      : ["query", "impact", "context"];
  }

  if (intent === Intent.FEATURE_DEVELOPMENT) {
    return ["auto_context", "query", "context"];
  }

  return ["query", "context", "impact"];
}

function getIntentDetectorConfigFromEnv() {
  return {
    enabled: process.env.CODE_ATLAS_INTENT_LLM_ENABLED === "true",
    model: process.env.CODE_ATLAS_INTENT_LLM_MODEL || "gpt-4.1-mini",
    apiKey: process.env.CODE_ATLAS_INTENT_LLM_API_KEY,
    baseURL: process.env.CODE_ATLAS_INTENT_LLM_BASE_URL,
  };
}
