# Product Requirements Document (PRD)

## Product Name
AI Dungeon Master (MVP)

## Document Status
Draft v1

## 1) Product Summary
AI Dungeon Master is a single-player, chat-first web application where a player interacts with an AI Game Master (DM) through commands and roleplay text. The system narrates scenes, controls NPCs, enforces simplified tabletop rules, and updates visual context with AI-generated scene art.

The MVP focuses on delivering frequent, demoable milestones with a fun gameplay loop rather than full tabletop rule parity.

## 2) Goals and Non-Goals

### Goals (MVP)
- Provide a responsive chat-based gameplay loop with slash commands.
- Enforce a simplified but consistent rule system with deterministic state updates.
- Generate scene visuals based on context changes.
- Allow pre-session customization of DM style and campaign settings.
- Persist sessions and create recap summaries for continuity.
- Architect the backend so it can evolve into a multi-agent system.

### Non-Goals (MVP)
- Full official D&D 5e/2024 rules parity.
- Multiplayer live collaboration.
- Voice input/output (future release).
- Advanced tactical simulation (line-of-sight, cover, complex status stacking).
- Commercial deployment or monetization.

## 3) Target User
- Primary user: Solo player experimenting with AI-powered tabletop experiences.
- Secondary user: Builder/engineer testing agent orchestration, RAG, and tool-calling patterns.

## 4) User Experience Requirements

### Core UX Layout
- Right panel: Live chat window for player input and DM responses.
- Left panel: Scene visual area.
  - Narrative mode: AI-generated scene/background image.
  - Combat mode: Simple square grid with 2D tokens.

### Required Commands (MVP)
- `/d20` and `/dX(+/-modifier)` for dice rolling.
- `/use <ability|spell|item>` to trigger actions.
- `/move <tile>` for combat movement.
- `/talk <target>` for directed interactions.
- `/inspect <target>` for context.

### Pre-Session Configuration
- DM tone/style (grim, humorous, cinematic, etc.).
- DM strictness (rules-light to rules-strict).
- Campaign setting and theme.
- Difficulty and pacing preferences.

## 5) Functional Requirements

### FR-1: Chat and Turn Processing
- The system must process slash commands and free-text roleplay inputs.
- The DM must return narration, outcomes, and optional player choices.

### FR-2: Rule Interpretation and Enforcement
- A Rules Agent must interpret actions and propose outcomes.
- Deterministic game logic must validate legal actions and update canonical state.
- Every dice roll must be logged and visible in chat history.

### FR-3: Game State Persistence
- Persist campaigns, turns, character state, inventory, and quest progress.
- Allow resume from latest saved state.
- Generate state snapshots every N turns for rollback/debug.

### FR-4: Scene Generation
- Generate scene art when major context changes occur (e.g., entering a tavern, combat start).
- Cache scene images by prompt hash/context hash to reduce latency and cost.

### FR-5: Basic Combat Grid
- Support turn-based combat mode with grid movement.
- Render player/enemy token positions.
- Support simplified range checks for selected actions.

### FR-6: Recap and Memory
- Create session summaries every configurable number of turns.
- Display a “Previously on...” recap when a session is resumed.

### FR-7: Multi-Agent Backbone
- Backend must expose modular interfaces for:
  - Router/Orchestrator
  - Narration Agent
  - Rules Agent
  - State Service
- Agent outputs must use structured JSON contracts.

## 6) Knowledge Hydration Requirements (RAG)

### 6.1 Rules Knowledge Base (for Rules Agent)
Goal: improve rule consistency via retrieval instead of relying only on model memory.

Sources:
- System Reference Document (SRD) and other legally permitted rule references.
- Team-authored simplified house rules for MVP.

Pipeline:
1. Ingest approved docs (PDF/text/markdown).
2. Chunk by semantic sections (actions, conditions, combat, spells).
3. Embed and store in vector index.
4. Retrieve top-k relevant passages for each rules query.
5. Require citation metadata in internal traces for observability.

Guardrail:
- If retrieval confidence is low, Rules Agent must fall back to house-rule policy and flag uncertainty.

### 6.2 DM Craft Knowledge Base (for Narration Agent)
Goal: improve pacing, scene framing, and NPC roleplay quality.

Sources:
- Publicly available GM advice guides and internally curated “good DM habits” documents.
- Team-authored style playbooks (tone, pacing, improvisation patterns).

Pipeline:
- Same ingestion/chunk/index/retrieve flow as rules corpus.
- Retrieval context should influence style and facilitation patterns, not override canonical game state.

Guardrail:
- Narration Agent cannot mutate state directly; only State Service can commit changes.

## 7) Non-Functional Requirements
- P95 turn latency target: < 4s without new image generation.
- Image generation may be async with placeholder UI.
- Deterministic state writes with idempotent turn IDs.
- Full turn audit log for debugging and replay.
- Secrets managed via environment variables/secret store.

## 8) Safety and Content Requirements
- Configurable content boundaries for session themes.
- Block disallowed/unsafe output categories.
- Clear labeling that this is AI-generated gameplay.
- Preserve user control: allow regenerate and undo (where state-safe).

## 9) Success Metrics (MVP)
- Time-to-first-play session: < 3 minutes.
- Command parse success rate: > 95% for supported commands.
- Session resume success rate: > 99%.
- At least one complete play loop demo:
  setup -> explore -> combat -> recap -> resume.

## 10) Open Questions
- Which art provider to use first (hosted API vs self-hosted model)?
- How strict should MVP rules adherence be versus “fun-first” improvisation?
- What subset of spells/abilities ships in MVP?
- What legal corpus boundaries apply for imported rules/advice materials?

## 11) Future Releases
- Multiplayer sessions.
- Voice mode (TTS/STT).
- Rich map editor and terrain effects.
- AI-generated character portraits and persistent cast gallery.
- Analytics dashboard for session quality and model cost.
