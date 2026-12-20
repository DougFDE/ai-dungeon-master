import random

import pytest

from app.game.dice import DiceParseError, parse_dice_command, roll_dice


@pytest.mark.parametrize(
    ("command", "count", "sides", "modifier", "notation"),
    [
        ("/d20", 1, 20, 0, "d20"),
        ("/2d20+3", 2, 20, 3, "2d20+3"),
        ("/d20 +2", 1, 20, 2, "d20+2"),
        ("/d89", 1, 89, 0, "d89"),
    ],
)
def test_parse_valid_commands(command, count, sides, modifier, notation):
    spec = parse_dice_command(command)
    assert spec.count == count
    assert spec.sides == sides
    assert spec.modifier == modifier
    assert spec.notation == notation


@pytest.mark.parametrize("bad", ["/d", "/2d", "/abc", "d20", "/0d20", "/d1"])
def test_parse_invalid_commands(bad):
    with pytest.raises(DiceParseError):
        parse_dice_command(bad)



def test_roll_output_uses_modifier():
    spec = parse_dice_command("/2d6+2")
    result = roll_dice(spec, rng=random.Random(7))
    assert len(result["rolls"]) == 2
    assert all(1 <= r <= 6 for r in result["rolls"])
    assert result["total"] == sum(result["rolls"]) + 2
