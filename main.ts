// Orison Reach — the hand-in program for this entry.
//
// The game itself lives in game/ next to this file: a space exploration survey
// game — fly the ship between nine worlds, scan, land, log what you find, and
// chart the sector before the tanks run dry. It is plain static files
// (index.html plus its ES modules) that a desktop browser loads fully offline —
// no library, no network request. This program is only the delivery step. When
// the grader runs it, it copies game/ and screenshots/ into the output
// directory and writes dossier.json there, the summary the judge reads, using
// the vendored make.fun dossier library. The game code, including the vendored
// library, is not this file's business: it is handed over exactly as it stands.
//
// Run it locally the same way the grader does, with MAKEFUN_OUTPUT_DIR naming
// the stand-in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play the game itself with `node serve.ts`, then http://localhost:8080.

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const entryDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces (reference/gate.json in the kit). text_max_bytes
// is the one that shapes bytes; the rest exist so this program refuses, locally
// and with reasons, an entry the scorer would refuse anyway: too many
// screenshots or one too heavy, too many files under game/, too many game bytes
// in total, or a single path under game/ that runs too long.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(entryDir, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(entryDir, 'screenshots'))) {
  cpSync(join(entryDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first problem it meets. The grader keeps a run's
  // output hidden, so this local report is the only place the full list of
  // problems can be read before submitting: walk the copied tree once more and
  // print every refusal, not just the first.
  console.error(describeRefusals(outputDir, caps, err));
  process.exitCode = 1;
}

// ---- why a dossier was refused: every reason, not only the first ----

/** True when `path` exists and is a directory; false for anything else, including a path that cannot be stat'ed. */
function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** Names inside `path`, or null (after recording a refusal) when the directory cannot be listed. */
function listNames(path: string, shown: string, problems: string[]): string[] | null {
  try {
    return readdirSync(path);
  } catch {
    problems.push(`dossier: ${shown} cannot be read`);
    return null;
  }
}

/**
 * Every reason buildDossier would refuse the copied entry in `dir`, one per
 * line. It reads directory listings, file sizes, and the first 8 bytes of each
 * screenshot (enough to tell a PNG from a JPEG) — never whole files.
 */
function collectRefusals(dir: string, caps: DossierCaps): string[] {
  const problems: string[] = [];
  const fmt = (v: number): string => v.toLocaleString('en-US');

  // The game tree: count entries, add up file bytes, note paths that are too
  // long, and remember where index.html sits and how big it is.
  const gameDir = join(dir, 'game');
  const maxEntries = caps.game_max_files ?? Infinity;
  const maxTreeBytes = caps.game_max_bytes ?? Infinity;
  const maxPathBytes = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  if (!isDir(gameDir)) {
    problems.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  } else {
    let entryCount = 0;
    let byteTotal = 0;
    let indexBytes: number | null = null;
    let indexIsDir = false;
    const longPaths: string[] = [];
    const perTopLevel = new Map<string, number>();
    const biggest: { path: string; bytes: number }[] = [];
    const pending: string[] = [''];
    while (pending.length > 0) {
      const rel = pending.pop()!;
      const names = listNames(rel === '' ? gameDir : join(gameDir, rel), rel === '' ? 'game/' : `game/${rel}/`, problems);
      if (names === null) continue;
      for (const name of names) {
        const path = rel === '' ? name : `${rel}/${name}`;
        entryCount++;
        if (rel !== '') perTopLevel.set(path.split('/')[0]!, (perTopLevel.get(path.split('/')[0]!) ?? 0) + 1);
        if (Buffer.byteLength(path) > maxPathBytes) {
          longPaths.push(`dossier cap: game/${path} is a path of ${fmt(Buffer.byteLength(path))} bytes (max ${fmt(maxPathBytes)})`);
        }
        const st = lstatSync(join(gameDir, path));
        if (st.isDirectory()) {
          if (path === 'index.html') indexIsDir = true;
          pending.push(path);
        } else if (st.isFile()) {
          byteTotal += st.size;
          biggest.push({ path, bytes: st.size });
          if (path === 'index.html') indexBytes = st.size;
        } else {
          problems.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
        }
      }
    }
    problems.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) problems.push(`dossier cap: ... and ${fmt(longPaths.length - 5)} more paths under game/ over ${fmt(maxPathBytes)} bytes`);
    if (entryCount > maxEntries) {
      const most = [...perTopLevel].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([top, count]) => `game/${top}/ (${fmt(count)})`);
      problems.push(`dossier cap: game/ has ${fmt(entryCount)} files and directories (max ${fmt(maxEntries)})${most.length > 0 ? `; the most in ${most.join(', ')}` : ''}`);
    }
    if (byteTotal > maxTreeBytes) {
      const largest = biggest.sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((f) => `game/${f.path} (${fmt(f.bytes)} bytes)`);
      problems.push(`dossier cap: game/'s files come to ${fmt(byteTotal)} bytes (max ${fmt(maxTreeBytes)}); the largest: ${largest.join(', ')}`);
    }
    if (indexIsDir) problems.push('dossier: game/index.html is a directory, not the page');
    else if (indexBytes === null) problems.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (indexBytes > INDEX_HTML_MAX_BYTES) problems.push(`dossier cap: game/index.html is ${fmt(indexBytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }

  // The screenshots: plain files only, names that do not start with '.', in
  // name order — the first by name is the cover the judge sees.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const names = (listNames(shotsDir, 'screenshots/', problems) ?? [])
      .filter((name) => !name.startsWith('.') && lstatSync(join(shotsDir, name)).isFile())
      .sort();
    if (names.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (names.length > maxShots) problems.push(`dossier cap: screenshots/ has ${fmt(names.length)} files (max ${fmt(maxShots)}): ${names.join(', ')}`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of names) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) problems.push(`dossier cap: screenshots/${name} is ${fmt(bytes)} bytes (max ${fmt(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const looksJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!head.equals(pngMagic) && !looksJpeg) {
        problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return problems;
}

/** The stderr text for a refused dossier: every refusal found, then the one buildDossier stopped at. */
function describeRefusals(dir: string, caps: DossierCaps, err: Error): string {
  let problems: string[] = [];
  try {
    problems = collectRefusals(dir, caps);
  } catch {
    // A file vanished mid-walk; buildDossier's own message below still names a refusal.
  }
  if (problems.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${problems.length === 1 ? '1 reason' : `${problems.length} reasons`}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
