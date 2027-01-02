"""Language packs hold the words and voices Finn uses in English and Filipino."""

import re

import pytest

from ultron import languages


def _full(kind):  # the brain's own confirmation pattern
    return re.compile(
        rf"^\s*({languages.phrases(kind)})\b[\s.!,]*((please|po|sir|finn)[\s.!,]*){{0,2}}$",
        re.I,
    )


def test_english_and_filipino_are_the_packs():
    assert list(languages.packs()) == ["en", "fil"]
    assert all(p["checked_by"] for p in languages.packs().values())


@pytest.mark.parametrize("said", ["yes", "Oo", "opo", "Oo po, Finn", "ituloy mo na"])
def test_clear_yes_approves(said):
    assert _full("yes").match(said)


@pytest.mark.parametrize(
    "said",
    ["sige", "hindi", "huwag", "wag mo ituloy", "teka", "oo pero huwag", "ha?", "okay lang ako"],
)
def test_unclear_or_no_does_not_approve(said):
    assert not _full("yes").match(said)


@pytest.mark.parametrize("said", ["hindi", "huwag po", "wag", "teka lang", "ayoko", "no"])
def test_no_cancels(said):
    assert re.match(rf"^\s*({languages.phrases('no')})\b", said, re.I)


@pytest.mark.parametrize(
    "kind, said",
    [
        ("remember", "tandaan mo ang birthday ko"),
        ("remember", "huwag mong kalimutan ang meeting"),
        ("forget", "burahin mo yan"),
        ("remind", "ipaalala mo sa akin bukas"),
    ],
)
def test_memory_and_reminder_words(kind, said):
    assert re.search(rf"\b({languages.phrases(kind)})\b", said, re.I)


def test_do_not_forget_is_not_forget():
    assert not re.search(
        rf"\b({languages.phrases('forget')})\b", "huwag mong kalimutan ang meeting", re.I
    )
