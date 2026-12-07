import { closeSync, constants, fstatSync, openSync, readSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const maxKeyBytes = 4_096;

function readPrivateFile(path: string): string {
  const uid = process.getuid?.();
  if (uid === undefined || !isAbsolute(path)) throw new Error('A private absolute credential path is required.');
  const directory = realpathSync(dirname(path));
  const workspace = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
  const file = resolve(directory, basename(path));
  const fromWorkspace = relative(workspace, file);
  if (!fromWorkspace || (fromWorkspace !== '..' && !fromWorkspace.startsWith('..' + sep) && !isAbsolute(fromWorkspace))) {
    throw new Error('Provider credential files must be outside the worktree.');
  }
  const parent = statSync(directory);
  if (parent.uid !== uid || (parent.mode & 0o077) !== 0) throw new Error('Provider credential directory must be private.');

  // Inspect the opened file so a symlink or a swapped path cannot bypass the mode check.
  const descriptor = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const info = fstatSync(descriptor);
    if (!info.isFile() || info.uid !== uid || info.nlink !== 1 || (info.mode & 0o077) !== 0 || info.size > maxKeyBytes) {
      throw new Error('Provider credential file must be a private regular file.');
    }
    const buffer = Buffer.alloc(maxKeyBytes + 1);
    const bytes = readSync(descriptor, buffer, 0, buffer.length, 0);
    if (bytes > maxKeyBytes) throw new Error('Provider credential file is too large.');
    return buffer.toString('utf8', 0, bytes);
  } finally {
    closeSync(descriptor);
  }
}

export function readProviderKey(env: Readonly<Record<string, string | undefined>>, name: string): string | undefined {
  const path = env[name + '_FILE'];
  const value = path === undefined ? env[name] : readPrivateFile(path);
  if (value === undefined) return undefined;
  const key = value.trim();
  if (!/^[\x21-\x7e]+$/.test(key) || key.length > maxKeyBytes) throw new Error('Invalid provider credential.');
  return key;
}
