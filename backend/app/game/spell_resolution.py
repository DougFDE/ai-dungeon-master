from __future__ import annotations

import json
import random
from dataclasses import dataclass
from pathlib import Path
from typing import Any

SPELLS_DIR = Path(__file__).resolve().parent.parent / "data" / "spells"


@dataclass(frozen=True)
class SpellOutcome:
    spell_id: str
    spell_name: str
    tier: str
    score: int
    accuracy: int
    completion: int
    speed: int
    damage: int
    self_damage: int
    message: str


class SpellDefinitionError(ValueError):
    """Raised when a spell definition file is missing or malformed."""



def load_spell_definition(spell_id: str) -> dict[str, Any]:
    path = SPELLS_DIR / f"{spell_id}.json"
    if not path.exists():
        raise SpellDefinitionError(f"Unknown spell '{spell_id}'.")

    with path.open("r", encoding="utf-8") as file:
        data = json.load(file)

    required_top_level = {"id", "name", "rune_id", "flash_ms", "time_limit_ms", "scoring", "thresholds", "effect", "ui"}
    missing = sorted(required_top_level - set(data))
    if missing:
        raise SpellDefinitionError(
            f"Spell '{spell_id}' is missing required fields: {', '.join(missing)}"
        )
    return data



# Bucket a numeric cast score into one of critical_fail/fail/normal/strong/perfect using the spell's per-tier max thresholds.
def classify_score(score: int, thresholds: dict[str, Any]) -> str:
    if score <= int(thresholds["critical_fail_max"]):
        return "critical_fail"
    if score <= int(thresholds["fail_max"]):
        return "fail"
    if score <= int(thresholds["normal_max"]):
        return "normal"
    if score <= int(thresholds["strong_max"]):
        return "strong"
    return "perfect"



def resolve_fireball_cast(
    *,
    spell_name: str,
    spell_id: str,
    score: int,
    accuracy: int,
    completion: int,
    speed: int,
    thresholds: dict[str, Any],
    effect: dict[str, Any],
    rng: random.Random | None = None,
) -> SpellOutcome:
    roller = rng or random.Random()
    tier = classify_score(score, thresholds)
    base_damage = roller.randint(int(effect["base_min"]), int(effect["base_max"]))
    damage = 0
    self_damage = 0

    if tier == "critical_fail":
        self_damage = roller.randint(
            int(effect["critical_fail_self_damage_min"]),
            int(effect["critical_fail_self_damage_max"]),
        )
        message = (
            f"The {spell_name} rune collapses in your hands. The spell backfires for {self_damage} fire damage to you "
            "instead of reaching your target."
        )
    elif tier == "fail":
        message = (
            f"The {spell_name} sputters out before it fully forms. The blast misses and disperses into harmless sparks."
        )
    elif tier == "normal":
        damage = base_damage
        message = (
            f"Your {spell_name} lands solidly for {damage} fire damage. The rune holds, but only just."
        )
    elif tier == "strong":
        damage = round(base_damage * float(effect["strong_multiplier"]))
        message = (
            f"Your {spell_name} burns bright and true for {damage} fire damage. The rune flares with confident force."
        )
    else:
        damage = round(base_damage * float(effect["perfect_multiplier"]))
        message = (
            f"Perfect cast. Your {spell_name} detonates with terrifying precision for {damage} fire damage, "
            "leaving a blazing wake in the air."
        )

    return SpellOutcome(
        spell_id=spell_id,
        spell_name=spell_name,
        tier=tier,
        score=score,
        accuracy=accuracy,
        completion=completion,
        speed=speed,
        damage=damage,
        self_damage=self_damage,
        message=message,
    )



def resolve_spell_cast(
    *,
    spell_id: str,
    score: int,
    accuracy: int,
    completion: int,
    speed: int,
    rng: random.Random | None = None,
) -> SpellOutcome:
    spell = load_spell_definition(spell_id)

    if spell_id == "fireball":
        return resolve_fireball_cast(
            spell_name=str(spell["name"]),
            spell_id=str(spell["id"]),
            score=score,
            accuracy=accuracy,
            completion=completion,
            speed=speed,
            thresholds=spell["thresholds"],
            effect=spell["effect"],
            rng=rng,
        )

    raise SpellDefinitionError(f"Spell '{spell_id}' does not have a resolver yet.")
