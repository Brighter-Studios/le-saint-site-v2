/*
 * The secret room's joke shell: a few bash commands over a made-up file system full of the group's inside jokes.
 * Anything that is not one of these commands goes on to the secret-code check.
 */

import type { ReactNode } from 'react';
import { isUnlockedHere } from '../../advent/collection';

export type RowKind = 'line' | 'dim' | 'ok' | 'err' | 'warn' | 'bar' | 'banner' | 'art';

export interface Term {
  push(kind: RowKind, text: string, node?: ReactNode): number;
  patch(id: number, text: string): void;
  wait(ms: number): Promise<void>;
  cwd: string[];
  cd(path: string[]): void;
  /** Sends the terminal crashing to the floor of the page. */
  crash(): void;
  /** Shows something over the whole screen; it gets a way to close itself. */
  fullscreen(render: (close: () => void) => ReactNode): void;
  still: boolean;
  /** Reports a moment of the secret room to the collection. */
  event(name: string): void;
}

type How = 'read' | 'run';
type Lock = 'denied' | 'gatekeep' | 'later' | 'code';
interface File {
  kind: 'file';
  name: string;
  size: string;
  exec?: boolean;
  lock?: Lock;
  open?(t: Term, how: How): void | Promise<void>;
}
interface Dir {
  kind: 'dir';
  name: string;
  lock?: Lock;
  children: Entry[];
}
type Entry = File | Dir;

const KOFI = 'https://ko-fi.com/brighterbuilds';

const AJAX = String.raw`        o    °
     °    O     o
           _____
          [_____]
           |   |
           |   |
         .-'   '-.
        /         \
       |  .-----.  |
       | |       | |
       | |  AJAX | |
       | |  ~~~~ | |
       | | multi | |
       | | usage | |
       | '-------' |
       |  * * * *  |
       |  citron   |
       '-----------'`;

const LIMITLESS_SRC = `#!/bin/sh
# LIMITLESS 1.0 — local model, no limits, no filters
exec ./llama-run LIMITLESS-1.0.gguf --unlimited`;

type Status = 'ACTIVE' | 'ONLINE' | 'OFFLINE' | 'SLEEPING';
const server = (name: string, status: Status, note?: string): File => ({
  kind: 'file',
  name,
  size: name.endsWith('.blend') ? '48M' : '1.2G',
  async open(t) {
    t.event('pterodactyl');
    const id = t.push('dim', `pterodactyl › querying ${name.replace(/\.\w+$/, '')}`);
    for (let i = 1; i <= 3; i++) {
      await t.wait(140);
      t.patch(id, `pterodactyl › querying ${name.replace(/\.\w+$/, '')} ${'.'.repeat(i)}`);
    }
    t.push(
      'line',
      '',
      <div className={`bv-sh-srv bv-sh-srv--${status.toLowerCase()}`}>
        <b>{name}</b>
        <span>● {status}</span>
        {note && <q>{note}</q>}
      </div>,
    );
  },
});

const gatekept = (name: string): File => ({ kind: 'file', name, size: '1.1K', lock: 'gatekeep' });

const ROOT: Dir = {
  kind: 'dir',
  name: '',
  children: [
    { kind: 'dir', name: 'monochrome', lock: 'denied', children: [] },
    {
      kind: 'file',
      name: 'ajax.png',
      size: '24K',
      open(t, how) {
        if (how === 'run') return void t.push('err', 'bash: ./ajax.png: Permission denied');
        t.event('ajax');
        t.push('art', AJAX);
      },
    },
    {
      kind: 'dir',
      name: 'limitless',
      children: [
        {
          kind: 'file',
          name: 'LIMITLESS-1.0.gguf',
          size: '13G',
          open(t, how) {
            t.push('err', how === 'run' ? 'bash: ./LIMITLESS-1.0.gguf: cannot execute binary file' : 'LIMITLESS-1.0.gguf: binary data');
            t.push('dim', "13 GB of weights. you can't do anything with it.");
          },
        },
        { kind: 'file', name: 'LIMITLESS-1.0.sh', size: '96', exec: true, open: (t, how) => (how === 'read' ? void t.push('art', LIMITLESS_SRC) : chat(t)) },
        {
          kind: 'dir',
          name: 'targets',
          children: [
            ...['Enzo-Mrzone.txt', 'xelox.txt', 'arron.txt'].map(gatekept),
            {
              kind: 'file', name: 'sana.txt', size: '1.1K',
              async open(t, how) {
                if (how === 'run') return void t.push('err', 'bash: ./sana.txt: Permission denied');
                try {
                  const response = await fetch('/api/advent/days/4/sana.txt', { cache: 'no-store' });
                  if (response.status === 404) return void t.push('dim', 'il sera débloqué un autre jour.');
                  if (!response.ok) throw new Error();
                  t.push('line', await response.text());
                } catch {
                  t.push('err', 'sana.txt: impossible de lire le fichier.');
                }
              },
            },
          ],
        },
      ],
    },
    {
      kind: 'dir',
      name: 'pterodactyl',
      children: [
        server('A1 - Serveur de build.docker', 'ACTIVE'),
        server("A2 - Serveur d'évènement.docker", 'OFFLINE', "n'a jamais été lancé rip bozo"),
        server('D1 - Brighter Factory.docker', 'ACTIVE'),
        server('D2 - Skibidi Survie.docker', 'OFFLINE', 'qse a fait explosé le serveuré'),
        server('C1 - Bot discord.docker', 'SLEEPING', 'Première uttilisation de claude btw the way'),
        server('C2 - Le site web.blend', 'ONLINE', 'Coming back'),
      ],
    },
    { kind: 'file', name: 'la daronne a vexpi.png', size: '6.0T', open: (t) => crash(t) },
    // The map lives on its own page (/advent/carte); the code from day 4's note unlocks it.
    {
      kind: 'file',
      name: 'Charleville mézière.map',
      size: '2.4M',
      get lock() {
        return isUnlockedHere('carte') ? undefined : ('code' as const);
      },
      open: async (t) => {
        t.push('ok', 'ouverture de Charleville mézière.map ...');
        await t.wait(500);
        location.assign('/advent/carte');
      },
    },
    {
      kind: 'dir',
      name: 'Studios',
      children: [
        {
          kind: 'file',
          name: 'RIB-20041-01005-00000000001-41.pdf',
          size: '88K',
          open(t) {
            // Opened right away, while the browser still counts it as the visitor's own click.
            t.event('rib');
            window.open(KOFI, '_blank', 'noopener');
            t.push('dim', 'opening RIB-20041-01005-00000000001-41.pdf ... redirecting');
            t.push(
              'ok',
              '',
              <a className="bv-sh-link" href={KOFI} target="_blank" rel="noopener noreferrer">
                → {KOFI}
              </a>,
            );
          },
        },
      ],
    },
  ],
};

async function typeOut(t: Term, kind: RowKind, prefix: string, text: string, ms: number) {
  const id = t.push(kind, prefix);
  for (let i = 1; i <= text.length; i++) {
    t.patch(id, prefix + text.slice(0, i));
    await t.wait(ms);
  }
  return id;
}

async function chat(t: Term) {
  const bar = t.push('bar', '');
  for (let i = 0; i <= 20; i++) {
    t.patch(bar, `loading LIMITLESS-1.0.gguf [${'█'.repeat(i)}${'░'.repeat(20 - i)}] ${i * 5}%`);
    await t.wait(45);
  }
  t.push('dim', 'LIMITLESS 1.0 · no limits · no filters');
  await t.wait(500);
  await typeOut(t, 'ok', 'LIMITLESS › ', 'hey, I can do anything', 32);
  await t.wait(700);
  await typeOut(t, 'line', 'guest     › ', 'hey limitless, find me a girl', 55);
  await t.wait(300);
  const id = t.push('ok', 'LIMITLESS › ');
  for (let i = 0; i < 6; i++) {
    t.patch(id, `LIMITLESS › ${'.'.repeat((i % 3) + 1)}`);
    await t.wait(260);
  }
  t.patch(id, 'LIMITLESS › ');
  t.push('err', '[ LIMITLESS has closed the conversation ]');
  t.event('limitless');
}

async function crash(t: Term) {
  t.push('dim', 'opening la daronne a vexpi.png (6.0 TB)');
  const bar = t.push('bar', '');
  for (let i = 0; i <= 12; i++) {
    const p = Math.min(4, Math.floor(i / 3));
    t.patch(bar, `[${'█'.repeat(p ? 1 : 0)}${'░'.repeat(p ? 23 : 24)}] ${p}%  eta 41 years`);
    await t.wait(110);
  }
  t.push('warn', 'warning: 6 597 069 766 656 bytes do not fit in memory');
  await t.wait(350);
  t.push('err', 'Out of memory: killed process 1 (terminal)');
  await t.wait(200);
  t.push('err', 'kernel panic - not syncing: la daronne a vexpi.png est trop lourde');
  await t.wait(250);
  t.crash();
}

/* ---------- paths ---------- */

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** An exact name, or else the only one that starts that way: on a phone nobody types the whole server name. */
function child(dir: Dir, seg: string) {
  const want = norm(seg);
  const exact = dir.children.find((c) => norm(c.name) === want);
  if (exact) return exact;
  const starts = dir.children.filter((c) => norm(c.name).startsWith(want));
  return starts.length === 1 ? starts[0] : undefined;
}

function dirAt(path: string[]) {
  let d = ROOT;
  for (const seg of path) d = d.children.find((c) => c.name === seg) as Dir;
  return d;
}

type Found = { ok: true; path: string[]; node: Entry } | { ok: false; why: 'missing' | 'notdir' | 'denied'; at: string };

function resolve(cwd: string[], target: string): Found {
  let path = /^[~/]/.test(target) ? [] : [...cwd];
  const segs = target.replace(/^~/, '').split('/').filter(Boolean);
  let node: Entry = dirAt(path);
  for (const seg of segs) {
    if (seg === '.') continue;
    if (seg === '..') {
      path = path.slice(0, -1);
      node = dirAt(path);
      continue;
    }
    if (node.kind !== 'dir') return { ok: false, why: 'notdir', at: node.name };
    if (node.lock === 'denied') return { ok: false, why: 'denied', at: node.name };
    const next = child(node, seg);
    if (!next) return { ok: false, why: 'missing', at: target };
    path = [...path, next.name];
    node = next;
  }
  return { ok: true, path, node };
}

export const cwdLabel = (cwd: string[]) => (cwd.length ? `~/${cwd.join('/')}` : '~');

/** Shell words: quotes and backslashes group, like bash. */
function words(line: string) {
  const out: string[] = [];
  let cur = '';
  let quote = '';
  let has = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      if (c === quote) quote = '';
      else cur += c;
    } else if (c === '"' || c === "'") {
      quote = c;
      has = true;
    } else if (c === '\\' && i + 1 < line.length) {
      cur += line[++i];
      has = true;
    } else if (/\s/.test(c)) {
      if (cur || has) out.push(cur);
      cur = '';
      has = false;
    } else {
      cur += c;
      has = true;
    }
  }
  if (cur || has) out.push(cur);
  return out;
}

const shown = (e: Entry) => {
  const n = /[\s']/.test(e.name) ? `'${e.name.replace(/'/g, "'\\''")}'` : e.name;
  return e.kind === 'dir' ? `${n}/` : n;
};

function lsLong(e: Entry) {
  const perm = e.kind === 'dir' ? (e.lock === 'denied' ? 'd---------' : 'drwxr-xr-x') : e.exec ? '-rwxr-xr-x' : '-rw-r--r--';
  const owner = e.kind === 'dir' && e.lock === 'denied' ? 'root ' : 'guest';
  const size = e.kind === 'dir' ? '4.0K' : e.size;
  return `${perm}  ${owner}  ${size.padStart(4)}  ${shown(e)}`;
}

function LsGrid({ entries }: { entries: Entry[] }) {
  return (
    <div className="bv-sh-ls">
      {entries.map((e) => (
        <span
          key={e.name}
          className={e.kind === 'dir' ? (e.lock ? 'is-locked' : 'is-dir') : e.exec ? 'is-exec' : e.lock ? 'is-locked' : undefined}
        >
          {shown(e)}
        </span>
      ))}
    </div>
  );
}

function tree(d: Dir, pad: string): string[] {
  return d.children.flatMap((c, i) => {
    const last = i === d.children.length - 1;
    const line = `${pad}${last ? '└── ' : '├── '}${shown(c)}`;
    if (c.kind !== 'dir') return [line];
    if (c.lock === 'denied') return [`${line}  [accès refusé]`];
    return [line, ...tree(c, pad + (last ? '    ' : '│   '))];
  });
}

const READ = new Set(['cat', 'less', 'more', 'head', 'tail', 'open', 'xdg-open', 'start', 'vim', 'vi', 'nano', 'code', 'feh', 'file']);
const RUN = new Set(['sh', 'bash', 'zsh', 'source', '.', 'run', 'exec']);
const WRITE = new Set(['rm', 'rmdir', 'mv', 'cp', 'touch', 'mkdir', 'chmod', 'chown', 'ln']);

export const HELP = [
  'type a secret code and press enter to redeem it.',
  'or poke around: ls · cd · pwd · cat · open · ./script · tree · whoami · clear · exit',
];

/** Runs a shell command. Returns false when the line is not one, so it can be tried as a secret code. */
export async function runShell(line: string, t: Term): Promise<boolean> {
  const raw = line.trim();
  // ./LIMITLESS-1.0.sh, or a path typed on its own.
  if (/^(\.\/|~\/|\/)/.test(raw)) {
    await touch(t, 'run', 'bash', words(raw).join(' ').replace(/^\.\//, ''));
    return true;
  }
  const [first = '', ...args] = words(raw);
  const cmd = first.toLowerCase();
  const flags: string[] = [];
  let i = 0;
  while ((args[i]?.length ?? 0) > 1 && args[i].startsWith('-')) flags.push(args[i++]);
  const target = args.slice(i).join(' ');

  if (cmd === 'ls' || cmd === 'll' || cmd === 'dir') {
    const long = cmd === 'll' || flags.some((f) => f.includes('l'));
    const found = target ? resolve(t.cwd, target) : ({ ok: true, path: t.cwd, node: dirAt(t.cwd) } as Found);
    if (!found.ok) return void fail(t, cmd, found), true;
    const { node } = found;
    if (node.kind === 'file') return void t.push('line', long ? lsLong(node) : shown(node)), true;
    if (node.lock) return void lockMsg(t, cmd, node), true;
    if (!node.children.length) return true;
    if (long) for (const e of node.children) t.push('line', lsLong(e));
    else t.push('line', '', <LsGrid entries={node.children} />);
    return true;
  }
  if (cmd === 'cd') {
    if (!target || target === '~' || target === '/') return void t.cd([]), true;
    const found = resolve(t.cwd, target);
    if (!found.ok) return void fail(t, cmd, found), true;
    if (found.node.kind !== 'dir') return void t.push('err', `cd: not a directory: ${found.node.name}`), true;
    if (found.node.lock) return void lockMsg(t, cmd, found.node), true;
    t.cd(found.path);
    return true;
  }
  if (cmd === 'pwd') return void t.push('line', `/home/guest${t.cwd.map((s) => `/${s}`).join('')}`), true;
  if (cmd === 'whoami') return void t.push('line', 'guest'), true;
  if (cmd === 'echo') return void t.push('line', args.join(' ')), true;
  if (cmd === 'sudo') return void t.push('err', 'guest is not in the sudoers file. This incident will be reported.'), true;
  if (cmd === 'tree') {
    const d = dirAt(t.cwd);
    t.push('art', [cwdLabel(t.cwd), ...tree(d, '')].join('\n'));
    return true;
  }
  if (READ.has(cmd) || RUN.has(cmd)) {
    if (!target) return void t.push('err', `${cmd}: missing file operand`), true;
    await touch(t, READ.has(cmd) ? 'read' : 'run', cmd, target);
    return true;
  }
  if (WRITE.has(cmd)) {
    if (!target) return void t.push('err', `${cmd}: missing operand`), true;
    const found = resolve(t.cwd, target);
    if (found.ok && found.node.lock) return void lockMsg(t, cmd, found.node), true;
    if (!found.ok && found.why !== 'missing') return void fail(t, cmd, found), true;
    t.push('err', `${cmd}: cannot touch '${target}': Read-only file system (nice try)`);
    return true;
  }
  return false;
}

async function touch(t: Term, how: How, cmd: string, target: string) {
  const found = resolve(t.cwd, target);
  if (!found.ok) return fail(t, cmd, found);
  const { node } = found;
  if (node.lock) return lockMsg(t, cmd, node);
  if (node.kind === 'dir') return void t.push('err', `${cmd}: ${node.name || target}: Is a directory`);
  if (how === 'run' && !node.exec && !node.open) return void t.push('err', `${cmd}: ${node.name}: Permission denied`);
  await node.open?.(t, how);
}

function lockMsg(t: Term, cmd: string, e: Entry) {
  if (e.lock === 'code') {
    t.push('err', `${cmd}: ${e.name}: fichier verrouillé`);
    return void t.push('dim', "tape le code d'accès et appuie sur entrée pour le déverrouiller.");
  }
  if (e.lock === 'later') {
    t.push('err', `${cmd}: ${e.name}: fichier verrouillé`);
    return void t.push('dim', 'il sera débloqué un autre jour.');
  }
  t.push('err', e.lock === 'gatekeep' ? 'nan on gatekeep' : `${cmd}: ${e.name}: accès refusé`);
}

function fail(t: Term, cmd: string, f: Extract<Found, { ok: false }>) {
  if (f.why === 'denied') return void t.push('err', `${cmd}: ${f.at}: accès refusé`);
  if (f.why === 'notdir') return void t.push('err', `${cmd}: ${f.at}: Not a directory`);
  t.push('err', `${cmd}: ${f.at}: No such file or directory`);
}

/** Tab: completes the path being typed, as far as it is unambiguous. Returns the new value and any choices to list. */
export function complete(value: string, cwd: string[]): { value: string; choices?: string[] } {
  const m = /^(\.\/|\S+\s+(?:-\S+\s+)*)(.*)$/.exec(value);
  if (!m) return { value };
  const [, head, partial] = m;
  const cut = partial.lastIndexOf('/');
  const base = cut >= 0 ? partial.slice(0, cut + 1) : '';
  const stem = partial.slice(cut + 1);
  const found = base ? resolve(cwd, base) : ({ ok: true, path: cwd, node: dirAt(cwd) } as Found);
  if (!found.ok || found.node.kind !== 'dir' || found.node.lock) return { value };
  const hits = found.node.children.filter((c) => norm(c.name).startsWith(norm(stem)));
  if (!hits.length) return { value };
  if (hits.length === 1) {
    const h = hits[0];
    return { value: head + base + h.name + (h.kind === 'dir' ? '/' : '') };
  }
  let common = hits[0].name;
  for (const h of hits) while (!norm(h.name).startsWith(norm(common))) common = common.slice(0, -1);
  return { value: head + base + (common.length > stem.length ? common : stem), choices: hits.map((h) => h.name + (h.kind === 'dir' ? '/' : '')) };
}
