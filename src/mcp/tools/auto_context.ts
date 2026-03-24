import { Intent, IntentDetector } from '../../context/intent/IntentDetector.js';
import { sessionMemory } from '../../context/session/SessionMemory.js';
import { ContextCompressor, CompressionLevel } from '../../context/compression/ContextCompressor.js';
import { StorageManager } from '../../graph/storage/StorageManager.js';
import { HybridQueryEngine } from '../../query/HybridQueryEngine.js';

export async function autoContextTool(params: {
  sessionId: string;
  intent?: keyof typeof Intent;
  focus?: string;
  repo?: string;
  limit?: number;
  compressionLevel?: CompressionLevel;
}) {
  if (!params.sessionId || typeof params.sessionId !== 'string') {
    return { error: 'sessionId is required and must be a string' };
  }

  const focus = params.focus || 'current context';
  const detector = new IntentDetector();
  const state = sessionMemory.getOrCreate(params.sessionId);
  const intent = params.intent ? Intent[params.intent] : await detector.detectIntent(focus, state.lastQueries);

  const storageManager = new StorageManager('~/.code-atlas/registry.json');
  const storage = await storageManager.getStorage(params.repo || process.cwd());
  const engine = new HybridQueryEngine(storage, sessionMemory);

  const results = await engine.query({
    query: focus,
    intent,
    sessionId: params.sessionId,
    limit: params.limit || 20,
  });

  const compressor = new ContextCompressor();
  const context = await compressor.compress(
    results,
    params.compressionLevel || CompressionLevel.FUNCTION,
  );

  results.forEach((node) => sessionMemory.addQueriedNode(params.sessionId, node.id));
  sessionMemory.addQuery(params.sessionId, focus);

  return {
    intent,
    nodes: results.map((node) => ({
      id: node.id,
      name: node.name,
      type: node.type,
      filePath: node.filePath,
      summary: '',
      score: node.score,
    })),
    context,
  };
}
