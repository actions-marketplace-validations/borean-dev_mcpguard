#!/usr/bin/env bun
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { serveStdio } from './mcp.ts';
import { scan, levels, fails, type Severity } from './engine/index.ts';
import { format, formats } from './engine/format.ts';
import { maxSize } from './engine/source.ts';
import { extension } from './engine/archive.ts';

const help = `MCPGuard 1.0.0
  mcpguard check <manifest.json|extension.mcpb|-> [--format ${formats.join('|')}] [--fail-on critical|high|medium|low|none] [--lock mcp-lock.json]
  mcpguard pin <tools.json|-> [--lock mcp-lock.json]
  mcpguard mcp
Use -- before a filename starting with a dash. Check uses mcp-lock.json in the working directory when present. Pin only after review.`;
async function main([command, ...args]: string[]) {
  if (!command || command === '--help' || command === '-h') return console.log(help);
  if (command === 'mcp') return serveStdio();
  if (!['check','pin'].includes(command)) throw Error(help);
  let file = '', lock = '', kind = 'text', threshold = 'high', options = true;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (options && arg === '--') options = false;
    else if (options && arg === '--format') kind = args[++i];
    else if (options && arg === '--fail-on') threshold = args[++i];
    else if (options && arg === '--lock') lock = args[++i];
    else if (!file && (!options || !arg.startsWith('-') || arg === '-')) file = arg;
    else throw Error(help);
  }
  if (!file || lock === undefined || ![...levels,'none'].includes(threshold) || !formats.includes(kind)) throw Error(help);
  const archive = file.toLowerCase().endsWith('.mcpb');
  const bytes = readFileSync(file === '-' ? 0 : file);
  const text = archive ? await extension(bytes, data => inflateRawSync(data, { maxOutputLength: maxSize })) : new TextDecoder('utf8', { fatal: true }).decode(bytes);
  const path = lock || 'mcp-lock.json';
  const baseline = command === 'check' && (lock || existsSync(path)) ? JSON.parse(readFileSync(path, 'utf8')) : undefined;
  const report = await scan(text, baseline);
  if (command === 'pin') {
    if (!report.tools || report.findings.some(f => f.ruleId === 'MG014')) throw Error('Pin requires a nonempty set of uniquely named tools');
    if (report.findings.length) console.error(`Warning: ${report.findings.length} findings. Review before trusting this lock.`);
    writeFileSync(path, JSON.stringify(report.lock, null, 2) + '\n');
    console.log(`Pinned ${report.tools} tools to ${path}`);
  } else {
    console.log(format(report, kind, file));
    if (threshold !== 'none' && fails(report, threshold as Severity)) process.exitCode = 1;
  }
}
main(process.argv.slice(2)).catch(err => { console.error('MCPGuard:', err.message); process.exitCode = 2; });
