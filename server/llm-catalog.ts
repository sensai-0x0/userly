// Server-side YAML loading for the LLM catalogue. Paths are resolved from this module,
// never from the process working directory, so the service boots from any directory.
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { loadLlmCatalog, LlmCatalogError, type LlmCatalog } from '../src/llm/catalog.ts';

export const llmConfigDirectory = new URL('../config/llm/', import.meta.url);

export interface CatalogFiles {
  readonly providers: URL;
  readonly models: URL;
}

export const defaultCatalogFiles: CatalogFiles = {
  providers: new URL('providers.yaml', llmConfigDirectory),
  models: new URL('models.yaml', llmConfigDirectory),
};

function readYaml(file: URL): unknown {
  try {
    return parse(readFileSync(file, 'utf8'));
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'unreadable';
    throw new LlmCatalogError('Could not read ' + file.pathname + '. ' + reason);
  }
}

/** Read and validate both catalogue files. Throws a redacted LlmCatalogError. */
export function readLlmCatalog(files: CatalogFiles = defaultCatalogFiles): LlmCatalog {
  return loadLlmCatalog(readYaml(files.providers), readYaml(files.models));
}
