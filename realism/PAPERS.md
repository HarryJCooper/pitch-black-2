# What the research gave us

Read as long extracts from the published pages, not cover to cover, unless it says otherwise. Check the paper before relying on a detail that isn't here.

| paper | what it says | what we did with it |
|---|---|---|
| Traer and McDermott 2016, Statistics of natural reverberation (PMC5137703) | 271 real places: each pitch dies away exponentially, the middle longest, bass and treble faster. Slow treble is heard as fake | Decay per octave; treble may never outlast the middle |
| ISO 9613-1 (its formula, worked out at 15 degrees and 60% damp) | How much air takes at each pitch | Nothing above 8 kHz rings much over a second |
| Brinkmann et al. 2019, A round robin on room acoustical simulation and auralization (JASA 145) | Six simulators against measured rooms: all plausible, none identical. Tone colour and poor early reflections give them away | Score tone colour by octave, and work on the first 80 ms |
| Fichna et al. 2026, Acoustic level of detail (Acoustics 8, 9) | Few reflections with scattering and a diffuse tail matched real rooms. Fifteen orders of clean mirror reflections did worst | Two mirror orders, the rest scattered. More reflections would not help |
| Wendt et al. 2014, RAZR (JAES) | Third-order reflections in a box feeding a late field at twelve directions sound natural in real time | The same split between true early echoes and a statistical tail |
| Kirsch et al. 2021, Spatial resolution of late reverberation (abstract only) | 12 to 24 directions are enough | One two-eared tail with measured agreement between the ears |
| Kirsch et al. 2023, Coupled rooms (JAES) | Sound from the next room comes from the door, as wide as the door looks from where you stand, and shrinks to a point far away | The reverb of the next room widens with its doorway |
| Blau et al. 2021, Toward realistic binaural auralizations (Acta Acustica 5) | Leaving out which way a source points was the worst mistake. Generic ears did as well as the listener's own | Less treble sent into rooms than straight ahead |
| Leishman et al. 2021, Directivity of live speech (PMC8329840) | How much of each pitch a talker sends forwards | The numbers for the row above |
| Barron 2007 and Barron and Lee 1988 (the second through the first) | Room sound falls slowly with distance. Agreed with 17 halls to 1.1 dB | The same fall, inside every room |
| Kirsch and Ewert 2024, Filter-based diffraction (Acta Acustica) | A corner takes about 3 dB an octave. It is not a cliff | Losses kept in three bands instead of one low-pass. Since 2.6 the amount comes from Fresnel's sums, which are as exact and handle a doorway's two edges and top together |
| Neidhardt et al. 2022, Perceptual matching of room acoustics (PMC9073123) | Rooms become even after 30 to 60 ms. Low notes in small rooms stand 20 dB out | Small rooms play their own low notes one by one |
| Late reverberation while walking (Acta Acustica 2026, aacus250056) | One tail per room is enough while walking. A tail that is the same in both ears is rated poorly | One tail per room |
| Kolarik et al. 2016, Auditory distance perception (PMC4744263) | Loudness, direct against room sound, and dullness beyond 15 m tell distance | Room level and the gap before it now follow distance |
| Fagerström et al. 2024, Dark velvet noise (arXiv 2403.20090) | Tails from sparse pulses, cheap to compute | Not used: our tails are worked out once at load, so there is nothing to save |
| Abel and Huang 2006 (the measure only, from memory) | How to count echo thickness | The thickness column |
| Poerschmann, voice directivity of 13 people and a workbook of older studies, 2023 (Zenodo 7834210, CC BY 4.0) | How a sentence spreads from people, all round | `TALK`, and what a voice sends round a room |
| Speech directivity, 2026 (Acta Acustica, aacus260033, table B.3) | What men's and women's voices send to 16 directions in third octaves | The pattern behind `facing`, and what each wall gets from a turned voice |
| Kouyoumjian and Pathak 1974, wedge diffraction, and the exact series for a hard wedge and a hard post (standard results) | Exact sound behind corners and pillars | corners.py checks the engine against them |
| McKenzie, Schlecht and Pulkki 2021, Transitions between coupled rooms (recordings, doi 10.5281/zenodo.7848561, CC BY 4.0) | 101 steps through each of four real doorways, talker in sight and out of it | doors.json holds the levels only, doors.py compares |
| liveRAZR (Forum Acusticum 2025) and the documentation of RoomAcoustiC++, Steam Audio and Meta's engine | What the other real-time engines do | The comparison in STATE-OF-THE-ART.md |

## Clicks

Read by the Antigravity thread, with page numbers, in `realism/CLICKS.md` on the branch `antigravity/clicks`. What `world.click` uses of it:

- An expert's click as a sum of five fading tones, and how it is thrown forwards: Thaler and others 2017, expert 1.
- A beginner's: 9 ms, strongest near 1.8 kHz, 10 dB quieter: Thaler and Castillo-Serrano 2016.
- A gap between two slabs still answers, weaker and duller, and untrained people tell it from other walls 79 to 83 times in 100; 6 dB more on the answers and less of the click itself both helped: Kritly and others 2021.
- An answer has to be about 12 dB over the noise around 4 to 5 kHz: Castillo-Serrano and others 2021.
