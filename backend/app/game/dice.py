import random
import re
from dataclasses import dataclass


class DiceParseError(ValueError):
    """Raised when dice notation is invalid."""


@dataclass(frozen=True)
class DiceSpec:
    count: int
    sides: int
    modifier: int
    notation: str


DICE_PATTERN = re.compile(r"(\d*)d(\d+)([+-]\d+)?")


# Parse a slash-prefixed dice command (e.g. /2d20+3) into a validated DiceSpec, enforcing count and side bounds.
def parse_dice_command(command_text: str) -> DiceSpec:
    if not isinstance(command_text, str):
        raise DiceParseError("Dice command must be text.")

    text = command_text.strip().lower()
    if not text.startswith("/"):
        raise DiceParseError("Dice command must start with '/'.")

    body = re.sub(r"\s+", "", text[1:])
    match = DICE_PATTERN.fullmatch(body)
    if not match:
        raise DiceParseError("Invalid dice format. Use /d20, /2d20, /d20+2, or /2d20-1.")

    count_str, sides_str, modifier_str = match.groups()
    count = int(count_str) if count_str else 1
    sides = int(sides_str)
    modifier = int(modifier_str) if modifier_str else 0

    if count < 1:
        raise DiceParseError("Dice count must be at least 1.")
    if sides < 2:
        raise DiceParseError("Dice must have at least 2 sides.")
    if count > 100:
        raise DiceParseError("Too many dice. Max is 100.")
    if sides > 10000:
        raise DiceParseError("Die has too many sides. Max is 10000.")

    notation = f"{count}d{sides}" if count != 1 else f"d{sides}"
    if modifier > 0:
        notation += f"+{modifier}"
    elif modifier < 0:
        notation += str(modifier)

    return DiceSpec(count=count, sides=sides, modifier=modifier, notation=notation)


# Roll the dice described by spec using the given Random (or a fresh one) and return individual rolls, modifier, and modifier-adjusted total.
def roll_dice(spec: DiceSpec, rng: random.Random | None = None) -> dict:
    roller = rng or random.Random()
    rolls = [roller.randint(1, spec.sides) for _ in range(spec.count)]
    total = sum(rolls) + spec.modifier
    return {
        "notation": spec.notation,
        "rolls": rolls,
        "modifier": spec.modifier,
        "total": total,
    }
