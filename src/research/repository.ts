export interface SourcePin {
  repository: string;
  commit: string;
}

export interface RepositoryFile {
  path: string;
  blob: string;
}

export interface Snapshot {
  id: string;
  source: 'github' | 'fixture';
  repository: string;
  commit: string;
  files: RepositoryFile[];
  truncated: boolean;
  capturedAt: string;
}

type GitHubRequest = typeof fetch;

const fullSha = /^[a-f0-9]{40}$/;
const safePath = /^(?!\/)[a-zA-Z0-9._/@+ -]{1,240}$/;
const sensitivePath = /(?:^|\/)(?:\.git|\.env[^/]*|.*(?:credential|secret|password|private.key)[^/]*)(?:\/|$)|\.(?:pem|key|p12|pfx)$/i;
const maximumFiles = 500;

function safeFile(path: string) {
  return safePath.test(path) && !sensitivePath.test(path) &&
    path.split('/').every((part) => part !== '.' && part !== '..' && part.length > 0);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}

export function isRepositoryFile(value: unknown): value is RepositoryFile {
  return isObject(value) && typeof value.path === 'string' && safeFile(value.path) &&
    typeof value.blob === 'string' && fullSha.test(value.blob);
}

export function makePin(repository: string, commit: string): SourcePin | null {
  const source = repository.trim().replace(/^https:\/\/github\.com\//i, '').replace(/\/$/, '');
  const parts = source.split('/');
  const owner = parts[0];
  const name = parts[1];
  const sha = commit.trim().toLowerCase();

  if (parts.length !== 2 || !/^[\da-z](?:[\da-z-]{0,38})$/i.test(owner) ||
      !/^[\w.-]{1,100}$/.test(name) || name === '.' || name === '..' || !fullSha.test(sha)) {
    return null;
  }
  return { repository: source.toLowerCase(), commit: sha };
}

export function snapshotId(source: Snapshot['source'], pin: SourcePin) {
  return `${source}:${pin.repository}@${pin.commit}`;
}

export function githubFileUrl(snapshot: Snapshot, path: string) {
  return `https://github.com/${snapshot.repository}/blob/${snapshot.commit}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

export function isRouteCandidate(path: string) {
  return /(?:^|\/)(?:pages|routes)\/(?!api\/)[\w./@-]+\.(?:[jt]sx?|vue|svelte|astro)$/.test(path) ||
    /(?:^|\/)app\/(?:.*\/)?page\.[jt]sx?$/.test(path);
}

async function readGitHubJson(url: string, request: GitHubRequest, signal?: AbortSignal): Promise<unknown> {
  const response = await request(url, {
    method: 'GET',
    headers: { Accept: 'application/vnd.github+json' },
    credentials: 'omit',
    redirect: 'error',
    signal,
  });
  if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}. Check that the public repository and pinned commit are available.`);
  return response.json();
}

export async function fetchGitHubSnapshot(
  scope: SourcePin,
  request: GitHubRequest = fetch,
  signal?: AbortSignal,
): Promise<Snapshot> {
  const api = `https://api.github.com/repos/${scope.repository}/git`;
  const commit = await readGitHubJson(`${api}/commits/${scope.commit}`, request, signal);
  if (!isObject(commit) || commit.sha !== scope.commit || !isObject(commit.tree) ||
      typeof commit.tree.sha !== 'string' || !fullSha.test(commit.tree.sha)) {
    throw new Error('GitHub did not return the requested commit and a valid tree revision.');
  }

  const treeSha = commit.tree.sha;
  const tree = await readGitHubJson(`${api}/trees/${treeSha}?recursive=1`, request, signal);
  if (!isObject(tree) || tree.sha !== treeSha || typeof tree.truncated !== 'boolean' || !Array.isArray(tree.tree)) {
    throw new Error('GitHub did not return a valid pinned tree.');
  }

  const files = new Map<string, RepositoryFile>();
  for (const entry of tree.tree) {
    if (!isObject(entry) || entry.type !== 'blob' || (entry.mode !== '100644' && entry.mode !== '100755')) continue;
    const file = { path: entry.path, blob: entry.sha };
    if (isRepositoryFile(file)) {
      const previous = files.get(file.path);
      if (previous && previous.blob !== file.blob) throw new Error('GitHub returned conflicting file references.');
      files.set(file.path, file);
    }
  }

  return {
    id: snapshotId('github', scope),
    source: 'github',
    ...scope,
    files: [...files.values()].sort((left, right) => left.path.localeCompare(right.path)).slice(0, maximumFiles),
    truncated: tree.truncated || files.size > maximumFiles,
    capturedAt: new Date().toISOString(),
  };
}

const fixturePin = { repository: 'example/storefront', commit: '1'.repeat(40) };

export function sampleSnapshot(): Snapshot {
  return {
    id: snapshotId('fixture', fixturePin),
    source: 'fixture',
    ...fixturePin,
    files: ['app/cart/page.tsx', 'app/checkout/page.tsx', 'app/page.tsx', 'src/components/OrderSummary.tsx', 'tests/checkout.spec.ts'].map(
      (path, index) => ({ path, blob: String(index + 1).repeat(40) }),
    ),
    truncated: false,
    capturedAt: new Date().toISOString(),
  };
}
