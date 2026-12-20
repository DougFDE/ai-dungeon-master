from __future__ import annotations

from typing import Any, Callable

from fastapi import WebSocket

from app.game.dice import DiceParseError, parse_dice_command, roll_dice
from app.game.interactive_events import (
    format_spell_result_message,
    make_arrow_qte_event,
    make_rune_trace_event,
    narrate_qte_outcome,
)
from app.game.spell_resolution import SpellDefinitionError, resolve_spell_cast


async def send_system_message(websocket: WebSocket, *, now_iso: Callable[[], str], message: str) -> None:
    await websocket.send_json(
        {
            "type": "system",
            "timestamp": now_iso(),
            "payload": {"message": message},
        }
    )


async def send_narration_message(
    websocket: WebSocket,
    *,
    now_iso: Callable[[], str],
    payload: dict[str, Any],
) -> None:
    await websocket.send_json(
        {
            "type": "narration",
            "timestamp": now_iso(),
            "payload": payload,
        }
    )


async def handle_interactive_event_result(
    *,
    websocket: WebSocket,
    now_iso: Callable[[], str],
    data: dict[str, Any],
    active_events: dict[str, dict[str, Any]],
) -> bool:
    event_id = str(data.get("event_id", "")).strip()
    event = active_events.pop(event_id, None)
    if not event:
        await send_system_message(websocket, now_iso=now_iso, message="That event is no longer active.")
        return True

    if event.get("mini_game_type") == "qte_arrows":
        score = int(data.get("score", 0))
        max_score = int(data.get("max_score", 0))
        success = bool(data.get("success", False))
        await send_narration_message(
            websocket,
            now_iso=now_iso,
            payload={"message": narrate_qte_outcome(success, score, max_score)},
        )
        return True

    if event.get("mini_game_type") == "rune_trace":
        score = int(data.get("score", 0))
        accuracy = int(data.get("accuracy", 0))
        completion = int(data.get("completion", 0))
        speed = int(data.get("speed", 0))

        try:
            outcome = resolve_spell_cast(
                spell_id=str(event["spell_id"]),
                score=score,
                accuracy=accuracy,
                completion=completion,
                speed=speed,
            )
        except SpellDefinitionError as err:
            await send_system_message(websocket, now_iso=now_iso, message=str(err))
            return True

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

        await send_system_message(
            websocket,
            now_iso=now_iso,
            message=format_spell_result_message(event, outcome_payload),
        )
        await send_narration_message(websocket, now_iso=now_iso, payload=outcome_payload)
        return True

    await send_system_message(websocket, now_iso=now_iso, message="Unsupported interactive event.")
    return True


async def handle_command(
    *,
    websocket: WebSocket,
    now_iso: Callable[[], str],
    text: str,
    session_id: str,
    dm_settings: dict[str, Any],
    active_events: dict[str, dict[str, Any]],
    pending_checks: dict[str, dict[str, Any]],
    generate_check_outcome: Callable[..., str],
) -> bool:
    lowered = text.lower()

    if lowered == "/help":
        await send_system_message(
            websocket,
            now_iso=now_iso,
            message=(
                "Available commands:\n"
                "- /help\n"
                "- /d20\n"
                "- /2d20\n"
                "- /d20+2\n"
                "- /d20 +2\n"
                "- /d89\n"
                "- /cast_fireball\n"
                "- /test_qte_easy\n"
                "- /test_qte_normal\n"
                "- /test_qte_hard\n"
            ),
        )
        return True

    if lowered in {"/cast_fireball", "/fireball"}:
        try:
            event = make_rune_trace_event(spell_id="fireball")
        except SpellDefinitionError as err:
            await send_system_message(websocket, now_iso=now_iso, message=str(err))
            return True

        active_events[event["event_id"]] = event
        await websocket.send_json(
            {
                "type": "interactive_event",
                "timestamp": now_iso(),
                "payload": event,
            }
        )
        await send_system_message(
            websocket,
            now_iso=now_iso,
            message="Fireball primed. Memorize the rune, trace it quickly, and release the spell.",
        )
        return True

    if lowered in {"/test_qte", "/test_qte_easy", "/test_qte_normal", "/test_qte_hard"}:
        difficulty = "normal"
        if lowered == "/test_qte_easy":
            difficulty = "easy"
        elif lowered == "/test_qte_hard":
            difficulty = "hard"

        event = make_arrow_qte_event(
            prompt="A dart trap fires from the walls! Enter the sequence to dodge.",
            difficulty=difficulty,
        )
        active_events[event["event_id"]] = event
        await websocket.send_json(
            {
                "type": "interactive_event",
                "timestamp": now_iso(),
                "payload": event,
            }
        )
        await send_system_message(
            websocket,
            now_iso=now_iso,
            message=(
                f"Started {difficulty.title()} arrow QTE: "
                f"{len(event['sequence'])} keys in {event['timeout_ms'] / 1000:.1f}s."
            ),
        )
        return True

    if "d" in lowered:
        try:
            spec = parse_dice_command(text)
            result = roll_dice(spec)
            await websocket.send_json(
                {
                    "type": "roll_result",
                    "timestamp": now_iso(),
                    "payload": result,
                }
            )

            pending = pending_checks.get(session_id)
            if pending:
                dm_outcome = generate_check_outcome(
                    action_text=pending["action_text"],
                    skill=pending["skill"],
                    dc=int(pending["dc"]),
                    roll_total=int(result.get("total", 0)),
                    dm_settings=dm_settings,
                )
                await send_narration_message(
                    websocket,
                    now_iso=now_iso,
                    payload={"message": dm_outcome},
                )
                pending_checks.pop(session_id, None)
        except DiceParseError as err:
            await send_system_message(websocket, now_iso=now_iso, message=str(err))
        return True

    await send_system_message(websocket, now_iso=now_iso, message=f"Unknown command '{text}'. Try /help.")
    return True
