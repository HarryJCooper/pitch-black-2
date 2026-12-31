#!/bin/sh
# Makes ../pb3d.wasm from pb3d.c. Needs: pip install ziglang==0.17.1 (the same version gives the same file, byte for byte)
cd "$(dirname "$0")" && python3 -m ziglang cc -target wasm32-wasi -mexec-model=reactor -O3 -ffast-math -msimd128 -Wall -Wl,--strip-all $(for f in table pack packitd in out gout tablesize build join start walls sides set_walls src_see set_room set_heading set_order set_head src_few src_new src_free run room; do echo -Wl,--export=$f; done) pb3d.c -o ../pb3d.wasm
# ... and ../late.wasm from late.c
python3 -m ziglang cc -target wasm32-wasi -mexec-model=reactor -O3 -ffast-math -msimd128 -Wall -Wl,--strip-all $(for f in out in ir_in load_info tails_init room_open room_close room_bytes room_pool_used room_load_next room_load_step room_need room_run room_drift n_in near_open near_close sound_open sound_close sound_set sound_run low_bank low_in low_out low_clear low_run; do echo -Wl,--export=$f; done) late.c -o ../late.wasm
