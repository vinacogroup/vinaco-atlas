import { Intent } from './IntentDetector.js';

export interface RetrievalStrategy {
  maxDepth: number;
  includeTests: boolean;
  priorityEdges: Array<'CALLS' | 'IMPORTS' | 'EXTENDS' | 'IMPLEMENTS' | 'CONTAINS_REL'>;
  expansionMode: 'breadth' | 'depth';
}

export class IntentStrategy {
  getStrategy(intent: Intent): RetrievalStrategy {
    switch (intent) {
      case Intent.DEBUG:
        return {
          maxDepth: 3,
          includeTests: true,
          priorityEdges: ['CALLS', 'IMPORTS'],
          expansionMode: 'depth',
        };
      case Intent.FEATURE_DEVELOPMENT:
        return {
          maxDepth: 2,
          includeTests: false,
          priorityEdges: ['IMPORTS', 'EXTENDS', 'IMPLEMENTS'],
          expansionMode: 'breadth',
        };
      case Intent.REFACTOR:
        return {
          maxDepth: 2,
          includeTests: true,
          priorityEdges: ['CALLS', 'IMPORTS'],
          expansionMode: 'breadth',
        };
      case Intent.EXPLORATION:
      default:
        return {
          maxDepth: 1,
          includeTests: false,
          priorityEdges: ['CONTAINS_REL', 'IMPORTS'],
          expansionMode: 'breadth',
        };
    }
  }
}
