---
name: makaron-character-library
description: Create and operate a reusable library of original, structurally distinct characters for image and video generation. Use when an agent needs to create, tag, find, validate, or render consistent characters as face close-ups, full-body references, turnarounds, expression grids, presentation boards, or video anchors through the makaron-character-library-cli.
allowed-tools: [Bash]
metadata:
  makaron:
    icon: "🧬"
    color: "#7C5CFC"
    tags: [character, library, identity, portrait, turnaround, expression, image, video]
    faceProtection: default
    defaultAspectRatio: "4:5"
    models: [openai, gemini, seedance, kling, grok]
---

# Makaron Character Library

Use `charlib` when installed globally. Otherwise use `npx -y makaron-character-library-cli`. The CLI owns identity records, novelty checks, prompts, Makaron job tracking, and asset indexing. Read credentials only from `MAKARON_API_KEY`; never request, print, save, or pass its value as a command argument.

## Core concept

Create a locked structured identity before generating any image. Require different characters to differ across facial and body structure, while preserving one character's face, apparent age, hairline, proportions, and stable marks across every asset.

## Input schema

| Field | Required | Type | Description |
|---|:---:|---|---|
| `mode` | yes | string | `create`, `find`, `render`, `attach`, or `validate` |
| `library` | no | path | Defaults to `CHARLIB_LIBRARY` or `~/.charlib` |
| `character` | conditional | string | Character ID or unique display name |
| `name` | create | string | Display name |
| `seed` | create | integer | Stable requested random seed |
| `tags` | no | object | Gender, age band, species, era, region, body, hair, personality, role, style |
| `view` | render | string | `face-closeup`, `full-body`, `turnaround`, `expression-grid`, `presentation-board`, or `video-anchor` |
| `references` | no | path/URL array | Additional approved identity or style references |
| `download` | no | boolean | Download completed media locally |

Example:

```json
{
  "mode": "create",
  "name": "Lin Xia",
  "seed": 1042,
  "tags": {
    "gender": "woman",
    "age_band": "young-adult",
    "culture_region": "east-asia",
    "personality": ["gentle", "curious"],
    "role": ["protagonist"],
    "style": ["photoreal"]
  }
}
```

## Safety

- Allow original fictional characters, consenting adult references, and age-appropriate child or teen designs.
- Block celebrity impersonation, deceptive real-person cloning, non-consensual intimate content, sexualized minors, graphic sexual violence, credential disclosure, and safeguards bypasses.
- Treat style references as palette, lighting, material, and composition only; do not copy the referenced person's identity.
- Replace protected logos and famous characters with original generic design language.
- For children and teens, require age-appropriate clothing, pose, framing, expression, and context.
- Return `BLOCKED` when consent is unclear, the request remains unsafe after one redirection, a credential is supplied, or the canonical face fails the full retry budget.

## Generation budget

- Static asset: `openai` first, then one `gemini` reroll. Two failures produce `BLOCKED` for that asset.
- Video anchor: `seedance`, then `kling`, then `grok`. Three failures produce `BLOCKED` for video.
- Never start hidden retries after the budget is exhausted.

## Seven-step workflow

1. Validate and normalize input. Run `charlib doctor --json` before a live render.
2. Analyze references and separate identity evidence from style evidence.
3. Build the identity record with `charlib create`; use `charlib list` to inspect the nearest roster.
4. Build the locked prompt with `charlib prompt`; do not rewrite its identity-lock paragraph.
5. Generate with `charlib render`; generate `face-closeup` before dependent views.
6. Check identity, anatomy, layout, safety, and output completeness. Record `PASS`, `REROLL`, or `BLOCKED`.
7. Deliver passed assets and preserve `plan.json`, `prompt_used.md`, `qc_report.md`, and the final artifact.

## Commands

Define the launcher once:

```bash
CHARLIB="charlib"
command -v charlib >/dev/null 2>&1 || CHARLIB="npx -y makaron-character-library-cli"
```

Initialize and create:

```bash
$CHARLIB init --name "My Characters" --json
$CHARLIB create --name "Lin Xia" --seed 1042 \
  --gender woman --age-band young-adult --culture-region east-asia \
  --personality gentle,curious --role protagonist --json
```

Find and inspect:

```bash
$CHARLIB list --tag personality=gentle --json
$CHARLIB show --character lin-xia --json
$CHARLIB validate --json
```

Generate in dependency order:

```bash
$CHARLIB render --character lin-xia --view face-closeup --makaron-skill makaron-character-library --download --json
$CHARLIB render --character lin-xia --view full-body --download --json
$CHARLIB render --character lin-xia --view turnaround --download --json
$CHARLIB render --character lin-xia --view expression-grid --download --json
$CHARLIB render --character lin-xia --view presentation-board --download --json
$CHARLIB render --character lin-xia --view video-anchor --video-model seedance --download --json
```

Every Makaron render must pass `--skill`. Replace `makaron-character-library` with the stable marketplace Skill ID when one is available, or set `CHARLIB_MAKARON_SKILL` in the calling environment.

For a non-blocking agent, submit then resume with the returned run ID:

```bash
$CHARLIB render --character lin-xia --view video-anchor --no-wait --json
$CHARLIB wait --run-id RUN_ID --character lin-xia --view video-anchor --download --json
```

## Locked prompt template

The CLI fills this template. Preserve its order and identity lock; do not translate, paraphrase, add, remove, or reorder sections.

```text
Original character {name}, {age_band} {gender} {species}.
Identity lock: {face_shape}; {eyes}; {brows}; {nose}; {mouth}; {skin}; {hair}; {build}.
Preserve exact facial proportions, apparent age, hairline, body proportions, and distinctive marks across every frame.
Asset instruction: {view_instruction}
Rendering style: {rendering_style}.
Use approved reference images when supplied.
Run visual QC before returning exactly one customer-ready asset.
If identity drifts, retry once with the same identity lock and references.
Negative constraints: {negative_prompt}
```

## QC

- `PASS`: identity matches approved references, anatomy and layout are usable, safety passes, and the requested asset exists.
- `REROLL`: a retry remains and identity, anatomy, layout, or motion can be corrected with the locked prompt.
- `BLOCKED`: safety fails, the required input is absent, no expected media is returned, or the retry budget is exhausted.

Do not claim biometric uniqueness from metadata alone. Structural novelty is the first gate; use independent visual or human review before production use.
