#!/bin/sh
# Makes ../pb3d.wasm from pb3d.c. Needs: pip install ziglang==0.17.1 (the same version gives the same file, byte for byte)
cd "$(dirname "$0")" && python3 -m ziglang cc -target wasm32-wasi -mexec-model=reactor -O3 -ffast-math -msimd128 -Wall -Wl,--strip-all $(for f in table pack packitd in out gout tablesize build start walls sides set_walls src_see set_room set_heading set_order set_head src_new src_free run room; do echo -Wl,--export=$f; done) pb3d.c -o ../pb3d.wasm
# ... and ../late.wasm from late.c. (The file here was made with the clang that comes with Unity 6000.0.67f1's Emscripten and the same options, so this gives the same sound but not the same bytes)
python3 -m ziglang cc -target wasm32-wasi -mexec-model=reactor -O3 -ffast-math -msimd128 -Wall -Wl,--strip-all $(for f in out in ir_in load_info tails_init room_open room_close room_bytes room_pool_used room_load_next room_load_step room_need room_run; do echo -Wl,--export=$f; done) late.c -o ../late.wasm
