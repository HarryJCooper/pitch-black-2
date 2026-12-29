# What fails the two new checks, 29 Dec 2026

Builds: Hush 2da233f and episode 2 3ae0ef8. Made by `guards.py`, `stepslike.py` and `named.py` on branch `sound-report`.

## 1. Can you tell each guard from yourself?

On stone, a guard's step and yours differ by 1.8 dB on average, less than one of your own steps differs from the next (2.6 dB). In the three things people go by (strongest pitch, hardness of the sole, gap from heel to toe) they are 1.2 apart, where 2 or more is plain. Other floors, together: grit 1.9, rags 1.9, wet 2.1, wood 2.9, metal 3.2. On grit, mud and water soles are no help to people, whatever the number says.

"Told" is how much of the time a guard is walking near you that you had a voice, whistle, hum or radio from them in the last 6 seconds. Keys don't count. FAIL: steps and keys only, or under 10% told. WEAK: under half, or a long wait.

### Hush

| | Place | Guard | Told | Longest wait |
|---|---|---|---|---|
| FAIL | Under the rubble | second | 0% | 50 s |
| FAIL | Under the rubble | warden | 0% | 35 s |
| FAIL | The overflow | keeper | 7% | 59 s |
| FAIL | The overflow | runner | 0% | 12 s |
| FAIL | The wash house | dunn | 0% | 60 s |
| FAIL | The lake | bank | 0% | 39 s |
| FAIL | The lake | boat | 0% | 38 s |
| FAIL | The Lantern House | dunn | 2% | 65 s |
| FAIL | The Lantern House | south | 0% | 93 s |
| FAIL | The whispering dome | near | 0% | 78 s |
| FAIL | Make some noise | gate3 | 0% | 18 s |
| FAIL | Quiet | charlie | 9% | 45 s |
| FAIL | Quiet | examiner | 0% | 14 s |
| WEAK | The overflow | oiler | 11% | 47 s |
| WEAK | The Lantern House | north | 11% | 42 s |
| WEAK | The whispering dome | far | 14% | 37 s |
| WEAK | The tank | one | 29% | 24 s |
| WEAK | The tank | two | 37% | 18 s |
| WEAK | Make some noise | dunn | 27% | 35 s |
| WEAK | Make some noise | gate1 | 43% | 15 s |
| WEAK | Quiet | dunn | 46% | 12 s |
| ok | The fallen hall | dunn | 67% | 17 s |
| ok | The fallen hall | night | 100% | 6 s |
| ok | The lake | boat2 | 100% | 6 s |
| ok | The lake | post | 57% | 18 s |
| ok | The whispering dome | dunn | 76% | 8 s |
| ok | Make some noise | gate2 | 99% | 7 s |

### Episode 2

| | Place | Guard | Told | Longest wait |
|---|---|---|---|---|
| FAIL | Slater's arcade | Arcade stairs | 0% | 24 s |
| FAIL | The Lantern House | Great nave | 0% | 31 s |
| FAIL | The vault | Service passage | 0% | 18 s |
| FAIL | The captain | whole chapter | 0% | 20 s |
| FAIL | The Floodline | Narrow sluice walkway | 0% | 33 s |
| FAIL | The last train | Open station island | 0% | 33 s |
| FAIL | The listening post | The pass desk | 0% | 50 s |
| FAIL | Broken Signal Tower | Top of the stairs | 0% | 33 s |
| FAIL | The Examination Ward | Padded hall | 0% | 42 s |
| FAIL | After the fall | Way out | 0% | 50 s |
| FAIL | Across the water | Causeway | 0% | 42 s |
| FAIL | The tank | whole chapter | 0% | 33 s |
| WEAK | The Lantern House | Entrance gallery | 26% | 26 s |
| WEAK | The tune lock | Tune lock | 19% | 10 s |
| WEAK | The vault | Safe chamber | 11% | 37 s |
| WEAK | Register of the Lost | The rotunda | 27% | 31 s |
| WEAK | Pressure Tunnels | whole chapter | 38% | 15 s |

Notes: Hush, 3 played-through runs; episode 2, one. In "The captain" the fight's own sounds also tell you where they are. In Hush's last place, Charlie and the Examiner are part of the story, not guards to avoid. In "The lake" the first boat has only its paddle, which is heard as someone splashing through water on foot.

## 2. Does each sound sound like what it's meant to be?

A sound recogniser picks from 55 descriptions. On 114 labelled real recordings the right one was in its first three 94% of the time, so a FAIL (not in the first three) is a good reason to listen. It is weakest on steady water, hiss and fans.

### Hush: 19 of 59 fail

| Sound | Meant as | Heard as | Place of the right answer |
|---|---|---|---|
| censer | the swinging censer | heavy factory machinery; radio static; rain falling | 41 |
| ep_alarm_distant | the alarm | breaking glass; metal pipes clanging together; coins dropping | 29 |
| cistern_run | water running | a person breathing heavily; a person coughing; steam hissing from a pipe | 20 |
| settle | rubble settling | water dripping; a crackling fire; running water | 19 |
| works_tooth0 | a gear tooth | a metal hatch slamming; breaking glass; a heavy door closing | 15 |
| bolt_strike0 | tapping on the pipes that shows the way on | an explosion; a metal chain rattling; heavy factory machinery | 11 |
| bolt_toss | throwing a stone | a person coughing; a train passing; heavy factory machinery | 11 |
| ns_pipe_drip | a dripping pipe | metal pipes clanging together; someone tapping on a metal pipe; a finger click or tongue click | 11 |
| radio_open | the earpiece | an explosion; a dull thud; heavy factory machinery | 11 |
| humtune | a warden humming | an alarm siren; a church organ playing; music playing | 9 |
| weir | the weir | heavy factory machinery; a machine pumping; an alarm siren | 9 |
| plughole | the plughole | an alarm siren; a machine pumping; water dripping | 8 |
| st_wet0 | you, in the wet | footsteps walking on a hard floor; rocks and rubble falling; a small stone landing on a hard floor | 7 |
| draft | a draught | a motor vehicle driving past; heavy factory machinery; a train passing | 7 |
| pebble_pouch | picking up stones | footsteps on gravel; footsteps walking on a hard floor; footsteps splashing through water | 5 |
| ward_clock | the clock | a dull thud; hammering; knocking on a wooden door | 5 |
| slap0 | a warden's boat being paddled | footsteps splashing through water; a dull thud; a small stone landing on a hard floor | 4 |
| warden_keys1 | keys on a warden's belt | breaking glass; metal pipes clanging together; a metal chain rattling | 4 |
| drip0 | a drip | a tape recorder button being pressed; a finger click or tongue click; a splash of water | 4 |

### Episode 2: 28 of 78 fail

| Sound | Meant as | Heard as | Place of the right answer |
|---|---|---|---|
| pipe_close | a pipe close by | an explosion; a heavy door closing; heavy factory machinery | 35 |
| ns_relay_chatter | a relay chattering | a metal hatch slamming; a machine pumping; metal pipes clanging together | 30 |
| ep_alarm_distant | the alarm | breaking glass; metal pipes clanging together; coins dropping | 29 |
| cistern_run | water running | a person breathing heavily; a person coughing; steam hissing from a pipe | 20 |
| safe_clock | the safe's clock | a tape recorder button being pressed; a lock or latch clicking; a metal hatch slamming | 19 |
| vault | the vault door | heavy factory machinery; a machine pumping; a train passing | 18 |
| clerk_bell0 | the clerk's bell | metal pipes clanging together; a metal hatch slamming; someone tapping on a metal pipe | 13 |
| bolt_toss | throwing a bolt | a person coughing; a train passing; heavy factory machinery | 11 |
| ns_pipe_drip | a dripping pipe | metal pipes clanging together; someone tapping on a metal pipe; a finger click or tongue click | 11 |
| ns3_brass_key | a brass key | rocks and rubble falling; knocking on a wooden door; a splash of water | 11 |
| radio_open | the radio opening | an explosion; a dull thud; heavy factory machinery | 11 |
| cart_passing | a cart going by | rocks and rubble falling; a metal hatch slamming; a winch or crank being turned | 7 |
| safe_tooth0 | a tooth of the safe | knocking on a wooden door; a tape recorder button being pressed; a dull thud | 7 |
| key_touch0 | trying a key | a person coughing; knocking on a wooden door; hammering | 7 |
| bolt_strike0 | a bolt landing | an explosion; breaking glass; heavy factory machinery | 6 |
| key_bar0 | a key bar | a metal hatch slamming; a heavy door closing; breaking glass | 6 |
| coin_roll0 | a coin rolling | breaking glass; metal pipes clanging together; an explosion | 6 |
| worker_knock0 | a worker knocking | an explosion; rocks and rubble falling; a dull thud | 5 |
| ward_clock | the ward's clock | a dull thud; hammering; knocking on a wooden door | 5 |
| valve_turn0 | turning a valve | a metal chain rattling; coins dropping; breaking glass | 5 |
| ns3_wheel_ratchet | a ratchet wheel | a metal chain rattling; a bunch of keys jingling; coins dropping | 5 |
| warden_keys1 | a warden's keys | breaking glass; metal pipes clanging together; a metal chain rattling | 4 |
| courier_keys0 | the courier's keys | breaking glass; a metal chain rattling; coins dropping | 4 |
| whistle | a whistle | an alarm siren; a person humming a tune; a machine pumping | 4 |
| cab | the cab | heavy factory machinery; a machine pumping; a train passing | 4 |
| tick | the safe's dial | a tape recorder button being pressed; knocking on a wooden door; a lock or latch clicking | 4 |
| ep_water_rise | rising water | an oar paddling in water; footsteps splashing through water; a splash of water | 4 |
| lw_drip | a drip | a tape recorder button being pressed; a finger click or tongue click; a splash of water | 4 |

## A pipe tap that works

Episode 2 already has one: `ns_survey_knock0`, `1`, `2` in turn, at speed 1.25, is named "someone tapping on a metal pipe" first, at both .24 s and .4 s apart. `bolt_strike0`, used now, comes 11th at best and is heard as an explosion or a chain. Slower than .24 s apart also reads better as a person tapping.
