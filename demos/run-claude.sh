#!/bin/sh
# Claude Code as a new user has it: the repo's .mcp.json only, no user
# settings, plugins or skills.
clear
exec claude --permission-mode default --setting-sources project,local --disable-slash-commands --strict-mcp-config --mcp-config .mcp.json
