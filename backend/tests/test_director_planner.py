import pytest

from app.services.dm_llm import plan_next_action, ALLOWED_SKILLS


def test_plan_spell_intent_without_api_key(monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    plan = plan_next_action("I cast a fireball at the ogre")
    assert plan["mode"] == "rune_trace"


def test_plan_physical_reaction_without_api_key(monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    plan = plan_next_action("I sprint and dodge the collapsing trap!")
    assert plan["mode"] == "qte_arrows"


def test_plan_investigation_without_api_key(monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    plan = plan_next_action("I investigate the strange markings on the wall.")
    assert plan["mode"] == "skill_check"
    assert plan["skill"] in ALLOWED_SKILLS


def test_plan_default_narration_without_api_key(monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    plan = plan_next_action("I walk into the tavern and sit down.")
    assert plan["mode"] == "narration"
