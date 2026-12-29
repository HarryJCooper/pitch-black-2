# What to improve next, most worthwhile first

Harry's own remarks after listening go above everything here.

1. **Told apart from real rooms.** soundcheck/real/tell.py can still tell our rooms from real ones about 80 times in 100 (50 is guessing). What is left: too much between 15 and 60 ms from 1 kHz up, and early echoes that vary less from seat to seat than real ones. How loud a room should be next to a voice is open: a chapel measured with an all-round loudspeaker says ours is 3 dB too quiet, rooms measured with ordinary loudspeakers say it is right.
2. **Room sound with a direction.** Checked in 12 to 15 real corridors, rooms and halls: the late echo reaches the two ears about as alike as ours does, so there is nothing to add there. What real rooms do have is a level in each band that differs by about 1 dB between the ears from seat to seat. Low priority.
3. **Doorways, further.** doors.py is 3.2 dB off on average out of sight and 2.7 in sight, which was 2.3 before rooms with a copied decay had their loudness worked out from it. Find out why. A door leaf is now part of the engine (`swing`), and it was not the cause of the worst walk. Two things in a row are added up, not solved together.
4. **Score more of what isn't scored.** Corridors with turns, a talker turned away, and rooms next door through a closed door. Same rule: a licence that allows commercial use.
5. **Outdoors.** Yards and streets have almost no sound of their own. Add echoes from far walls and the ground, and compare with measured courtyards and forests.
6. **Long tunnels.** Sound along a tunnel does not spread evenly. The tail should change with distance as measured corridors do.
7. **Clear enough up close.** The chapel at 2.6 m is still about two steps less clear than the recording.
8. **More rooms of known size.** SIZES.md has 25. levels.py uses 15 of them: ours are 1 to 2 dB too loud next to the voice at 1 kHz and about 5 at 8 kHz, which may be the loudspeaker and not the rooms.
   Also find more large, hard halls that ring about 2 seconds: only the Detmold concert hall is close, and the next nearest are corridors and stairs, which lose treble faster and make a marble hall look too bright beside them.
9. **Real iPhone cost.** Measure it on the phone, not on a server.
