# Handoff

The project now contains a public npm-ready Agent CLI and a bundled single-file Skill. The public CLI is `bin/charlib.mjs`; the canonical npm Skill is `skills/makaron-character-library/SKILL.md`. The earlier Python implementation under `src/character_library` remains only as a compatibility reference.

The zero-dependency Node CLI targets Node.js 18+ and follows the official `makaron-cli` package architecture. `npx makaron-character-library-cli setup` globally installs the same package version and copies the Skill with `npx skills add`. Runtime data defaults to `~/.charlib`, not the source checkout.

Version 0.1.1 explicitly passes `--skill` on every Makaron render. It defaults to `makaron-character-library`; use `--makaron-skill` or `CHARLIB_MAKARON_SKILL` for a stable marketplace ID or label after marketplace publication.

Next priorities:

1. Obtain explicit approval for the exact GitHub changes and npm publication; neither has been published yet.
2. Confirm npm authentication and publish `makaron-character-library-cli@0.1.0`.
3. From a clean machine or agent, run `npx makaron-character-library-cli setup` and verify Skill discovery.
4. From an environment containing `MAKARON_API_KEY`, exercise one character across all six views, beginning with `face-closeup` and `full-body`.
5. Add a visual-similarity audit adapter after real images exist.

The npm package passes Node syntax, offline end-to-end, official Skill, dry-pack, and packed-tarball execution checks. The current tarball contains seven files and no hard-coded local path. Live generation was intentionally not run because this Codex process has no Makaron credential.

`dist/character-library-universal.zip` is the current portable distribution snapshot. It excludes `agents/openai.yaml`. Regenerate the snapshot after changing the canonical Skill; do not edit the distribution copy as the source of truth.

Do not claim that structured novelty alone guarantees every rendered face is unique. The remaining risk is model collapse toward similar faces; visual review is the intended second gate.
