# Reusable methods

## Separate identity from renders

Create one immutable identity core, then derive shot prompts from it. This makes regeneration and cross-media consistency easier than treating one preferred image as the complete source of truth.

## Enforce novelty in stages

Use structured-feature distance before generation, consistent neutral reference shots during generation, and image-based similarity review after generation. Each stage catches a different failure mode.

## Keep providers behind adapters

Return a provider-neutral prompt bundle as JSON. This lets image tools, video tools, and future CLI adapters share the same character records without leaking credentials or job state into the library.

## Compose boards after generation

Generate reference images separately and assemble typography, labels, and grids in deterministic layout software. Image models are unreliable at exact multi-panel geometry and legible text.

## Give agents synchronous and asynchronous paths

Default to waiting for a completed asset because it is the simplest contract. Also expose submit-and-poll commands for long video jobs so an orchestrating agent can release its worker and resume by stable run ID.

## Keep credentials in the provider environment

Do not accept API keys as CLI arguments or save them in character records. Let the provider CLI inherit `MAKARON_API_KEY`, redact provider errors, and expose only a boolean credential-presence check.

## Distribute an Agent CLI through npm

Use a zero-dependency executable module so any Node-capable Agent can run it with `npx` before installation. Bundle one concise Skill in the npm package; make `setup` install the exact CLI version globally and copy the Skill through the standard `skills add` command. Store user data under `CHARLIB_LIBRARY` or the user's home directory, never under the source checkout.
