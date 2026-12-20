# AI Dungeon Master

A single-player tabletop RPG in the browser where Claude is the Dungeon Master. You type what your character does, the DM narrates, and when the story calls for it the game drops you into a short skill mini-game. Draw a spell rune from memory to cast Fireball, or hit an arrow sequence in time to dodge a trap. Scenes get AI-generated art as the story moves.

The rule I built around: **the model tells the story, code runs the rules.** Dice, damage, skill checks and spell outcomes are deterministic Python, so the DM can't fudge a roll or forget your HP. Claude only decides what's happening and how it sounds.

## How a turn works

1. The player's message comes in over a WebSocket.
2. A planner call decides what kind of turn it is: plain narration, a skill check, or a mini-game.
3. Mechanics resolve in code: dice rolls, check results, spell outcomes.
4. The DM writes the narration around the result, keeping conversation memory across the session.
5. If the scene changed, an image job starts in the background and the picture appears when it's ready, without blocking the chat.

## What's in it

- **Dice engine** (`backend/app/game/dice.py`): parses commands like `/roll 2d6+3` and rolls them.
- **Mini-games:** an arrow-sequence quick-time event with difficulty presets, and a rune-tracing spell cast that's scored on how closely you match the shape (`frontend/src/lib/runeTrace/`).
- **Spell resolution:** your mini-game score sets the spell's power and narration.
- **DM settings:** tone, verbosity, rules strictness and a setting seed, chosen before the session starts.
- **Scene art:** async image jobs with polling, so a slow image never holds up the game.
- **Tests:** 20 tests for the dice parser, spell resolution and the turn planner. The planner tests also cover what happens with no API key.

## Stack

- **Backend:** Python, FastAPI, WebSockets, Anthropic SDK (narration and planning), OpenAI image API (scene art)
- **Frontend:** Next.js, React, TypeScript

## Running it

```bash
# backend
cd backend
pip install -r requirements.txt
cp .env.example .env     # ANTHROPIC_API_KEY, OPENAI_API_KEY (images)
uvicorn app.main:app --reload --port 8000
pytest                   # 20 tests

# frontend
cd frontend
npm install
npm run dev
```

Windows helper scripts are in `scripts/`.

## Where it's going

The next step is splitting the single DM into an orchestrator that routes each turn to a narration agent or a gameplay agent, with dice, images and state exposed to them as MCP tools. `docs/PRD.md` and `docs/PROJECT_PLAN.md` have the full plan.
