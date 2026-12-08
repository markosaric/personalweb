// Checks (with curl) that every "Read more" link in Deep Dives lessons still resolves.
// Usage: npm run check:links [-- <lesson files or folders>]
// With no arguments it checks every lesson. Exits 1 if any link fails.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

const ROOT = 'src/content/learn/lessons';

async function files(path) {
  if (!(await stat(path)).isDirectory()) return path.endsWith('.md') ? [path] : [];
  const out = [];
  for (const e of await readdir(path)) out.push(...(await files(join(path, e))));
  return out;
}

const targets = process.argv.slice(2);
const all = (await Promise.all((targets.length ? targets : [ROOT]).map(files))).flat();

const links = [];
for (const f of all) {
  const front = (await readFile(f, 'utf8')).split(/^---$/m)[1] ?? '';
  for (const m of front.matchAll(/^\s*(?:-\s*)?url:\s*['"]?(\S+?)['"]?\s*$/gm)) links.push({ file: f, url: m[1] });
}

// curl rather than fetch, so HTTPS proxies and their CA bundles work as they do for git.
async function check(url) {
  try {
    const { stdout } = await run('curl', ['-sSL', '-o', '/dev/null', '-w', '%{http_code}', '--max-time', '20', '-A', 'Mozilla/5.0 (link check)', url]);
    const code = Number(stdout.trim());
    return code >= 200 && code < 400 ? null : `HTTP ${code}`;
  } catch (e) {
    const msg = (e.stderr || e.message).trim();
    // A proxy that refuses the host says nothing about the link itself.
    return /CONNECT tunnel failed/.test(msg) ? SKIPPED : msg;
  }
}

const SKIPPED = Symbol('skipped');

let failed = 0;
let skipped = 0;
await Promise.all(
  links.map(async ({ file, url }) => {
    const err = await check(url);
    if (err === SKIPPED) {
      skipped++;
      console.log(`? ${url} (not checked: the network blocks this host) in ${file}`);
    } else if (err) {
      failed++;
      console.log(`✗ ${url} (${err}) in ${file}`);
    }
  }),
);
console.log(`${links.length - failed - skipped} of ${links.length} links OK, ${failed} failed, ${skipped} not checked, in ${all.length} lessons.`);
process.exit(failed ? 1 : 0);
