# Agent rules for this repo

Monorepo with independent sub-projects: `frontend/` (Next.js 14, TypeScript, Tailwind) and `infrastructure/` (AWS SAM, Python). Specs for planned work live under `docs/superpowers/plans/` at the **repo root**, not inside `frontend/` or `infrastructure/`.

| Rule | Always / Never |
|---|---|
| Read every file a task references (spec doc, existing component, existing type) before writing code that depends on it | ALWAYS |
| If a referenced path 404s, run `glob`/`find` for the filename before doing anything else | ALWAYS |
| If still not found after searching, report the exact path you tried and stop | ALWAYS |
| Invent a parallel type/interface instead of reusing one from `frontend/src/lib/types.ts` | NEVER |
| Replace a real data source (S3, an API route, a DB) with mock/random/hardcoded data unless the task explicitly asks for a placeholder | NEVER |
| Mark a task/todo complete while `npx tsc --noEmit` (run from `frontend/`) has non-empty output | NEVER |
| Run a `cd` in its own command and assume it carries over to the next command | NEVER — each shell command starts fresh at the repo root, `C:\Scripts\pulse-market` |
| Chain commands with `&&` | NEVER — this shell is PowerShell, `&&` is a syntax error here. Use `;` |

The shell's starting directory is always `C:\Scripts\pulse-market`. To run anything inside `frontend/`, `cd` and the command must be in the *same* line: `cd frontend; npx tsc --noEmit`. Never run a bare `npx tsc`/`npm run ...` without that prefix — from the repo root there is no local tsconfig.json, and TypeScript will silently pick up an unrelated `tsconfig.json` one level up in `C:\Scripts\` instead, producing errors that look real but aren't about this project.

Verify with `cd frontend; npx tsc --noEmit` after every change to `.ts`/`.tsx` files. Zero output = pass. Any output = fix it and re-run before reporting done. `tsc --noEmit` is not sufficient proof the app deploys — it does not run ESLint (Vercel's build fails on `no-explicit-any`/`no-unused-vars`) and does not exercise `generateStaticParams` prerendering (which needs live S3 access at build time, not just at runtime). Before saying deploy-related work is done, also run `cd frontend; npm run build` and confirm it exits 0.
