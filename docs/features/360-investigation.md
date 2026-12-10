# 360 Investigation

Field Research roll slot 3 opens a drawing round in the same eligible habitat. Audio settings do not affect this slot. The selected research subject uses the habitat's real eligible forms and level range; up to two other species roam the same area by default.

The player draws around the subject in either direction. A loop closes and banks immediately when the line crosses any earlier part of itself and the closed section encloses the subject. There is a small touch tolerance; the player does not have to return to the first point. Lifting or canceling the gesture discards only the active line. If either the subject or a roaming Pokémon crosses that line, the stroke breaks and a heart is lost; a new stroke requires lifting. A ground glow signals the subject's pause before it moves again.

Use the optional Field Observation `settings.investigation` overrides for `loops`, `timeLimit` in seconds, `lives`, `targetSize`, `movementSpeed` (percent), and `hazards`. Unoverridden standard rounds have seven loops, 20 seconds, three hearts, and up to two hazards. Easier habitat settings use four loops and a slower target.

The existing Field Observation collectible bubble builder and claim rules apply. Bubbles are tapped between strokes, not collected by dragging over them. A verified completion follows the original activity's quest, XP, and Research Request path; the subject and companion use the existing alternate Field Research Pokémon XP and shiny follow-up rules. Browser and server share the same timed collision and enclosing-loop simulation. Settlement validates the input sequence and session before granting completion rewards.
