# Supabase connection status and setup

The user created project `mytviukyrrrarjtsniic`, at `https://mytviukyrrrarjtsniic.supabase.co`, and supplied its browser publishable key. Client settings are saved in ignored `.env.local`; `.env.example` provides the variable names. The pre-existing `.env` is preserved. The user reported initial SQL smoke tests passed. The game now integrates the official SDK and online publishing/discovery/account flow; new migrations 003/004 still require manual application. See ONLINE_PLAYTEST.md for current instructions. No administrative connection is exposed to this conversation.

## Two different connections

- The game uses the project URL and publishable key, then a player's Auth session. Publishable keys are designed for browser use; database policies must still enforce permissions.
- Developer tools use an authenticated Supabase integration or MCP connection. A publishable key does not grant administrative SQL/migration access. Complete developer OAuth in the app/browser; do not paste a service-role key, database password, or personal access token into chat.

## What was found on this computer

The user's `npx plugins add supabase-community/supabase-plugin` is an official installation command. npm's log records exit code 1 without the underlying plugin error, so the exact failed stage is not known from that log.

However, Supabase plugin 0.1.17 exists in the local Codex plugin cache, and `[plugins."supabase@plugins-cli"]` has `enabled = true` in the user configuration. Its Codex manifest declares the Supabase app connection. This verifies local files/enablement, not successful account OAuth or live tools. No Supabase tools are currently exposed to this conversation. The connected ChatGPT app and the local coding-agent plugin are distinct connection/activation layers.

The nested CLI check in the restricted executor reports that it cannot resolve its home directory. That is an executor limitation, not evidence that the user's own terminal or project is misconfigured. Do not alter HOME/CODEX_HOME or install a second copy to work around it.

A read-only request to the project's public Auth settings endpoint was blocked locally with EACCES. Project reachability and key acceptance were therefore not verified; this was not a rejection returned by Supabase. `.env.local` was confirmed ignored by Git.

## Connect in the desktop app

First restart/refresh the enabled plugin and complete its Supabase account connection if available. Verify that tools appear before claiming success.

If the app connection continues failing, direct MCP is supported:

1. Open Settings → MCP servers → Add server.
2. Name it `supabase-little-sea-stories`, choose Streamable HTTP, and use:

```text
https://mcp.supabase.com/mcp?project_ref=mytviukyrrrarjtsniic&features=database,docs
```

3. Save, restart the server, and choose Authenticate to complete Supabase OAuth.
4. Refresh/reopen the conversation if necessary, then verify exposed tools with a read-only inspection before any schema changes.

The project parameter targets this project in the MCP session; it does not narrow the underlying OAuth token's account-level privileges. Use the user's new development project. The URL allows database writes so future reviewed migrations can be applied; append `&read_only=true` for an inspection-only connection. Avoid duplicate active plugin/MCP connections once one route is working.

Normal-terminal alternative:

```powershell
codex mcp add supabase-little-sea-stories --url "https://mcp.supabase.com/mcp?project_ref=mytviukyrrrarjtsniic&features=database,docs"
codex mcp login supabase-little-sea-stories
```

Settings/authentication live outside the repository and need the user's interactive sign-in. The agent must not claim a connection, admin access, or applied migrations based solely on these instructions or client environment variables.

## Working without the desktop app

User selected the browser SQL Editor route. See [ONLINE_DATABASE.md](ONLINE_DATABASE.md) for prepared migrations, tests, and exact run order. No remote SQL has been applied yet.

The desktop app is optional. The commands above can be run in normal PowerShell using the installed `codex.cmd`, followed by browser OAuth. This connects the local Codex CLI; it does not automatically expose tools in this existing ChatGPT conversation.

To continue here without MCP, keep SQL migrations in the repository and apply them through the project's browser Dashboard SQL Editor. Then connect the game using its publishable settings and player authentication. MCP is a development convenience, not a runtime dependency. No schema has been applied yet.

Official references: [Supabase plugin](https://supabase.com/docs/guides/ai-tools/plugins), [Supabase MCP](https://supabase.com/docs/guides/ai-tools/mcp), [Codex/desktop MCP setup](https://learn.chatgpt.com/docs/extend/mcp).
