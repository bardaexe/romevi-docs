# ROME VI docs site: notes for Claude Code

@AGENTS.md

AGENTS.md above is the whole guide. In short:

- `content/` comes from romevi-server through `python scripts/sync-docs.py ../romevi-server`:
  change guides and the reference there, never here.
- Pages never point readers at repository files; fix every warning `npm run build` prints.
- Before you say it works: `npm run lint`, `npm run lint:layers`, `npm run typecheck`, `npm test`,
  `npm run build`, `python scripts/check-licenses.py`. Report the real result lines.
- A push to `main` deploys docs.romevi.net: push only after the checks pass.
- Never commit game dumps, game files or the local catalog folder.
