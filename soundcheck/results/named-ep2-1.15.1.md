# Episode 2: named sounds that don't read right

Checked 29 December 2026 on 1.15.1 (cf75ed5). A sound recogniser (LAION CLAP) heard each sound and ranked 55 descriptions by how well they fit.
"Place" is where the right description came: 1 is best. Made with `python3 soundcheck/named.py REPO ep2`; what each sound is meant to be is in `named-ep2.json`.
On 114 labelled real recordings the right description is in the first three 94% of the time. It is weaker on steady water, hiss and fans, so listen before replacing those.

## Doesn't read right (29)

| Sound | Meant to be | Place | Taken for |
|---|---|---|---|
| pipe_close | a pipe close by | 36 | an explosion; a heavy door closing; heavy factory machinery |
| ns_relay_chatter | a relay chattering | 32 | a metal hatch slamming; a machine pumping; metal pipes clanging together |
| ep_alarm_distant | the alarm | 30 | breaking glass; metal pipes clanging together; coins dropping |
| safe_clock | the safe's clock | 20 | a tape recorder button being pressed; a lock or latch clicking; a metal hatch slamming |
| vault | the vault door | 19 | heavy factory machinery; a machine pumping; a train passing |
| ns_pipe_drip | a dripping pipe | 13 | metal pipes clanging together; someone tapping on a metal pipe; a finger click or tongue click |
| ns3_brass_key | a brass key | 12 | rocks and rubble falling; knocking on a wooden door; a splash of water |
| bolt_toss | throwing a bolt | 11 | a person coughing; a train passing; heavy factory machinery |
| hum_b1 | a guard humming | 10 | a person coughing; a person breathing heavily; a heartbeat |
| key_touch0 | trying a key | 8 | a person coughing; knocking on a wooden door; a dog barking |
| cart_passing | a cart going by | 7 | rocks and rubble falling; a metal hatch slamming; a winch or crank being turned |
| safe_tooth0 | a tooth of the safe | 7 | knocking on a wooden door; a tape recorder button being pressed; a dull thud |
| hum_b2 | a guard humming | 7 | a person coughing; a person breathing heavily; a heartbeat |
| bolt_strike0 | a bolt landing | 6 | an explosion; breaking glass; heavy factory machinery |
| ep_hatch | a hatch | 6 | a creaking hinge; a winch or crank being turned; metal pipes clanging together |
| key_bar0 | a key bar | 6 | a metal hatch slamming; a heavy door closing; breaking glass |
| coin_roll0 | a coin rolling | 6 | breaking glass; metal pipes clanging together; an explosion |
| worker_knock0 | a worker knocking | 5 | an explosion; rocks and rubble falling; a dull thud |
| ward_clock | the ward's clock | 5 | a dull thud; hammering; knocking on a wooden door |
| ep_water_rise | rising water | 5 | waves of the sea; an oar paddling in water; footsteps splashing through water |
| valve_turn0 | turning a valve | 5 | a metal chain rattling; coins dropping; breaking glass |
| ns3_wheel_ratchet | a ratchet wheel | 5 | a metal chain rattling; a bunch of keys jingling; coins dropping |
| courier_keys0 | the courier's keys | 4 | breaking glass; a metal chain rattling; coins dropping |
| whistle | a whistle | 4 | an alarm siren; a person humming a tune; a machine pumping |
| cab | the cab | 4 | heavy factory machinery; a machine pumping; a train passing |
| tick | the safe's dial | 4 | a tape recorder button being pressed; knocking on a wooden door; a lock or latch clicking |
| lw_drip | a drip | 4 | a tape recorder button being pressed; a finger click or tongue click; a splash of water |
| hum_b4 | a guard humming | 4 | a person coughing; a dog panting and whining; a person breathing heavily |
| hum_b5 | a guard humming | 4 | knocking on a wooden door; a dull thud; a machine pumping |

## Nearly reads right (21)

| Sound | Meant to be | Place | Taken for |
|---|---|---|---|
| tower_knock0 | knocking in the tower | 3 | a dull thud; hammering; knocking on a wooden door |
| pass_tap0 | a tap in the passage | 3 | a dull thud; a heavy door closing; knocking on a wooden door |
| pebble_pouch | picking up stones | 3 | footsteps on gravel; footsteps walking on a hard floor; rocks and rubble falling |
| quad | a patrol car | 3 | a machine pumping; heavy factory machinery; a motor vehicle driving past |
| pipe_steam | steam | 3 | heavy factory machinery; running water; steam hissing from a pipe |
| tapeon | the tape machine | 3 | a winch or crank being turned; a ratchet clicking; a lock or latch clicking |
| timber1 | timber straining | 3 | breaking glass; a small stone landing on a hard floor; rocks and rubble falling |
| tin_jostle0 | the coin in Finn's tin | 3 | a winch or crank being turned; a creaking hinge; coins dropping |
| boot0 | a warden walking | 2 | footsteps on gravel; footsteps walking on a hard floor; a person coughing |
| hatch_rap | rapping on a hatch | 2 | breaking glass; metal pipes clanging together; a metal hatch slamming |
| lw_throw | a stone landing | 2 | rocks and rubble falling; a small stone landing on a hard floor; heavy factory machinery |
| ns5_water_steady | water running | 2 | heavy factory machinery; running water; a machine pumping |
| ep_valve_clunk | a valve closing | 2 | a dull thud; a metal hatch slamming; hammering |
| ep_shutter | a shutter | 2 | a creaking hinge; a metal hatch slamming; a referee whistle |
| glass | breaking glass | 2 | metal pipes clanging together; breaking glass; a small stone landing on a hard floor |
| fire | a fire | 2 | rain falling; a crackling fire; water dripping |
| ep_wind_tower | wind in the tower | 2 | waves of the sea; wind blowing; a train passing |
| hum_a1 | a guard humming | 2 | a person coughing; a person humming a tune; a creaking hinge |
| hum_a3 | a guard humming | 2 | a person coughing; a person humming a tune; a person breathing heavily |
| hum_b3 | a guard humming | 2 | knocking on a wooden door; a person humming a tune; a winch or crank being turned |
| timber0 | timber straining | 2 | a small stone landing on a hard floor; a dull thud; rocks and rubble falling |
