// The build-time catalogue. The Vite plugin parses config/llm/*.yaml and emits this
// JSON, so the browser never ships a YAML parser.
import catalog from 'virtual:llm-catalog';
import type { PublicLlmCatalog } from './catalog.ts';

export const llmCatalog: PublicLlmCatalog = catalog;
