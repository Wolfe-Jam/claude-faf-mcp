#!/bin/sh
# A fresh copy of the made-up acme-api repo in /tmp, with claude-faf-mcp as
# its only MCP server and the faf tools allowed (so no permission prompts).
DEMOS=$(cd "$(dirname "$0")" && pwd)
rm -rf /tmp/acme-api && cp -R "$DEMOS/acme-api" /tmp/acme-api && cd /tmp/acme-api || exit 1
git init -q
mkdir -p .claude
printf '{"permissions":{"allow":["mcp__faf"]},"enableAllProjectMcpServers":true}\n' > .claude/settings.local.json
printf '.claude/\n' > .git/info/exclude
git add -A && git -c user.email=demo@example.com -c user.name=demo commit -qm init
claude mcp add --scope project faf -- npx -y claude-faf-mcp >/dev/null
