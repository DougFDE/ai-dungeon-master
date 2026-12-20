# AI Dungeon Master Project Plan (Iterative)

## Planning Principles
- Ship in small vertical slices with demoable output each milestone.
- Keep game state deterministic and auditable.
- Use LLMs for interpretation/narration; use Python services for rule/state enforcement.
- Defer multiplayer and voice until single-player loop is stable.

## Team Workflow
- Sprint cadence: 1 week.
- Daily output: one playable or inspectable increment.
- Definition of done per ticket:
  - feature implemented
  - tests/checks pass
  - basic instrumentation/logging added
  - documented in changelog/notes

## Architecture Workstreams
1. Frontend UX (chat + scene panel + grid)
2. Backend API + WebSocket orchestration (FastAPI)
3. Rules engine + command parser (deterministic Python)
4. Multi-agent routing and prompt contracts
5. RAG pipelines for rules corpus and DM-craft corpus
6. Image generation integration and caching
7. Persistence, replay, and summaries

## Milestone Roadmap

### Milestone 0: Foundation (Days 1-3)
Deliverables:
- Monorepo/project structure.
- FastAPI server + health endpoint.
- Frontend app shell with split-pane layout.
- WebSocket chat loop with mocked DM response.

Acceptance demo:
- User sends message; mock DM response appears in under 1s.

### Milestone 1: Command System + Dice (Days 4-7)
Deliverables:
- Slash command parser (`/d20`, `/d6+2`, `/help`).
- Deterministic dice roller utility.
- Chat event types: narration, system, roll_result.

Acceptance demo:
- Player issues dice commands and receives transparent roll logs.

### Milestone 2: Session Setup + DM Persona (Week 2)
Deliverables:
- Pre-session form for DM style/tone/strictness, setting, difficulty.
- Prompt scaffolding for Narration Agent.
- Session bootstrap endpoint.

Acceptance demo:
- Two sessions with different DM styles produce clearly different narration.

### Milestone 3: Persistence + State Service (Week 3)
Deliverables:
- PostgreSQL schema and migrations.
- Turn log persistence.
- State snapshots every N turns.
- Resume session endpoint.

Acceptance demo:
- Start, play, refresh, resume with identical state.

### Milestone 4: Action Resolution (Week 4)
Deliverables:
- `/use <ability>` pipeline.
- MVP ability catalog (small curated set).
- Deterministic HP/resource updates.

Acceptance demo:
- Use ability modifies state and narration references updated state.

### Milestone 5: Scene Art Integration (Week 5)
Deliverables:
- Scene prompt builder.
- Image provider adapter (provider-agnostic interface).
- Async image job + placeholder + cache by context hash.

Acceptance demo:
- Entering new location triggers new scene image in left panel.

### Milestone 6: Combat Grid v1 (Week 6)
Deliverables:
- 8x8 or 10x10 grid renderer.
- `/move <tile>` updates token positions.
- AI enemy turns with simple heuristics.

Acceptance demo:
- Complete one battle round with movement + ability usage.

### Milestone 7: Multi-Agent Split + Router (Week 7)
Deliverables:
- Router agent for intent classification.
- Distinct Narration Agent and Rules Agent interfaces.
- Structured JSON contracts with validation.

Acceptance demo:
- Router dispatch trace visible for each turn.

### Milestone 8: RAG Hydration (Week 8)
Deliverables:
- Rules corpus ingestion pipeline.
- DM-craft corpus ingestion pipeline.
- Retrieval layer integrated into corresponding agents.
- Internal citation traces per retrieved chunk.

Acceptance demo:
- Rules and narration quality improves with traceable retrieval references.

### Milestone 9: Stability + Eval Harness (Week 9)
Deliverables:
- Replay test script for deterministic regression checks.
- Basic quality metrics: parse success, latency, rule-conflict rate.
- Error handling and retry strategy hardening.

Acceptance demo:
- Replay of recorded session yields stable state outcomes.

## Backlog (Post-MVP)
- Multiplayer party sessions.
- Voice mode (TTS/STT).
- Advanced tactical mechanics (cover, status effects, AoE templates).
- Persistent NPC portrait gallery.
- Discord integration.

## Suggested Ticket Breakdown (First 2 Sprints)

### Sprint 1 Tickets
- FE-001 Split-pane UI scaffold
- FE-002 Chat message list + composer
- BE-001 FastAPI app + WebSocket endpoint
- BE-002 Command parser base
- GM-001 Dice roller utility and tests
- OPS-001 Local dev env + env var template

### Sprint 2 Tickets
- FE-003 Session setup form
- BE-003 Session bootstrap API
- AG-001 Narration prompt contract
- DB-001 Initial schema + Alembic migration
- DB-002 Turn log persistence
- QA-001 Smoke test for setup -> first turn

## Risk Register and Mitigations
- Risk: LLM outputs invalid JSON contracts.
  - Mitigation: schema validation + retry with correction prompt.
- Risk: rules inconsistency across turns.
  - Mitigation: deterministic state service + snapshot diff checks.
- Risk: image generation latency spikes.
  - Mitigation: async jobs, placeholder UI, cached scene reuse.
- Risk: scope creep from full D&D rules ambition.
  - Mitigation: explicit MVP rules subset and backlog triage.

## Tooling and Apps to Prepare
- Python 3.11+
- FastAPI + Uvicorn
- PostgreSQL + Alembic
- Redis (optional but recommended)
- Frontend framework (Next.js preferred)
- One LLM provider SDK
- One image generation provider SDK
- Optional vector DB for RAG (Postgres pgvector or dedicated vector store)

## Review Checkpoints
- End of each milestone: 15-minute demo + scope decision for next milestone.
- Every 2 milestones: architecture review (state model, agent boundaries, latency/cost).
- Before MVP freeze: playtest with at least 3 full sessions and capture issues.
