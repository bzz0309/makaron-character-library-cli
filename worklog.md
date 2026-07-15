# Worklog

## 2026-07-15

- Started the `character-library` Skill from the user's three role-library references.
- Chose an engine-independent boundary: the Skill owns identity records, tags, novelty checks, prompt packs, and assets; provider adapters will own generation calls.
- Defined the first controlled taxonomy and six deliverable types.
- Added a structured novelty strategy with a visual-audit extension point.
- Completed a standard-library-only CLI for init, create, list/filter, show, prompt, attach, and validate operations.
- Smoke-tested two adults plus one child character, collision rerolling, JSON prompt output, tag filtering, asset attachment, and child-safety constraints.
- The official validator could not start because both available Python runtimes lack its undeclared PyYAML dependency. Equivalent frontmatter validation is performed with Ruby's standard YAML parser.
- Open: forward-test with an independent agent only if the user requests agent delegation; connect and test a real generation provider.
- Converted the core into a portable Agent Skill with executable and instruction-only runtime modes.
- Added a capability-based Makaron adapter because Makaron's public site exposes a creative studio and Skill Market but no public Skill package specification.
- Added a stable cross-runtime operation and JSON handoff contract.
- Built `dist/character-library-universal.zip` without Codex-specific UI metadata and verified its directory name, YAML metadata, CLI entrypoint, and archive contents.

## 2026-07-16

- Promoted the prototype into the installable `makaron-character-library-cli` Python package with the `charlib` command.
- Added an official `makaron-cli` 0.13.0 subprocess adapter for image and video work. Authentication is inherited only from `MAKARON_API_KEY` or the Makaron auth file; the key is never accepted as a CLI flag.
- Added synchronous generation, asynchronous submission and `wait`, optional media download, project/run IDs, stable JSON errors, output attachment, and per-run plan/prompt/response/QC artifacts. Long jobs use `responses watch --jsonl`, with `responses get --wait --json` as a compatibility fallback.
- Added secret redaction and tests that assert the key is never passed to the provider command or returned by `doctor`.
- Passed nine unit tests, CLI compilation/help checks, isolated and project-local editable installation, and no-credit smoke flows covering init, character creation, dry-run rendering, validation, provider submission, watch/get completion, asset attachment, and run-artifact output.
- Current Codex process has neither `MAKARON_API_KEY` nor a Makaron auth file, so no paid live generation was attempted. The calling agent can run `charlib doctor --live --json` in its own credentialed environment.
- Corrected the distribution boundary by moving the project into an independent CLI workspace, separate from unrelated application projects.
- Rebuilt the public interface as a zero-dependency Node/npm CLI modeled on `makaron-cli`: one executable module, one bundled single-file Skill, Codex/Claude plugin manifests, README, and license.
- Reserved the currently available npm package name `makaron-character-library-cli`; publishing is still pending explicit user approval and npm authentication.
- Added `npx makaron-character-library-cli setup`, which installs the matching CLI version globally and installs `makaron-character-library` through `npx skills add --copy --global --yes`.
- Passed Node syntax checks, npm smoke tests, official Skill validation, npm dry-pack inspection, and execution from the produced tarball. The 14.9 kB package contains no hard-coded user path.
- Prepared version 0.1.1 so every render passes `--skill` to `makaron chat`, defaults to `makaron-character-library`, supports marketplace ID overrides, and records the selected Skill in plans, results, and asset metadata.
