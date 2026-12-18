# MCPGuard

> Audit MCP server manifests in CI for tool poisoning, rug-pull drift, hidden Unicode, and SSRF.

**Live Browser Tool, Rule Docs & Hosted Team Workspaces:** [https://mcpguard.borean.dev](https://mcpguard.borean.dev)

## Quick Start (CLI)

```bash
bun run src/cli.ts --help
```

## GitHub Action

```yaml
- uses: borean-dev/mcpguard@v1
```

## Model Context Protocol (MCP) Server

Run natively over stdio under Node (`node` via the `.mcpb` Desktop Extension in Releases) or `bun run src/mcp.ts`:

- `scan_mcp_manifest`
- `diff_mcp_rugpull`

## Zero Dependencies

Pure TypeScript engine and MCP stdio server — zero runtime npm dependencies.

## License

MIT — © 2026 [Borea](https://borean.dev)
