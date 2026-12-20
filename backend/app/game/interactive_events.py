from __future__ import annotations

import random
import uuid
from typing import Any

from app.game.spell_resolution import load_spell_definition

QTE_PRESETS = {
    "easy": {"length": 3, "timeout_ms": 4500},
    "normal": {"length": 5, "timeout_ms": 5500},
    "hard": {"length": 8, "timeout_ms": 6500},
}



# Build a QTE arrow-press event payload — random arrow sequence sized by difficulty preset, with a unique event_id and timeout for the frontend mini-game.
def make_arrow_qte_event(*, prompt: str, difficulty: str = "normal") -> dict[str, Any]:
    chosen = QTE_PRESETS.get(difficulty, QTE_PRESETS["normal"])
    arrows = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]
    sequence = [random.choice(arrows) for _ in range(chosen["length"])]
    event_id = str(uuid.uuid4())
    return {
        "event_id": event_id,
        "mini_game_type": "qte_arrows",
        "prompt": prompt,
        "sequence": sequence,
        "timeout_ms": chosen["timeout_ms"],
        "stakes": "trap_damage",
        "difficulty": difficulty,
    }



def make_rune_trace_event(*, spell_id: str) -> dict[str, Any]:
    spell = load_spell_definition(spell_id)
    event_id = str(uuid.uuid4())
    return {
        "event_id": event_id,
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



def narrate_qte_outcome(success: bool, score: int, max_score: int) -> str:
    if success:
        return (
            "You react just in time, twisting through the danger with only inches to spare. "
            "The trap snaps shut behind you. What do you do next?"
        )
    if score > 0:
        return (
            "You avoid the worst of the trap, but not all of it. Pain flashes through you as "
            "part of the mechanism catches you before you stumble free. What do you do next?"
        )
    return (
        "You are too slow. The trap catches you cleanly, and the impact throws you off balance "
        "as danger closes in. What do you do next?"
    )



def format_spell_result_message(event: dict[str, Any], result: dict[str, Any]) -> str:
    spell_name = str(event.get("spell_name", result.get("spell_name", "Spell")))
    tier = str(result.get("tier", "normal")).replace("_", " ").title()
    score = int(result.get("score", 0))
    accuracy = int(result.get("accuracy", 0))
    completion = int(result.get("completion", 0))
    speed = int(result.get("speed", 0))
    damage = int(result.get("damage", 0))
    self_damage = int(result.get("self_damage", 0))

    if self_damage > 0:
        impact = f"Backlash: {self_damage} self-damage"
    elif damage > 0:
        impact = f"Damage: {damage}"
    else:
        impact = "Damage: 0"

    return (
        f"{spell_name} cast resolved — {tier} (score {score}). "
        f"Accuracy {accuracy}, completion {completion}, speed {speed}. {impact}."
    )
