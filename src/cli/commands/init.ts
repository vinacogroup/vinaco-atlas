import * as fs from 'fs/promises';
import * as path from 'path';
import {
  CURSOR_RULE_FILE,
  OPENCODE_RULE_FILE,
  cursorRuleTemplate,
  opencodeRuleTemplate,
} from '../../init/providers/templates.js';

type Provider = 'cursor' | 'opencode';

interface InitOptions {
  provider?: Provider;
  force?: boolean;
  dryRun?: boolean;
}

async function ensureParentDir(filePath: string) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function writeRuleFile(filePath: string, content: string, force = false, dryRun = false) {
  const exists = await fileExists(filePath);

  if (exists && !force) {
    console.log(`ℹ️  Rule file already exists: ${filePath}`);
    console.log('   Use --force to overwrite.');
    return;
  }

  if (dryRun) {
    console.log(`🧪 [dry-run] Would ${exists ? 'overwrite' : 'create'}: ${filePath}`);
    return;
  }

  await ensureParentDir(filePath);
  await fs.writeFile(filePath, content, 'utf-8');
  console.log(`✅ ${exists ? 'Updated' : 'Created'} rule file: ${filePath}`);
}

export async function initCommand(options: InitOptions) {
  const provider = options.provider;

  if (!provider || !['cursor', 'opencode'].includes(provider)) {
    console.error('❌ Invalid or missing provider. Use: --provider <cursor|opencode>');
    return;
  }

  const cwd = process.cwd();
  const force = Boolean(options.force);
  const dryRun = Boolean(options.dryRun);

  console.log(`🛠️  Initializing CodeAtlas workflow for provider: ${provider}`);
  console.log(`📁 Target workspace: ${cwd}`);

  if (provider === 'cursor') {
    const target = path.join(cwd, CURSOR_RULE_FILE);
    await writeRuleFile(target, cursorRuleTemplate(), force, dryRun);
  }

  if (provider === 'opencode') {
    const target = path.join(cwd, OPENCODE_RULE_FILE);
    await writeRuleFile(target, opencodeRuleTemplate(), force, dryRun);
  }

  console.log('✨ Init complete.');
}