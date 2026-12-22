#!/usr/bin/env node
// domain-sweep.mjs: blocking gate (owner 2026-12-20, "we are publishing sdks to world with wrong domain"). Zero dependencies, Node 18+.
// One source: the `domains` block of each product in stack/registry/products.json, flattened by gen-rules.mjs into rules.json
// (SDK repos vendor that rules.json; stack-sync fails when gully-ops' rules.json is behind the registry).
//
//   node domain-sweep.mjs [--rules rules.json] --pkg <package dir>     package.json + every file `npm pack` would ship
//   node domain-sweep.mjs [--rules rules.json] --tgz <file.tgz> ...    every file in a packed tarball
//   node domain-sweep.mjs [--rules rules.json] --dir <dir> [--allow allow.json]
//   node domain-sweep.mjs [--rules rules.json] --url <https://...> [--allow allow.json]   docs pages, llms.txt
//   --json                                                             print findings as JSON
// Fails (exit 1) on:
//   retired      a retired domain (gullychain.xyz, gullyai.xyz, ...) or any host under it
//   legacy       a legacy domain (gullyid.xyz, gullyrpc.xyz, ...) not on an allow-listed line whose `use` the registry permits
//   old-name     "Gully ID", "Gully Pay", ... outside ONE "formerly <old name>" line per file
//   repo         package.json repository / bugs not in the product's own GitHub org (or its listed repos while a move is pending)
//   homepage     package.json homepage not on one of the product's canonical hosts
//   retired-mark a retired brand file (sites/_shared/retired-marks.json, the Gully Chain kit v4) shipped as a file, inlined
//                as base64 or raw SVG, or named by file name (gc-icon.svg)
//   stale-allow  an allow entry that matched nothing (keeps the list honest)
// Allow entries: package.json "domainSweep": { "allow": [ { "file", "text", "use", "reason" } ] } (or --allow file).
//   `file` may use `*` within one path segment (dist/chunk-*.js); the entry must still match at least one line (stale-allow).
//   `text` is the exact trimmed line; for a minified line over 300 characters, an exact substring (>= 20 chars) holding the hit.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TEXT = /\.(m?[jt]sx?|c[jt]s|json|md|mdx|txt|html?|css|ya?ml|toml|svg|map|sh)$|(^|\/)(README|LICENSE|CHANGELOG|NOTICE)[^/]*$/i;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function loadRules(file = path.join(HERE, 'rules.json')) { return JSON.parse(fs.readFileSync(file, 'utf8')); }

/** Product for an npm package name: exact package first, then scope. */
export function productFor(rules, name) {
  return rules.products.find((p) => p.npmPackages?.includes(name)) || rules.products.find((p) => p.npmScopes?.some((s) => String(name).startsWith(`${s}/`)));
}

const hostRe = () => /(?<![\w.@-])((?:[a-z0-9-]+\.)*[a-z0-9-]+\.(?:xyz|fun))(?![\w-])/gi;

/** Classify a host: retired | legacy (with uses) | null. The most specific rule wins (api.gullyai.xyz before gullyai.xyz). */
export function classify(rules, host) {
  host = host.toLowerCase();
  const under = (d) => host === d || host.endsWith(`.${d}`);
  const cands = [
    ...rules.legacy.filter((l) => under(l.domain)).map((l) => ({ kind: 'legacy', ...l })),
    ...rules.retired.filter((r) => under(r.domain)).map((r) => ({ kind: 'retired', ...r })),
  ];
  cands.sort((a, b) => b.domain.length - a.domain.length);
  return cands[0] || null;
}

const oldRe = (rules) => new RegExp(`(?<![\\w-])(?:${rules.oldNames.map((n) => esc(n).replace(/ /g, '[ \\u00a0]?')).join('|')})(?![\\w])`, 'g');
const norm = (s) => s.replace(/[\s\u00a0]+/g, ' ').replace(/^Gully(?=[A-Z])/, 'Gully ');

/** An allow entry's `file` is an exact path or a glob with `*` (one path segment), for content-hashed build chunks (dist/chunk-*.js). */
export const fileMatch = (pat, file) => (pat.includes('*') ? new RegExp(`^${pat.split('*').map(esc).join('[^/]*')}$`).test(file) : pat === file);

/** Scan one file's text. Allow entries that match are marked used. */
export function scanText(rules, file, text, allow = []) {
  const out = [];
  const re = oldRe(rules);
  let formerlyUsed = false;
  text.split(/\r?\n/).forEach((line, i) => {
    const at = { file, line: i + 1 };
    const trimmed = line.trim();
    const allowed = (host) => allow.find((a) => fileMatch(a.file, file) && (a.text === trimmed
      || (trimmed.length > 300 && a.text.length >= 20 && line.includes(a.text) && a.text.toLowerCase().includes(host.toLowerCase()))));
    for (const m of line.matchAll(hostRe())) {
      const c = classify(rules, m[1]);
      if (!c) continue;
      if (c.kind === 'retired') { out.push({ rule: 'retired', ...at, hit: m[1], say: c.say }); continue; }
      const a = allowed(m[1]);
      if (a && c.uses.includes(a.use) && a.reason) { a.used = true; continue; }
      out.push({ rule: 'legacy', ...at, hit: m[1], say: a ? `use "${a.use}" is not one of ${c.uses.join(', ')} (or no reason)` : `${c.say}; or allow-list the line as one of: ${c.uses.join(', ')}` });
    }
    const olds = [...line.matchAll(re)];
    if (!olds.length) return;
    if (/\bformerly\b/i.test(line) && !formerlyUsed) { formerlyUsed = true; return; }
    for (const m of olds) out.push({ rule: 'old-name', ...at, hit: m[0], say: rules.say[norm(m[0])] || 'the current name' });
  });
  return out;
}

/** package.json: repository, bugs, homepage. */
export function scanManifest(rules, pkg, file = 'package.json') {
  const p = productFor(rules, pkg.name);
  if (!p) return [{ rule: 'repo', file, line: 0, hit: pkg.name, say: 'no product in the registry owns this npm name (registry domains.npmScopes / npmPackages)' }];
  const out = [];
  const gh = (u) => String(u || '').replace(/^git\+/, '').replace(/^git@github\.com:/, 'https://github.com/').replace(/\.git(?=$|#)/, '');
  const okRepo = (u) => {
    const m = /^https:\/\/github\.com\/([^/]+)\/([^/#?]+)/.exec(gh(u));
    return !!m && (m[1].toLowerCase() === p.github.org.toLowerCase() || p.github.repos.map((r) => r.toLowerCase()).includes(`${m[1]}/${m[2]}`.toLowerCase()));
  };
  const where = `github.com/${p.github.org}${p.github.repos.length ? ` (or ${p.github.repos.join(', ')} until the move)` : ''}`;
  const repo = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url;
  if (!okRepo(repo)) out.push({ rule: 'repo', file, line: 0, hit: repo || '(none)', say: `repository must be in ${where}` });
  const bugs = typeof pkg.bugs === 'string' ? pkg.bugs : pkg.bugs?.url;
  if (!okRepo(bugs)) out.push({ rule: 'repo', file, line: 0, hit: bugs || '(none)', say: `bugs must be the issues page in ${where}` });
  let home = null; try { home = new URL(pkg.homepage).host; } catch { /* missing */ }
  if (!home || !p.hosts.includes(home)) out.push({ rule: 'homepage', file, line: 0, hit: pkg.homepage || '(none)', say: `homepage must be on ${p.hosts.join(', ')}` });
  return out;
}

/** Files of a .tgz as [{name, text}], in memory. */
export function readTgz(file) {
  const buf = zlib.gunzipSync(fs.readFileSync(file));
  const files = [];
  let longName = null;
  for (let o = 0; o + 512 <= buf.length;) {
    const h = buf.subarray(o, o + 512);
    if (h.every((b) => b === 0)) break;
    const str = (a, b) => h.subarray(a, b).toString('utf8').replace(/\0[\s\S]*$/, '');
    let name = str(0, 100); const prefix = str(345, 500);
    if (prefix) name = `${prefix}/${name}`;
    const size = parseInt(str(124, 136).trim() || '0', 8);
    const type = String.fromCharCode(h[156] || 48);
    const body = buf.subarray(o + 512, o + 512 + size);
    if (type === 'L') longName = body.toString('utf8').replace(/\0[\s\S]*$/, '');
    else { if (type === '0') files.push({ name: (longName || name).replace(/^[^/]+\//, ''), text: body.toString('utf8'), buf: Buffer.from(body) }); longName = null; }
    o += 512 + Math.ceil(size / 512) * 512;
  }
  return files;
}

/** Files `npm pack` would ship from a package dir. */
export function readPkgDir(dir) {
  const raw = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], shell: process.platform === 'win32' });
  return JSON.parse(raw.slice(raw.indexOf('[')))[0].files.map((f) => { const buf = fs.readFileSync(path.join(dir, f.path)); return { name: f.path, text: buf.toString('utf8'), buf }; });
}

function walk(dir, rel = '') {
  const out = [];
  for (const d of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${d.name}` : d.name;
    if (d.isDirectory()) { if (!/^(node_modules|\.git)$/.test(d.name)) out.push(...walk(dir, r)); } else { const buf = fs.readFileSync(path.join(dir, r)); out.push({ name: r, text: buf.toString('utf8'), buf }); }
  }
  return out;
}

/** Retired brand marks in one file: the file itself, base64 or raw-SVG inlined copies, or a retired mark's file name. */
export function scanMarks(rules, f) {
  const rm = rules.retiredMarks;
  if (!rm) return [];
  const out = [];
  const buf = f.buf || Buffer.from(f.text ?? '', 'utf8');
  const sha = crypto.createHash('sha256').update(buf).digest('hex');
  const hit = rm.marks.find((m) => m.sha256 === sha);
  if (hit) out.push({ rule: 'retired-mark', file: f.name, line: 0, hit: hit.name, say: `retired mark (${hit.group}): ship the product's own kit file` });
  if (TEXT.test(f.name) || /\.svg$/i.test(f.name)) {
    const text = f.text ?? buf.toString('utf8');
    for (const p of rm.prints) if (text.includes(p.print)) out.push({ rule: 'retired-mark', file: f.name, line: 0, hit: `${p.name} (${p.how})`, say: 'retired mark inlined: use the product\'s own kit file' });
    for (const n of rm.names) for (const m of text.matchAll(new RegExp(`(?<![\\w-])${esc(n)}(?:-[a-z0-9]+)*\\.(?:svg|png)`, 'g'))) out.push({ rule: 'retired-mark', file: f.name, line: text.slice(0, m.index).split('\n').length, hit: m[0], say: 'names a retired mark file' });
  }
  return out;
}

/** Scan the files of one package (or a folder). */
export function scanFiles(rules, files, { allow = null, name = null } = {}) {
  const findings = [];
  const pj = files.find((f) => f.name === 'package.json');
  const pkg = pj ? JSON.parse(pj.text) : null;
  if (pkg) findings.push(...scanManifest(rules, pkg));
  const list = (allow || pkg?.domainSweep?.allow || []).map((a) => ({ ...a }));
  for (const f of files) {
    findings.push(...scanMarks(rules, f));
    if (!TEXT.test(f.name)) continue;
    let text = f.text;
    if (f.name === 'package.json' && pkg?.domainSweep) { const { domainSweep, ...rest } = pkg; text = JSON.stringify(rest, null, 2); }
    findings.push(...scanText(rules, f.name, text, list));
  }
  for (const a of list) if (!a.used) findings.push({ rule: 'stale-allow', file: a.file, line: 0, hit: String(a.text).slice(0, 80), say: 'allow entry matched nothing: remove it' });
  return { name: pkg ? `${pkg.name}@${pkg.version}` : name || '(files)', findings };
}

export async function scanUrl(rules, url, allow = []) {
  const r = await fetch(url, { redirect: 'follow' }).catch((e) => ({ ok: false, status: e.message }));
  if (!r.ok) return { name: url, findings: [{ rule: 'unread', file: url, line: 0, hit: String(r.status), say: 'not read: an unread page never passes' }] };
  const text = (await r.text()).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ');
  const list = allow.map((a) => ({ ...a }));
  return { name: url, findings: scanText(rules, url, text, list) };
}

export function format(res) {
  if (!res.findings.length) return `ok    ${res.name}`;
  return [`FAIL  ${res.name}: ${res.findings.length}`, ...res.findings.map((f) => `  ${f.rule.padEnd(11)} ${f.file}:${f.line}  ${f.hit}  -> ${f.say}`)].join('\n');
}

async function main(argv) {
  let rulesFile = path.join(HERE, 'rules.json'); let allowFile = null; let json = false;
  const jobs = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--rules') rulesFile = argv[++i];
    else if (a === '--allow') allowFile = argv[++i];
    else if (a === '--json') json = true;
    else if (['--pkg', '--tgz', '--dir', '--url'].includes(a)) jobs.push([a.slice(2), argv[++i]]);
    else { console.error(`unknown argument ${a}`); process.exit(2); }
  }
  if (!jobs.length) { console.error('usage: domain-sweep.mjs [--rules f] (--pkg dir | --tgz f | --dir d | --url u)...'); process.exit(2); }
  const rules = loadRules(rulesFile);
  const allow = allowFile ? JSON.parse(fs.readFileSync(allowFile, 'utf8')) : null;
  const results = [];
  for (const [kind, v] of jobs) {
    if (kind === 'pkg') results.push(scanFiles(rules, readPkgDir(v), { allow }));
    else if (kind === 'tgz') results.push(scanFiles(rules, readTgz(v), { allow, name: path.basename(v) }));
    else if (kind === 'dir') results.push(scanFiles(rules, walk(v), { allow, name: v }));
    else results.push(await scanUrl(rules, v, allow || []));
  }
  if (json) console.log(JSON.stringify(results, null, 2)); else for (const r of results) console.log(format(r));
  process.exit(results.some((r) => r.findings.length) ? 1 : 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
