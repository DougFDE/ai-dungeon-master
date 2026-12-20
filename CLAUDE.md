# AI Dungeon Master: Project Context

## What This Is
Single-player AI-driven story game. Player chats with an AI Dungeon Master that narrates a fantasy RPG, fires interactive mini-games (QTE arrows, rune tracing), generates scene images, and enforces simplified game mechanics. Goal: fun first, solid agent architecture second.

## Stack
- **Backend:** Python, FastAPI, WebSocket (`backend/`)
- **Frontend:** Next.js + TypeScript (`frontend/`)
- **LLM:** Claude API (Anthropic SDK): migrated from OpenAI
- **Image Gen:** fal.ai + Flux model (replacing OpenAI image gen)
- **DB (planned):** PostgreSQL + Alembic

## Agent Architecture (target)
```
OrchestratorAgent
├── DMNarrationAgent  : storytelling, NPC dialogue, RAG-backed (story refs + DM tips)
└── GameplayAgent     : HP/damage, QTE triggers, dice interpretation, mechanics
```
- Orchestrator decides which agent handles each player input
- Agents communicate via MCP tools (dice, image gen, state reads/writes)
- Deterministic Python handles all game mechanics; LLMs handle narration/planning only

## Key Files
- `backend/app/main.py`: FastAPI app, WebSocket handler, in-memory state
- `backend/app/services/dm_llm.py`: LLM calls (being refactored to Claude + agent split)
- `backend/app/game/dice.py`: Deterministic dice engine
- `backend/app/game/interactive_events.py`: QTE + rune trace event builders
- `backend/app/game/spell_resolution.py`: Spell outcome resolution
- `frontend/src/app/page.tsx`: Main game UI
- `frontend/src/hooks/useSessionSocket.ts`: WebSocket client hook

## Current State (as of April 2026)
**Built:**
- WebSocket loop, dice engine, DM narration, skill check planner
- Arrow QTE and rune trace (fireball) mini-games
- Async image jobs (OpenAI image gen: keeping for now)
- DM settings modal (tone, verbosity, strictness, setting seed)
- Claude API migration complete: DM now has per-session conversation history
- Markdown rendering in chat panel (react-markdown)
- "DM is thinking" indicator shows after dice rolls
- Gameplay agent: QTE triggering fixed, contextual QTE prompts, climb → Athletics check
- DM narration agent: rich specialized system prompt, distinct tone per setting
- Two-agent split in dm_llm.py: DMNarrationAgent + GameplayAgent (plan_next_action)

**Known issues / next up:**
- No DB persistence: session dies on server restart (next milestone)
- Proper 3-agent class split with Orchestrator as a real module
- RAG pipelines (story references + DM craft tips)
- Combat grid
- fal.ai image gen migration (when ready to drop OpenAI)
- Eval harness

## How to Run
```bash
# Backend
cd backend
.venv\Scripts\activate
uvicorn app.main:app --reload --port 8000

# Frontend
cd frontend
npm run dev
```
Backend: http://localhost:8000 | Frontend: http://localhost:3000
WebSocket: ws://localhost:8000/ws/session/local-dev

## Coding Conventions
- Keep deterministic game logic in `backend/app/game/`: no LLM calls there
- LLM calls only in `backend/app/services/`
- All agent outputs use structured JSON contracts
- Fail-soft on LLM errors: never crash the gameplay loop
- Every new agent function needs a test in `backend/tests/`
- Python type hints on all function signatures

## Known Issues / Tech Debt
- `main.py` and `session_handlers.py` duplicate WebSocket event handling: consolidate into session_handlers
- All state is in-memory (dies on restart): DB persistence is next after agent migration
- Image gen still on OpenAI: migrating to fal.ai + Flux

## Roadmap Priority Order
1. Claude API migration with conversation history ← CURRENT
2. Orchestrator + DM agent + Gameplay agent split
3. DB persistence (PostgreSQL + Alembic)
4. RAG pipelines (story references + DM craft tips)
5. Combat grid
6. fal.ai image gen migration
7. Eval harness
8. Public demo deploy
