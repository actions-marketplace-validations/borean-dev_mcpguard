import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { scan, validateLock } from './engine/index.ts';
import { object } from './engine/source.ts';

const tools = ['scan_mcp_manifest', 'diff_mcp_rugpull'].map((name, i) => ({
  name, description: i ? 'Compare an MCP manifest against an approved MCPGuard SHA-256 lock.' : 'Statically scan an MCP tools list, server config or extension manifest. No tools are executed.',
  inputSchema: { type: 'object', required: i ? ['manifest','baseline'] : ['manifest'], additionalProperties: false,
    properties: { manifest: { type: ['object','string'], description: 'Manifest JSON object or source text.' }, ...(i ? { baseline: { type: 'object', description: 'mcp-lock.json object' } } : {}) } },
  annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false }
}));
export async function rpc(request: unknown) {
  if (!object(request) || request.jsonrpc !== '2.0' || typeof request.method !== 'string') return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid request' } };
  const { id, method, params } = request;
  if (id === undefined) return;
  const base = { jsonrpc: '2.0', id };
  const p = object(params) ? params : {};
  switch (method) {
    case 'initialize': return { ...base, result: { protocolVersion: ['2024-11-05','2025-03-26','2025-06-18','2025-11-25'].includes(String(p.protocolVersion)) ? p.protocolVersion : '2025-11-25', capabilities: { tools: {} }, serverInfo: { name: 'mcpguard', version: '1.0.0' } } };
    case 'ping': return { ...base, result: {} };
    case 'tools/list': return { ...base, result: { tools } };
    case 'tools/call': {
      const args = p.arguments;
      if (!tools.some(t => t.name === p.name) || !object(args) || !('manifest' in args)) return { ...base, error: { code: -32602, message: 'Expected a known tool and manifest' } };
      try {
        let baseline;
        if (p.name === 'diff_mcp_rugpull') { validateLock(args.baseline); baseline = args.baseline; }
        const report = await scan(args.manifest, baseline);
        return { ...base, result: { content: [{ type: 'text', text: JSON.stringify(report) }], structuredContent: report } };
      } catch (err) {
        return { ...base, result: { isError: true, content: [{ type: 'text', text: err instanceof Error ? err.message : 'Invalid manifest' }] } };
      }
    }
    default: return { ...base, error: { code: -32601, message: 'Method not found' } };
  }
}
export async function serveStdio() {
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of lines) {
    let request;
    try { request = JSON.parse(line); } catch {
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n');
      continue;
    }
    const response = await rpc(request);
    if (response) process.stdout.write(JSON.stringify(response) + '\n');
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await serveStdio();
