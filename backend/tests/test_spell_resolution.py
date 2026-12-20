import random

from app.game.spell_resolution import (
    classify_score,
    load_spell_definition,
    resolve_fireball_cast,
    resolve_spell_cast,
)


THRESHOLDS = {
    "critical_fail_max": 15,
    "fail_max": 39,
    "normal_max": 74,
    "strong_max": 90,
}

EFFECT = {
    "base_min": 18,
    "base_max": 32,
    "strong_multiplier": 1.2,
    "perfect_multiplier": 1.4,
    "critical_fail_self_damage_min": 6,
    "critical_fail_self_damage_max": 12,
}


def test_load_fireball_definition_has_balanced_damage_window():
    spell = load_spell_definition("fireball")
    assert spell["name"] == "Fireball"
    assert spell["difficulty"] == "balanced"
    assert spell["effect"]["base_min"] == 18
    assert spell["effect"]["base_max"] == 32
    assert spell["effect"]["perfect_multiplier"] == 1.4



def test_classify_score_thresholds():
    assert classify_score(10, THRESHOLDS) == "critical_fail"
    assert classify_score(30, THRESHOLDS) == "fail"
    assert classify_score(70, THRESHOLDS) == "normal"
    assert classify_score(80, THRESHOLDS) == "strong"
    assert classify_score(99, THRESHOLDS) == "perfect"



def test_resolve_fireball_critical_fail_mentions_backfire_and_self_damage():
    outcome = resolve_fireball_cast(
        spell_name="Fireball",
        spell_id="fireball",
        score=10,
        accuracy=10,
        completion=20,
        speed=15,
        thresholds=THRESHOLDS,
        effect=EFFECT,
        rng=random.Random(1),
    )
    assert outcome.tier == "critical_fail"
    assert outcome.self_damage >= EFFECT["critical_fail_self_damage_min"]
    assert outcome.damage == 0
    assert "backfires" in outcome.message.lower()



def test_resolve_fireball_perfect_mentions_perfect_cast_and_bonus_damage():
    outcome = resolve_fireball_cast(
        spell_name="Fireball",
        spell_id="fireball",
        score=98,
        accuracy=96,
        completion=95,
        speed=92,
        thresholds=THRESHOLDS,
        effect=EFFECT,
        rng=random.Random(1),
    )
    assert outcome.tier == "perfect"
    assert outcome.damage > EFFECT["base_min"]
    assert "Perfect cast" in outcome.message



def test_resolve_spell_cast_uses_spell_file_configuration():
    outcome = resolve_spell_cast(
        spell_id="fireball",
        score=82,
        accuracy=84,
        completion=80,
        speed=72,
        rng=random.Random(3),
    )
    assert outcome.spell_id == "fireball"
    assert outcome.spell_name == "Fireball"
    assert outcome.tier == "strong"
    assert outcome.damage >= 22
