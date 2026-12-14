// One indexer per database file. Two would both write where they are and overwrite each
// other's position, so the second one refuses to start.
//
// The lock is a file next to the database holding the owner's host and process id. A lock left
// by a process that is gone (crash, power loss) is taken over; one from another host is not,
// since there is no way to see whether that process still runs (the database should be on a
// local disk anyway: SQLite's own locking is unreliable on network file systems).
import { closeSync, mkdirSync, openSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { dirname } from 'node:path';

export class AlreadyRunning extends Error {}

interface Owner {
  host: string;
  pid: number;
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0); // signal 0 only checks the process exists
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'; // exists, owned by someone else
  }
}

function readOwner(path: string): Owner | null {
  try {
    const owner = JSON.parse(readFileSync(path, 'utf8')) as Partial<Owner>;
    return typeof owner.host === 'string' && Number.isInteger(owner.pid) ? (owner as Owner) : null;
  } catch {
    return null;
  }
}

/** Takes `<dbPath>.lock` and returns the function that gives it back. Throws AlreadyRunning. */
export function lockDatabase(dbPath: string): () => void {
  const path = `${dbPath}.lock`;
  const me: Owner = { host: hostname(), pid: process.pid };
  mkdirSync(dirname(path), { recursive: true });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fd = openSync(path, 'wx'); // fails if the file exists
      writeFileSync(fd, JSON.stringify(me));
      closeSync(fd);
      let released = false;
      return () => {
        if (released) return;
        released = true;
        const owner = readOwner(path);
        if (owner?.host === me.host && owner.pid === me.pid) unlinkSync(path);
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
    const owner = readOwner(path);
    if (owner && owner.host !== me.host) {
      throw new AlreadyRunning(`${path} belongs to host ${owner.host}; delete it only if no indexer runs there`);
    }
    if (owner && isAlive(owner.pid)) {
      throw new AlreadyRunning(`another indexer (process ${owner.pid}) is using ${dbPath}`);
    }
    // Left behind by a process that is gone, or half written: take it over.
    try {
      unlinkSync(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  throw new AlreadyRunning(`another indexer took ${path} at the same time`);
}
