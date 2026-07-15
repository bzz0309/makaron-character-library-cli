# Agent instructions

## Goal

Build an engine-independent character library that gives image and video agents stable, searchable, visually distinct character identities.

## Working conventions

- Keep the npm-bundled Agent Skill at `skills/makaron-character-library/SKILL.md`; it must remain a single-file Skill.
- Treat `bin/charlib.mjs` as the public cross-machine CLI. Keep the Python implementation only as a compatibility reference.
- Keep records and provider credentials outside the Skill source tree.
- Preserve stable CLI tokens; localize only display labels.
- Keep the published Node CLI zero-dependency and compatible with Node.js 18 or newer.
- Never promise pixel-level uniqueness from prompt metadata alone.
- Never sexualize child or teen characters.

## Verification

- Run the Skill validator after changing `SKILL.md` or agent metadata.
- Run CLI smoke tests after changing scripts or schemas.
- Run `npm pack --dry-run` and test the packed tarball after changing npm package files.
- Test duplicate rejection and JSON output, not only the happy path.

## Documentation

Update `worklog.md` for progress, `methods.md` for reusable lessons, and `handoff.md` before ending a substantial implementation session.
