# Pitch Black: Follow the Listener

SPOILERS. Harry plays this cold: do not post this page, or any map, to Harry.

**In a line.** You follow one man's voice and his clicks out of a place you have never heard before. Everything between you and him is sound: walls that dull him, rooms that change him, and people who must not hear you.

**Who you are.** Dusklight, where everyone is blind. The Church stops the ears of the people who ring its great bell. You have pulled the left-hand rope since you were a child, with wax in your ears. You have never heard a room. That is why somebody has to teach you.

**Who he is.** The Listener was a ringer too, forty years ago, with no wax. He gets people out, one at a time, always the same way: he goes ahead, finds out who is about, and calls you over when it is clear. Two people together make twice the noise, so he is never beside you. Wardens listen for feet and voices. A tongue click passes for a timber or a drip, so when it is not safe to talk he clicks.

**What he is not telling you.** The bell took his hearing, from the top down. He can no longer hear keys, or rain, or a man whistling two rooms off. He came for you because you kept time for years by feel alone, and he needs a pair of ears to get out himself. It is planted from the start ("How close was he? I lost him"), it breaks in the room with no echo, and from there he follows you.

**What you do.** Always the same thing: get to him. His voice or his click is always there to go to. Each place adds one way of hearing, taught by him once, then used against somebody.

| | Place | New thing | In the way | About |
|---|---|---|---|---|
| 1 | The undercroft | turning and walking to a voice; blocked against open; a click and what comes back; a door open a crack; standing still | one warden, Pike, who whistles, mutters and is nagged over his radio | 10 min |
| 2 | Under the boards | somebody on the floor above: move while he moves | Pike, overhead, then on your floor | 5 min |
| 3 | The yard | rain draws the shapes of things, and hides you | the gate warden, who talks to his dog | 4 min |
| 4 | The bell | walk while it rings, stop before it dies. You used to pull it | two who whisper their prayers; this is the only place with two | 5 min |
| 5 | The wool room | no echo at all. He loses himself in it, and you find him | nobody | 3 min |
| 6 | The long way out | he follows your clicks | Pike again, and he knows somebody is missing | 5 min |

Then a cell like the first one, somebody else with wax in their ears, and you click.

**Rules.** One new thing at a time, and it is played with before the next. In every new place nobody speaks and nothing threatens for the first ten seconds or so. At most three or four sounds at once: him, the place, the man in the way, you. A warden is known by whistling, talk or his radio, never by feet: his soles are hard and quiet, yours are soft. One hint, then another only if you are stuck. Standing still is always safe. Everything goes through the one simulation, his clicks most of all: their echoes are the room's own.

**Would somebody really?** He goes first because one pair of feet is a mouse and two is a search party. Pike is on nights and bored, so he whistles. Control nags him because he forgets to report. Nobody chases you until somebody has a reason to know you are gone.

## Three things to make clear on a first listen (not built)

Written 1 January 2027. All of it uses lines and sounds the game already has.

**The ending.** What should be understood: somebody else has wax in their ears, you take it out, and they walk to your click. Now the only cue for the wax is two rubs, 3 m off, of a person nobody has met.
- Begin it as the game began: the same bell, heard through wax, for four seconds (`M.wax`), then clear. The player has heard that change once, at the start, and it meant one thing. Here it is the other person's ears, so play it as a memory, short, before their first rub.
- Walk the player to the bed first. Let them go to the breathing, as they went to the old man, and put the rubs within a metre, one on each side, with a small gasp after the second, as in the opening.
- The old man says `o_wax` ("That was wax. You've had it in your ears since you were small") at the start. Let `z_1` ("Go on, then. They'll follow you") come only after the gasp, so "they" is somebody you have just heard.
- Every click of yours is answered by two bare steps nearer, and nothing moves between clicks. Cause and effect is what says "they follow you". Now the steps come on a timer after the first click.
- End on their hand, then their first try at a click, clumsy and close: a click at a lower `skill`. Then the bell.
- Test: somebody who hasn't played it says in a sentence what happened.

**The first bell.** What should be understood: it is enormous, it is the rope you pulled, and it hides you. Now the first stroke comes under the old man's radio.
- He turns the radio off himself before `n_rope` ("You know this place"), with the switch clearly heard, and it stays off until the first peal has died. Two seconds of nothing, the latch, then the stroke.
- The first peal is one stroke, not two or three, and nobody speaks until it is gone. Then `n_bell`, then the next peal is for walking.
- No music anywhere in this place while it rings. His clicks are enough to follow.
- Measure: for the first stroke's first second, everything else at least 20 dB below it at the ears.

**A lost player asks for help.** Now a click when you have been lost for 12 seconds brings a word from him, but nothing tells you so, and it is the same gesture as an ordinary click.
- Two clicks within a second and a half mean "where are you?", as his two clicks mean "come". It is the same language, so it needs teaching only once, at `c_trade`.
- He answers at once: two clicks if the way is safe, and once more from the nearest doorway on the way to him if there is a wall between. If a guard would hear him he stays silent, and that is an answer too: be still.
- Three asks within half a minute: he comes back to where you can hear him in the clear, and waits there. Nobody is ever further than one wall from him.
- In the spoken help on the pause page: "Lost? Click twice, and he answers."
- Test: `find.js` with a player who walks off at random for 20 seconds and then only asks. All 8 of 8 should reach him within a minute.
