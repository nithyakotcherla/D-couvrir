# Voice / Chat Commands

Commands you can ask the assistant (by typing in the chat or speaking, including
through the "June" wake word) to actually control the app, not just answer questions.

You don't need to say these exact words — say it however feels natural. Common
exact phrasings are matched instantly with no extra delay; anything else is
matched by an AI that reads this file, so any reasonable way of asking works.

---

## select_pocket
**Does:** Selects a specific detected binding pocket in the Binding Site section
(visually highlights its card, enables the Confirm Selection button, fades the
others in the 3D view).
**Needs:** which pocket — a letter (A, B, C…), an ordinal ("the first one",
"the second pocket"), or a plain number (1, 2, 3…).
**Say it like:** "select pocket A" · "pick pocket B" · "choose pocket C" ·
"I want pocket A" · "go with pocket B" · "let's use the first one" ·
"grab the second pocket"

## confirm_selection
**Does:** Confirms whichever pocket is currently selected and advances to the
Docking section.
**Needs:** nothing (a pocket must already be selected).
**Say it like:** "confirm selection" · "confirm it" · "lock that in" ·
"go with this one" · "yes, confirm" · "that's the one"

## next_section
**Does:** Moves forward to the next pipeline section, if it's unlocked
(Binding → Docking → Potency → Safety → Verdict).
**Needs:** nothing.
**Say it like:** "next section" · "go to the next one" · "move on" ·
"what's next" · "continue" · "next please"

## previous_section
**Does:** Moves back to the previous pipeline section.
**Needs:** nothing.
**Say it like:** "go back" · "previous section" · "take me back" ·
"the last one" · "back up"

## go_to_section
**Does:** Jumps directly to a named section, if it's already unlocked.
**Needs:** which section — one of: binding, docking, potency, safety, verdict.
**Say it like:** "go to potency" · "show me the verdict" · "open safety" ·
"take me to docking" · "let's look at the safety results" · "jump to the verdict"

## switch_view
**Does:** Switches the main 3D viewer between showing the protein structure and
showing the drug molecule.
**Needs:** which view — protein or drug.
**Say it like:** "switch to protein view" · "show me the drug" · "switch to the
drug tab" · "let's look at the protein" · "show the protein structure"

## toggle_ai_chat
**Does:** Opens or closes the AI chat drawer (the panel this conversation happens in).
**Needs:** whether to open or close it.
**Say it like:** "open the ai chat" · "close the chat" · "open chat window" ·
"hide the chat" · "bring up the chat panel"

## toggle_gesture
**Does:** Turns hand-gesture camera control of the 3D viewer on or off (control
the view by moving your hand in front of the camera instead of the mouse).
**Needs:** whether to turn it on or off.
**Say it like:** "turn on gesture control" · "open gesture" · "close gesture" ·
"give it to my hand" · "let me control it with my hands" · "hand control please" ·
"turn off hand tracking" · "stop the hand camera" · "I want to use my hands now"

## fit_view
**Does:** Resets/fits the 3D viewer's camera so the whole structure is
centered and visible (undoes any zoom/pan drift).
**Needs:** nothing.
**Say it like:** "fit the view" · "fit the protein" · "reset the view" ·
"fit to screen" · "center the structure" · "show me the whole thing" ·
"reset the camera"

## toggle_spin
**Does:** Turns the 3D viewer's automatic slow rotation on or off.
**Needs:** whether to turn it on or off.
**Say it like:** "spin it" · "start spinning" · "stop spinning" · "make it
rotate" · "stop the rotation" · "turn off the spin" · "let it spin"

## zoom
**Does:** Zooms the 3D viewer in or out one step.
**Needs:** direction — in or out.
**Say it like:** "zoom in" · "zoom out" · "get closer" · "zoom in a bit" ·
"can you zoom out" · "get in closer on the structure"

## rotate
**Does:** Rotates the 3D structure by a specific amount in a specific direction.
**Needs:** degrees (a number, defaults to 45 if not said) and a direction — one
of: up, down, left, right, up-right, up-left, down-right, down-left (defaults
to right if not said).
**Say it like:** "rotate 180 degrees" · "rotate it 90 degrees to the left" ·
"turn the structure upward" · "rotate right" · "spin it 45 degrees up-right" ·
"turn it 30 degrees downward" · "rotate 60 degrees to the bottom left"

## voice_off
**Does:** Stops the assistant from listening entirely - no ambient
listening, not even for "June" - until manually turned back on by clicking
the mic button (a voice command can't turn it back on once it's fully off,
since nothing is listening anymore).
**Needs:** nothing.
**Say it like:** "turn off" · "turn yourself off" · "stop listening" ·
"turn off the mic" · "mute yourself" · "go silent" · "be quiet" ·
"shut yourself off" · "stop listening to me"

## voice_pause
**Does:** Stops listening for a specific amount of time, then automatically
starts listening again on its own (no click needed) - like a snooze, not a
full off.
**Needs:** how long — a number of seconds (or minutes).
**Say it like:** "hold on for 30 seconds" · "wait 2 minutes" · "pause for 10
seconds" · "give me a minute" · "don't listen for 20 seconds" · "hold off for
a bit"

---

## What's NOT a command

Anything that's a real question — asking *why* something is the way it is,
asking for an explanation, comparing two things, asking about the disease or
the science — is NOT one of these commands and should be answered normally
(e.g. "why is pocket A better than B", "what does druggability mean",
"is this drug safe"). When in doubt, treat it as a question, not a command.
