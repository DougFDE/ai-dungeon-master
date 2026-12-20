import os
from typing import Any, Mapping

import anthropic

MODEL = os.getenv("ANTHROPIC_MODEL", "claude-sonnet-4-6")

ALLOWED_SKILLS = {
    "investigation",
    "perception",
    "stealth",
    "persuasion",
    "athletics",
    "arcana",
    "survival",
    "insight",
}


def _client() -> anthropic.Anthropic:
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        raise RuntimeError("ANTHROPIC_API_KEY is not set. Check backend/.env")
    return anthropic.Anthropic(api_key=api_key)


def build_dm_system_prompt(dm_settings: Mapping[str, Any] | None = None) -> str:
    dm_settings = dm_settings or {}

    tone = str(dm_settings.get("tone") or "cinematic").lower()
    verbosity = str(dm_settings.get("verbosity") or "medium").lower()
    strictness = str(dm_settings.get("strictness") or "balanced").lower()
    setting_seed = str(dm_settings.get("settingSeed") or "classic fantasy tavern").strip()

    tone_map = {
        "grim": "dark, gritty, dangerous atmosphere",
        "humorous": "light, witty, playful atmosphere",
        "cinematic": "dramatic, vivid, movie-like atmosphere",
    }
    verbosity_map = {
        "short": "Keep responses very concise (1-2 sentences).",
        "medium": "Keep responses concise (2-5 sentences).",
        "long": "Use richer detail (4-8 sentences) but stay focused.",
    }
    strictness_map = {
        "loose": "Favor fun and momentum over strict rules.",
        "balanced": "Balance narrative fun with consistent rule awareness.",
        "strict": "Be rules-conscious and enforce consequences consistently.",
    }

    return (
        "You are a skilled fantasy Dungeon Master running a tabletop RPG session. "
        "You remember everything that has happened in this session and build on it continuously.\n\n"
        f"Tone: {tone_map.get(tone, tone_map['cinematic'])}\n"
        f"Verbosity: {verbosity_map.get(verbosity, verbosity_map['medium'])}\n"
        f"Rule strictness: {strictness_map.get(strictness, strictness_map['balanced'])}\n"
        f"World seed: {setting_seed}\n\n"
        "Behavior rules:\n"
        "- Narrate outcomes clearly and immersively, referencing earlier events when relevant.\n"
        "- Respect player agency and keep momentum.\n"
        "- End each response with a clear next-action prompt.\n"
        "- Do not output JSON or break the fourth wall.\n"
        "- Track what the player has done and let the world react to it."
    )


def generate_dm_response(
    player_text: str,
    dm_settings: Mapping[str, Any] | None = None,
    conversation_history: list[dict] | None = None,
) -> tuple[str, list[dict]]:
    """
    Returns (narration_text, updated_conversation_history).
    Pass conversation_history in on each call to give the DM memory.
    """
    history = list(conversation_history or [])
    history.append({"role": "user", "content": player_text})

    response = _client().messages.create(
        model=MODEL,
        max_tokens=1024,
        system=build_dm_system_prompt(dm_settings),
        messages=history,
    )

    text = response.content[0].text.strip()
    history.append({"role": "assistant", "content": text})
    return text, history


def generate_check_outcome(
    *,
    action_text: str,
    skill: str,
    dc: int,
    roll_total: int,
    dm_settings: Mapping[str, Any] | None = None,
    conversation_history: list[dict] | None = None,
) -> tuple[str, list[dict]]:
    """
    Narrates the outcome of a skill check roll.
    Returns (narration_text, updated_conversation_history).
    """
    success = roll_total >= dc
    margin = roll_total - dc
    outcome = "success" if success else "failure"

    prompt = (
        f"Resolve this skill check as the DM.\n"
        f"Player action: {action_text}\n"
        f"Skill: {skill} | DC: {dc} | Roll: {roll_total} | Outcome: {outcome} | Margin: {margin}\n\n"
        "Rules:\n"
        "1. The outcome MUST match the roll result above — do not override it.\n"
        "2. Higher positive margin = stronger benefit or bonus detail.\n"
        "3. Larger negative margin = complication or missed opportunity.\n"
        "4. Keep it immersive, 2-5 sentences, end with a next-action prompt."
    )

    return generate_dm_response(prompt, dm_settings=dm_settings, conversation_history=conversation_history)


def plan_next_action(
    action_text: str,
    dm_settings: Mapping[str, Any] | None = None,
) -> dict:
    """
    Orchestrator call: decides what kind of event the player's action should trigger.
    Returns a dict with keys: mode, skill, dc, reason.
    Modes: narration | skill_check | qte_arrows | rune_trace
    """
    import json

    prompt = (
        "You are a game director for a tabletop RPG. "
        "Decide how to handle this player action. "
        "Return ONLY valid JSON with these keys:\n"
        "  mode: one of 'narration', 'skill_check', 'qte_arrows', 'rune_trace'\n"
        "  skill: skill name if skill_check (else empty string)\n"
        "  dc: integer difficulty 8-25 if skill_check (else 0)\n"
        "  reason: one sentence explaining the choice\n\n"
        f"Allowed skills: {', '.join(sorted(ALLOWED_SKILLS))}\n\n"
        "Selection guide:\n"
        "- rune_trace: player is casting a spell\n"
        "- qte_arrows: urgent physical reaction needed (dodge, grab, sprint)\n"
        "- skill_check: uncertain, risky, or contested non-combat action\n"
        "- narration: everything else\n\n"
        f"Player action: {action_text}"
    )

    try:
        response = _client().messages.create(
            model=MODEL,
            max_tokens=256,
            system="You are a game rules planner. Output only valid JSON, no markdown, no explanation.",
            messages=[{"role": "user", "content": prompt}],
        )
        raw = response.content[0].text.strip()
        # Strip markdown code fences if model wraps them
        if raw.startswith("```"):
            raw = raw.split("\n", 1)[-1].rsplit("```", 1)[0].strip()
        data = json.loads(raw)
    except Exception:
        return _heuristic_plan(action_text)

    mode = str(data.get("mode", "narration"))
    if mode not in {"narration", "skill_check", "qte_arrows", "rune_trace"}:
        mode = "narration"

    skill = str(data.get("skill", "")).strip().lower()
    if skill not in ALLOWED_SKILLS:
        skill = ""
        if mode == "skill_check":
            mode = "narration"

    dc = max(8, min(25, int(data.get("dc", 12)))) if mode == "skill_check" else 0

    return {
        "mode": mode,
        "skill": skill,
        "dc": dc,
        "reason": str(data.get("reason", "")),
    }


def _heuristic_plan(action_text: str) -> dict:
    """Keyword-based fallback used when no API key is present or the LLM call fails."""
    lowered = action_text.lower()
    spell_keywords = {"cast", "fireball", "spell", "magic", "arcane", "conjure", "invoke"}
    qte_keywords = {"sprint", "dodge", "jump", "grab", "dive", "run", "flee", "dash", "react"}
    check_keywords = {"investigate", "search", "persuade", "sneak", "hide", "perceive", "examine", "inspect"}

    if any(k in lowered for k in spell_keywords):
        return {"mode": "rune_trace", "spell_id": "fireball", "skill": "", "dc": 0, "reason": "heuristic: spell intent"}
    if any(k in lowered for k in qte_keywords):
        return {"mode": "qte_arrows", "skill": "", "dc": 0, "reason": "heuristic: physical reaction"}
    if any(k in lowered for k in check_keywords):
        skill = "investigation"
        if "sneak" in lowered or "hide" in lowered:
            skill = "stealth"
        elif "persuade" in lowered or "convince" in lowered:
            skill = "persuasion"
        elif "perceive" in lowered or "notice" in lowered:
            skill = "perception"
        elif "arcane" in lowered or "magic" in lowered:
            skill = "arcana"
        return {"mode": "skill_check", "skill": skill, "dc": 12, "reason": "heuristic: uncertain action"}
    return {"mode": "narration", "skill": "", "dc": 0, "reason": "heuristic: default"}
