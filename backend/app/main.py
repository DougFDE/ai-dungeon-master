from datetime import datetime, timezone
import threading
import uuid
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.game.spell_resolution import SpellDefinitionError, load_spell_definition, resolve_spell_cast
from app.services import dm_llm
from app.services.image_gen import b64_to_data_url, generate_scene_image_b64

load_dotenv()

app = FastAPI(title="AI Dungeon Master Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── In-memory state (replaced by DB in a future milestone) ──────────────────
IMAGE_JOBS: dict[str, dict[str, Any]] = {}

# Per-session state: conversation history, pending skill checks, active events
SESSION_STATES: dict[str, dict[str, Any]] = {}


def get_session(session_id: str) -> dict[str, Any]:
    if session_id not in SESSION_STATES:
        SESSION_STATES[session_id] = {
            "conversation_history": [],   # List of {role, content} dicts for Claude
            "pending_check": None,        # Skill check waiting for a dice roll
            "active_events": {},          # Mini-game events waiting for a result
        }
    return SESSION_STATES[session_id]


class SceneImageJobCreateRequest(BaseModel):
    scene_prompt: str


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ── HTTP endpoints ───────────────────────────────────────────────────────────

@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


def _run_image_job(job_id: str, scene_prompt: str) -> None:
    IMAGE_JOBS[job_id]["status"] = "running"
    IMAGE_JOBS[job_id]["updated_at"] = now_iso()
    try:
        b64_data = generate_scene_image_b64(scene_prompt)
        IMAGE_JOBS[job_id].update({
            "status": "done",
            "image_data_url": b64_to_data_url(b64_data),
            "error": None,
            "updated_at": now_iso(),
        })
    except Exception as err:
        IMAGE_JOBS[job_id].update({
            "status": "error",
            "error": f"{type(err).__name__}: {err}",
            "updated_at": now_iso(),
        })


@app.post("/scene-image-jobs")
def create_scene_image_job(req: SceneImageJobCreateRequest) -> dict[str, Any]:
    prompt = req.scene_prompt.strip()
    if not prompt:
        return {"ok": False, "error": "scene_prompt is required"}
    job_id = str(uuid.uuid4())
    IMAGE_JOBS[job_id] = {
        "status": "queued",
        "image_data_url": None,
        "error": None,
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    threading.Thread(target=_run_image_job, args=(job_id, prompt), daemon=True).start()
    return {"ok": True, "job_id": job_id, "status": "queued"}


@app.get("/scene-image-jobs/{job_id}")
def get_scene_image_job(job_id: str) -> dict[str, Any]:
    job = IMAGE_JOBS.get(job_id)
    if not job:
        return {"ok": False, "error": "job not found"}
    return {"ok": True, "job_id": job_id, **job}


# ── WebSocket ────────────────────────────────────────────────────────────────

async def _send(ws: WebSocket, msg_type: str, payload: dict[str, Any]) -> None:
    await ws.send_json({"type": msg_type, "timestamp": now_iso(), "payload": payload})


@app.websocket("/ws/session/{session_id}")
async def session_socket(websocket: WebSocket, session_id: str) -> None:
    await websocket.accept()
    session = get_session(session_id)

    try:
        while True:
            data = await websocket.receive_json()
            msg_type = str(data.get("type", "player_message"))
            text = str(data.get("text", "")).strip()
            dm_settings = data.get("dm_settings", {})

            # ── Interactive event result (QTE / rune trace) ──────────────────
            if msg_type == "interactive_event_result":
                event_id = str(data.get("event_id", "")).strip()
                event = session["active_events"].pop(event_id, None)
                if not event:
                    await _send(websocket, "system", {"message": "That event is no longer active."})
                    continue

                if event.get("mini_game_type") == "qte_arrows":
                    score = int(data.get("score", 0))
                    max_score = int(data.get("max_score", 0))
                    success = bool(data.get("success", False))
                    msg = _narrate_qte_outcome(success, score, max_score)
                    await _send(websocket, "narration", {"message": msg})
                    # Add QTE result to conversation history so DM knows what happened
                    result_note = f"[The player {'succeeded' if success else 'failed'} a quick-time event. Score: {score}/{max_score}. Narrated: {msg}]"
                    session["conversation_history"].append({"role": "user", "content": result_note})
                    session["conversation_history"].append({"role": "assistant", "content": msg})
                    continue

                if event.get("mini_game_type") == "rune_trace":
                    score = int(data.get("score", 0))
                    accuracy = int(data.get("accuracy", 0))
                    completion = int(data.get("completion", 0))
                    speed = int(data.get("speed", 0))
                    try:
                        outcome = resolve_spell_cast(
                            spell_id=str(event["spell_id"]),
                            score=score, accuracy=accuracy,
                            completion=completion, speed=speed,
                        )
                    except SpellDefinitionError as err:
                        await _send(websocket, "system", {"message": str(err)})
                        continue

                    outcome_payload = {
                        "spell_id": outcome.spell_id,
                        "spell_name": outcome.spell_name,
                        "tier": outcome.tier,
                        "score": outcome.score,
                        "accuracy": outcome.accuracy,
                        "completion": outcome.completion,
                        "speed": outcome.speed,
                        "damage": outcome.damage,
                        "self_damage": outcome.self_damage,
                        "message": outcome.message,
                    }
                    system_msg = _format_spell_result(event, outcome_payload)
                    await _send(websocket, "system", {"message": system_msg})

                    # Ask DM to narrate the spell outcome with full context
                    spell_prompt = (
                        f"[The player cast {outcome.spell_name}. "
                        f"Result: {outcome.tier.replace('_', ' ')} (score {outcome.score}). "
                        f"{'Self-damage: ' + str(outcome.self_damage) if outcome.self_damage else 'Damage dealt: ' + str(outcome.damage)}]. "
                        "Narrate this dramatically."
                    )
                    try:
                        narration, session["conversation_history"] = dm_llm.generate_dm_response(
                            spell_prompt,
                            dm_settings=dm_settings,
                            conversation_history=session["conversation_history"],
                        )
                        outcome_payload["message"] = narration
                    except Exception:
                        pass  # Fall back to the mechanical message already sent
                    await _send(websocket, "narration", outcome_payload)
                    continue

                await _send(websocket, "system", {"message": "Unsupported interactive event."})
                continue

            # ── Empty input ──────────────────────────────────────────────────
            if not text:
                await _send(websocket, "system", {"message": "Please type something. Try /help."})
                continue

            # ── Slash commands ───────────────────────────────────────────────
            if text.startswith("/"):
                await _handle_command(
                    websocket=websocket,
                    text=text,
                    session_id=session_id,
                    session=session,
                    dm_settings=dm_settings,
                )
                continue

            # ── Free-text player action ──────────────────────────────────────
            plan = dm_llm.plan_next_action(text, dm_settings=dm_settings)
            mode = plan["mode"]

            if mode == "skill_check" and plan["skill"]:
                session["pending_check"] = {
                    "skill": plan["skill"],
                    "dc": plan["dc"],
                    "action_text": text,
                }
                await _send(websocket, "system", {
                    "message": f"Roll a {plan['skill'].title()} check: /d20 (DC {plan['dc']})"
                })
                continue

            if mode == "qte_arrows":
                event = _make_arrow_qte_event(
                    prompt="A sudden danger! React fast.",
                    difficulty="normal",
                )
                session["active_events"][event["event_id"]] = event
                await _send(websocket, "interactive_event", event)
                await _send(websocket, "system", {
                    "message": f"React! {len(event['sequence'])} keys in {event['timeout_ms'] / 1000:.1f}s."
                })
                continue

            if mode == "rune_trace":
                try:
                    event = _make_rune_trace_event(spell_id="fireball")
                    session["active_events"][event["event_id"]] = event
                    await _send(websocket, "interactive_event", event)
                    await _send(websocket, "system", {
                        "message": "Spell primed. Memorize the rune, trace it, release."
                    })
                except SpellDefinitionError as err:
                    await _send(websocket, "system", {"message": str(err)})
                continue

            # Default: narration
            try:
                dm_text, session["conversation_history"] = dm_llm.generate_dm_response(
                    text,
                    dm_settings=dm_settings,
                    conversation_history=session["conversation_history"],
                )
            except Exception as err:
                dm_text = f"The DM pauses ({type(err).__name__}). The air grows heavy with silence..."

            await _send(websocket, "narration", {"message": dm_text})

    except WebSocketDisconnect:
        # Keep session state — player may reconnect (until DB persistence lands)
        pass


# ── Command handler ──────────────────────────────────────────────────────────

async def _handle_command(
    *,
    websocket: WebSocket,
    text: str,
    session_id: str,
    session: dict[str, Any],
    dm_settings: dict[str, Any],
) -> None:
    from app.game.dice import DiceParseError, parse_dice_command, roll_dice

    lowered = text.lower()

    if lowered == "/help":
        await _send(websocket, "system", {"message": (
            "Commands:\n"
            "  /d20, /2d6, /d20+3  — roll dice\n"
            "  /cast_fireball       — cast fireball (rune trace)\n"
            "  /test_qte_easy/normal/hard — test arrow QTE\n"
            "  /help                — show this\n"
        )})
        return

    if lowered in {"/cast_fireball", "/fireball"}:
        try:
            event = _make_rune_trace_event(spell_id="fireball")
        except SpellDefinitionError as err:
            await _send(websocket, "system", {"message": str(err)})
            return
        session["active_events"][event["event_id"]] = event
        await _send(websocket, "interactive_event", event)
        await _send(websocket, "system", {"message": "Fireball primed. Memorize the rune, trace it quickly."})
        return

    if lowered in {"/test_qte", "/test_qte_easy", "/test_qte_normal", "/test_qte_hard"}:
        difficulty = "easy" if "easy" in lowered else "hard" if "hard" in lowered else "normal"
        event = _make_arrow_qte_event(
            prompt="A dart trap fires from the walls! React to dodge.",
            difficulty=difficulty,
        )
        session["active_events"][event["event_id"]] = event
        await _send(websocket, "interactive_event", event)
        await _send(websocket, "system", {
            "message": f"{difficulty.title()} QTE: {len(event['sequence'])} keys in {event['timeout_ms'] / 1000:.1f}s."
        })
        return

    # Dice command
    if "d" in lowered:
        try:
            spec = parse_dice_command(text)
            result = roll_dice(spec)
            await _send(websocket, "roll_result", result)

            pending = session.get("pending_check")
            if pending:
                try:
                    outcome, session["conversation_history"] = dm_llm.generate_check_outcome(
                        action_text=pending["action_text"],
                        skill=pending["skill"],
                        dc=int(pending["dc"]),
                        roll_total=int(result.get("total", 0)),
                        dm_settings=dm_settings,
                        conversation_history=session["conversation_history"],
                    )
                    await _send(websocket, "narration", {"message": outcome})
                except Exception as err:
                    await _send(websocket, "system", {"message": f"DM error: {err}"})
                session["pending_check"] = None
        except DiceParseError as err:
            await _send(websocket, "system", {"message": str(err)})
        return

    await _send(websocket, "system", {"message": f"Unknown command '{text}'. Try /help."})


# ── Game event builders ──────────────────────────────────────────────────────

import random

QTE_PRESETS = {
    "easy":   {"length": 3, "timeout_ms": 4500},
    "normal": {"length": 5, "timeout_ms": 5500},
    "hard":   {"length": 8, "timeout_ms": 6500},
}


def _make_arrow_qte_event(*, prompt: str, difficulty: str = "normal") -> dict[str, Any]:
    preset = QTE_PRESETS.get(difficulty, QTE_PRESETS["normal"])
    arrows = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]
    return {
        "event_id": str(uuid.uuid4()),
        "mini_game_type": "qte_arrows",
        "prompt": prompt,
        "sequence": [random.choice(arrows) for _ in range(preset["length"])],
        "timeout_ms": preset["timeout_ms"],
        "stakes": "trap_damage",
        "difficulty": difficulty,
    }


def _make_rune_trace_event(*, spell_id: str) -> dict[str, Any]:
    spell = load_spell_definition(spell_id)
    return {
        "event_id": str(uuid.uuid4()),
        "mini_game_type": "rune_trace",
        "spell_id": spell["id"],
        "spell_name": spell["name"],
        "rune_id": spell["rune_id"],
        "prompt": spell["ui"]["prompt"],
        "flash_ms": int(spell["flash_ms"]),
        "time_limit_ms": int(spell["time_limit_ms"]),
        "difficulty": spell["difficulty"],
        "scoring": spell["scoring"],
        "canvas_size": int(spell["ui"].get("canvas_size", 360)),
        "effect_preview": {
            "base_damage": f"{spell['effect']['base_min']}-{spell['effect']['base_max']}",
            "critical_fail_backlash": f"{spell['effect']['critical_fail_self_damage_min']}-{spell['effect']['critical_fail_self_damage_max']}",
        },
    }


def _narrate_qte_outcome(success: bool, score: int, max_score: int) -> str:
    if success:
        return (
            "You react just in time, twisting through the danger with only inches to spare. "
            "The trap snaps shut behind you. What do you do next?"
        )
    if score > 0:
        return (
            "You avoid the worst of it, but not all of it. Pain flashes through you as part "
            "of the mechanism catches you before you stumble free. What do you do next?"
        )
    return (
        "Too slow. The trap catches you clean and the impact throws you off balance as danger "
        "closes in. What do you do next?"
    )


def _format_spell_result(event: dict[str, Any], result: dict[str, Any]) -> str:
    spell_name = str(event.get("spell_name", result.get("spell_name", "Spell")))
    tier = str(result.get("tier", "normal")).replace("_", " ").title()
    score = int(result.get("score", 0))
    accuracy = int(result.get("accuracy", 0))
    completion = int(result.get("completion", 0))
    speed = int(result.get("speed", 0))
    damage = int(result.get("damage", 0))
    self_damage = int(result.get("self_damage", 0))
    impact = f"Backlash: {self_damage} self-damage" if self_damage > 0 else f"Damage: {damage}"
    return (
        f"{spell_name} — {tier} (score {score}). "
        f"Accuracy {accuracy}, completion {completion}, speed {speed}. {impact}."
    )
