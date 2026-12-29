# Finding your way by mouth clicks

What the research says about human echolocation, for the Listener's clicks, the player's clicks and the lessons.
Figures were read in the sources listed at the end. For some studies only the abstract and the quoted results were read, and those are marked. Nothing here has been judged by ear yet.
"Expert" means a blind person who clicks daily. "Beginner" means new to it, unless it says trained.

## 1. The click

Three blind experts (Thaler 2017):

- Length about 3 ms, with an almost instant start and then a fade (p. 1, p. 8).
- Strongest between 2 and 4 kHz, with a smaller bump near 10 kHz (p. 6).
- Average gap between clicks in an empty room: 0.53, 0.74 and 0.68 s (p. 4). Teachers ask beginners for about one every 2 s (EchoProVIP p. 25).
- Nearly even within a 60 degree cone in front (p. 1). Read by eye from Fig 3 (p. 9): roughly 3 to 10 dB quieter at the side, and 15 dB or more quieter directly behind.

Recipe (Table 2, p. 12). Sum `strength * cos(2*pi*f*t + phase)`, then multiply by `exp(-b*t)`, with t in seconds from the start of the click.

| | f, kHz | strength | phase | b |
|---|---|---|---|---|
| Expert 1 | 3.54, 5.30, 6.93, 9.97, 11.88 | 6.58, 2.68, 2.49, 0.868, 1.00 | 1.59, 1.60, 1.65, 1.72, 1.39 | 1570 |
| Expert 2 | 2.20, 7.20, 10.78, 13.26 | 8.40, 1.22, 1.68, 0.98 | 1.46, 1.57, 1.57, 1.53 | 1050 |
| Expert 3 | 3.67, 10.01 | 5.21, 2.70 | 1.59, 1.56 | 1560 |

Checked by rebuilding them at 48 kHz:

| | strongest at | energy above 6 kHz | fades to 5% | fades to 1% | paper, 5% and 1% (p. 8) |
|---|---|---|---|---|---|
| Expert 1 | 3505 Hz | 15% | 1.9 ms | 2.9 ms | 2 and 3 ms |
| Expert 2 | 2191 Hz | 7% | 2.9 ms | 4.4 ms | 3 and 4 ms |
| Expert 3 | 3656 Hz | 21% | 1.9 ms | 3.0 ms | 2 and 3 ms |

Cautions:

- The paper calls the fade times "energy", but its numbers match the fade of the wave's height, not its energy.
- Don't use the paper's direction formula with Expert 3's printed numbers. It makes him louder at the side than in front, which contradicts Fig 3. The authors also say his recipe is the least typical (p. 9).

Experts against beginners (Thaler and Castillo-Serrano 2016, click table):

| | 2 blind experts | 14 sighted beginners, average (range) |
|---|---|---|
| length | 4.1 and 5.3 ms | 9.0 ms (3.4 to 18.1) |
| strongest pitch | 2903 and 3487 Hz | 1807 Hz (1015 to 3149) |
| peak level, relative to full scale | -3.6 dB | -13.7 dB (-17.7 to -3.4) |

Level in the real world: trained sighted people and one blind expert made clicks of about 75 to 95 dB SPL, at a headset microphone close to the mouth (Wallmeier 2014, p. 11). That is not the level at 1 m.

The Thaler and Castillo-Serrano study measures length differently from Thaler 2017, so compare only within the table. The study had 27 sighted people. The copy read lists clicks for 14, and the averages are ours.

## 2. What people can hear

| what | beginners | experts | source |
|---|---|---|---|
| change in distance to a disc | | 3 cm at 50 cm, 7 cm at 150 cm (8 people) | Thaler 2019, abstract |
| change in distance to a wall, over headphones | about 20 cm at 75 cm, 30 to 45 cm at 2 m, 60 to 80 cm at 4 m (6 sighted, heavily trained) | about 10 cm at 75 cm (1 person) | Wallmeier 2014, pp. 15 to 19 |
| distance at which a 0.6 by 2 m obstacle is noticed while walking | 45 cm sighted, 85 cm blind non-echolocators | 122 cm (1 person) | Kolarik 2017, p. 14 |
| obstacle noticed at all | 75% sighted, 96% blind non-echolocators | 100% | Kolarik 2017, p. 9 |
| direction | | 4 and 9 degrees in one test; 1.2, 1.4 and 7.6 in a finer one | Thaler 2017, p. 6 |
| telling wall shapes apart, 50% is guessing | 71% at 0.8 m, 79% at 5 m (14 sighted) | | Kritly 2021, p. 12 |
| a 31 cm gap between two 47 cm slabs, told apart from other walls, 50% is guessing | 79% at 0.8 m, 83% at 5 m (14 sighted, untrained) | | Kritly 2021, Fig 3 and p. 17 |
| change in room size | as small as 10% (sighted, trained) | | Schoernich 2013, abstract |
| a 60 cm disc there or not, 50% is guessing | 58% in session 1, 65% in session 2 (27 sighted) | much better | Thaler and Castillo-Serrano 2016 |

Cues:

- An opening is not silent. The slabs either side still answer, more than 7.5 dB weaker than a curved wall did, and duller, because high sounds slip through the gap. Listeners called it "hollow, empty, weak" (Kritly pp. 6, 15, 17).
- Loudness of the echo matters for distance. The expert and some trained people beat what loudness alone allows, probably by also using the delay (Wallmeier p. 20).
- Up close, the click hides its own echo. This is the authors' explanation for walls being easier to tell apart at 5 m (Kritly pp. 12, 17).
- Free head turning helped in a virtual corridor (Wallmeier p. 18).
- Clicks helped avoid obstacles at head height but not at ground level (Thaler 2020, abstract).
- Echoes had to be about 12 dB above the noise around 4 and 5 kHz, for experts and beginners alike (Castillo-Serrano 2021, abstract).
- Knowing the click's tone in advance helped, with or without experience (Norman and Thaler 2020, abstract).

## 3. How it is taught

26 beginners, 12 blind and 14 sighted, did 20 sessions of 2 to 3 hours over 10 weeks (Norman 2021):

| task | session 1 | later | chance |
|---|---|---|---|
| which disc is bigger | 54% | 79% in session 20 | 50% |
| which way a board is turned | 38% | 69% in session 20 | 25% |
| mazes finished, over headphones | 62% | 94% in session 14 | |
| time in a maze | 119 s | 48 s in session 14 | |
| bumps in a maze | 6.6 | 3.6 in session 14 | |

By session 14 the beginners' bumps were not reliably different from those of 4 experts, which is a small group.

The order in a European course for mobility teachers (EchoProVIP 2019). This is teaching practice, not measurement, and the authors say to fit it to the learner. Pages are the printed ones.

1. Hear the teacher make a sound with a tray in front of their face, then without (p. 27).
2. The tray moves nearer and farther (p. 28).
3. Your turn: tray there, then gone. Then left or right (p. 28).
4. Turn your head until you face a bare wall (p. 29).
5. Walk towards the wall from at least 2 m and stop close (p. 30).
6. Hollow against flat, big against small, hard against soft (pp. 31 to 32).
7. Different rooms and stairs (pp. 34 to 36).
8. A doorway beside a hard wall: a late echo or none. Often noticed only after passing it (p. 36).
9. Follow a wall, find the middle, find a corner (pp. 37 to 38).
10. Posts and obstacles, still first and then moving (pp. 39 to 40).
11. Where a wall ends at a crossing (p. 42).

What helps: comparing something with nothing, time to listen between clicks, questions instead of answers, and touching to confirm.

Caution: the course says to start somewhere not echoey, but sighted beginners judged distance better in a room with a 1.4 s echo than in a dead one, mainly at 30 cm (Tonelli 2016, pp. 5 to 9). Start in a plain, bare room, not a dead one.

## 4. What to exaggerate (suggestions, untested)

1. Stretch the delay. A wall 1 m away answers after 6 ms. Use one factor everywhere, so nearer always sounds nearer.
2. Make echoes louder. Adding 6 dB helped untrained listeners tell walls apart (Kritly, abstract).
3. Turn down the player's own click against the echo. Removing it also helped in that study.
4. Dip the background around 4 to 5 kHz for a moment after each click.
5. Widen the gap between hard and soft walls, and make openings clearly weaker and duller than wall.
6. Never change the direction an echo comes from.

Ease 1 to 3 back towards life as the player improves.

## Not found

- The narrowest opening people can hear. One gap of 31 cm was tested, and no study was found that made it smaller step by step.
- Whether untrained people can hear room size. Both studies trained their listeners first, and only the abstracts could be read.

## Sources

- Thaler et al. 2017, PLOS Computational Biology, doi 10.1371/journal.pcbi.1005670
- Thaler and Castillo-Serrano 2016, PLOS ONE, doi 10.1371/journal.pone.0154868
- Thaler et al. 2019, JARO, doi 10.1007/s10162-019-00728-0 (abstract)
- Thaler et al. 2020, doi 10.1037/xhp0000697 (abstract and collision results)
- Norman and Thaler 2020, doi 10.1037/xge0000775 (abstract)
- Castillo-Serrano et al. 2021, doi 10.1038/s41598-021-81220-9 (abstract)
- Norman et al. 2021, PLOS ONE, doi 10.1371/journal.pone.0252330
- Wallmeier and Wiegrebe 2014, PLOS ONE, doi 10.1371/journal.pone.0115363
- Kolarik et al. 2017, PLOS ONE, doi 10.1371/journal.pone.0175750 (abstract and detection results)
- Kritly et al. 2021, PLOS ONE, doi 10.1371/journal.pone.0251397 (abstract and quoted results)
- Tonelli et al. 2016, PLOS ONE, doi 10.1371/journal.pone.0156654
- Flanagin et al. 2017, "Human Exploration of Enclosed Spaces through Echolocation", PMC6705675 (abstract)
- Schoernich et al. 2013, "Psychophysics of human echolocation", doi 10.1007/978-1-4614-1590-9_35 (abstract)
- EchoProVIP 2019, training curriculum in active echolocation, based partly on Kish and Hook 2017
