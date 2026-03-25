import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";
import * as readline from "readline";

async function pathExists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function promptConfirm(message: string): Promise<boolean> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(message, (answer) => {
      rl.close();
      resolve(answer.toLowerCase() === "y" || answer.toLowerCase() === "yes");
    });
  });
}

export async function resetCommand(options: { confirm?: boolean }) {
  const homeDir = os.homedir();
  const graphDir = path.join(homeDir, ".code-atlas", "graph");
  const registryPath = path.join(homeDir, ".code-atlas", "registry.json");

  console.log("🗑️  CodeAtlas Reset");
  console.log(`   Graph directory: ${graphDir}`);
  console.log(`   Registry file: ${registryPath}`);
  console.log("");

  try {
    const graphExists = await pathExists(graphDir);
    const registryExists = await pathExists(registryPath);

    if (!graphExists && !registryExists) {
      console.log("✅ Nothing to reset. CodeAtlas data is already clean.");
      process.exit(0);
    }

    console.log("📋 Items to be deleted:");
    if (graphExists) {
      console.log("   - Graph directory");
    }
    if (registryExists) {
      console.log("   - Registry file");
    }
    console.log("");

    if (!options.confirm) {
      const confirmed = await promptConfirm(
        "⚠️  This will permanently delete all indexed repositories. Continue? (y/N) ",
      );
      if (!confirmed) {
        console.log("❌ Reset cancelled.");
        process.exit(0);
      }
    }

    console.log("");

    if (graphExists) {
      console.log("🗑️  Deleting graph directory...");
      await fs.rm(graphDir, { recursive: true, force: true });
      console.log("   ✅ Graph directory deleted");
    }

    if (registryExists) {
      console.log("🗑️  Deleting registry file...");
      await fs.rm(registryPath, { force: true });
      console.log("   ✅ Registry file deleted");
    }

    console.log("");
    console.log(
      "✅ Reset complete. All CodeAtlas graph data has been cleared.",
    );
    console.log(
      "   You can now re-index repositories with: code-atlas analyze <path>",
    );
    process.exit(0);
  } catch (error: any) {
    console.error("❌ Reset failed:", error.message);
    process.exit(1);
  }
}
