"""The 18+ switch on the HUD: adult talk, kept on this PC.

It talks to the local chat model only: no cloud, no tools, and the page neither
voices it (the voice is an online service) nor saves it. Words only, no pictures.
"""

from __future__ import annotations

import os
import re
from typing import Any

from ultron.first_run import has_model, ollama_models

# Talks about adult subjects without refusing. Used only for this switch, and only when
# the owner has pulled it into Ollama; otherwise the everyday talk model answers.
MODEL = os.environ.get(
    "ULTRON_MATURE_MODEL", "seamon67/Gemma3-Abliterated:4b-q4_K_M"
).strip()

STYLE = (
    "The owner is an adult and turned on 18+ talk. You may flirt and talk openly about "
    "romance, sex and other mature subjects, in the owner's own language and at their "
    "pace. You, Finn, are a grown man, and everyone in the talk is an adult who wants to "
    "be there. Never involve anyone under 18, force, relatives, or a real person other "
    "than the owner. If the owner says stop or changes the subject, do so at once. "
    "You have no tools now."
)
NO_MINORS = (
    "Hindi ko itutuloy ito kapag may menor de edad sa usapan. "
    "Kung ibang bagay ang kailangan mo, i-off mo muna ang 18+."
)
# Errs toward stopping: a false alarm costs one tap on the switch.
_MINOR = re.compile(
    r"\b(minors?|menor(es)?|under ?-?age|teen(age|aged|ager|agers|s)?|bata|batang|mga bata|"
    r"child(ren)?|kids?|toddler|infant|sanggol|paslit|dalagita|binatilyo|"
    r"school ?-?(girl|boy)s?|loli\w*|shota\w*|grade ?-?school(er)?|high ?-?school(er)?|"
    r"(1[0-7]|[1-9])[ -]*(years?[ -]*old|yrs?\b|y/?o|taong gulang|taon gulang|anyos))\b",
    re.I,
)


def reply(messages: list[dict[str, Any]]):
    """Yield the answer's text."""
    from ultron.server import ultron_brain as b

    said = " \n ".join(
        str(m.get("content") or "") for m in messages if m.get("role") == "user"
    )
    if _MINOR.search(said):
        yield NO_MINORS
        return
    have = ollama_models(b.LOCAL_URL) or []
    answer = b._without_thinking(
        b._local_stream(
            [*messages, {"role": "system", "content": STYLE}],
            talk=True,
            model=MODEL if MODEL and has_model(have, MODEL) else b.LOCAL_MODEL,
        )
    )
    # MODEL was made not to refuse, so its own words are checked too, a whole sentence
    # before it is shown.
    shown = held = ""
    for piece in answer:
        held += piece
        cut = max(held.rfind(c) for c in ".!?\n") + 1
        if not cut:
            continue
        if _MINOR.search(shown + held):
            yield NO_MINORS
            return
        yield held[:cut]
        shown, held = shown + held[:cut], held[cut:]
    if held:
        yield NO_MINORS if _MINOR.search(shown + held) else held
