"""Keep one take of each line: every word right, the closest to the character's own voice, with its pauses in the right places. Trims the silence."""
import json
from pathlib import Path
import numpy as np
from scipy.io.wavfile import read,write
O=Path(__file__).resolve().parents[1]/'output/voices';T=json.loads((O/'takes.json').read_text())
PICK=dict(nr_three_doors=0,nr_three_again=0,nr_road_wait=3,nr_road_middle=4,nr_door_ease=5,nr_door_hinge=0,epc_t29=0,no_you=2,kb=2,epc_h14=4,u15=2,epc_h13=1,nu_v_recognised=5,nr_dome_finn=1,nr_ward_soft=5,nr_door_phone=4,nr_door_twice=5,nr_knock_answer=1,nr_knock_door=4,nr_knock_hand=3,nr_knock_hall=5,nr_stairs_order=4,nr_pipes_done=0,nr_watch_listen=2,nr_watch_there=3,nr_watch_reset=0,nr_watch_grab=0,nr_watch_post=1,nr_watch_turn=2,nr_yard_call=0,nr_yard_under=2,nr_yard_guard=2,nr_rail_token=0,nr_cover_pump=0,nr_cover_train=2,nr_cover_stone=5,nr_les_one=4,nr_les_two=2,nr_les_three=0,nr_les_four=2,nr_les_last=1,nr_les_school=0,nr_les_song=3,nr_les_finn=1,nr_yard_order=0,nr_lake_finn=0,nr_lake_gate=4,nr_lake_leave=1,nr_lake_bell=1,nr_lake_wind=5,nr_tank_finn=1,nr_lock_memory=2,lw_helpChoice=3,lw_courierChoice=1,lw_churchBonus=0,lw_churchEmpty=3,lw_courierOffer=2,nm_mid_seller_return=1,epd12=2,epd17=0,epd22=1,epd27=2,nc_w_alarm=0,nc_w_pump=1,nc_w_here=3,nc_w_wrong=1,epd31=3,epd40=4,op_title=0,c6=0,nm_post_tune=2,navvault=4,da_near=5,lw_nearPerson=2,lw_useClue=1,lw_churchIntro=1,lw_courierEscape=2,lw_tail=4,lw_archive=5,epd25=4,x0=5,qs=2,x1=2,x2=1,x3=5,x4=4,t1=3,t2=0,nu_v_record=1,m1=0,nb_r09=3,epc_b3=4,nr_price_stall=2,nr_price_help=4,nr_price_seller=2,nr_lamp_word=5,nr_door_private=3,nr_door_password=5,nr_owl_question=3,nr_door_knees=5)
# The controls, hints, pause page, choices and chapter names, read by Finn. Picked by the transcriber, for steady pace and likeness.
PICK|=dict(rd_again=3,rd_thirds=3,rd_go=2,rd_move=2,rd_walk=1,rd_two_pause=5,rd_quiet=3,rd_stone=3,rd_lanes=2,rd_turn_it=3,rd_press_in=4,rd_fit=1,rd_leave=0,rd_listen=5,rd_pong=3,rd_feet=2,rd_fight=3,rd_handles=4,rd_docket=4,rd_valve=3,rd_tune=3,rd_pressure=4,rd_balance=2,rd_latch=2,rd_knock=1,rd_hunt=3,rd_signal=0,rd_span=4,rd_cross=4,rd_menu=2,rd_pick=5,rd_nothing=4,rd_c_seller=4,rd_c_explore=5,rd_c_follow=4,rd_c_fountain=4,rd_c_password=1,rd_c_route=5,rd_c_talk=4,rd_c_courier=2,rd_c_ears=1,rd_c_knees=3,rd_c_lift=3,rd_c_gate=0,rd_c_unlock=0,rd_c_lock=5,rd_c_train=2,rd_c_tofight=0,rd_c_practise=5,rd_c_moveon=3,rd_c_hand=1,rd_c_tape=0,rd_c_recall_vault=3,rd_c_recall_two=4,rd_c_twice=3,rd_c_divert=2,rd_c_vent=4,rd_c_medicine=3,rd_c_leavecourier=3,rd_c_footway=1,rd_c_platform=5,rd_c_givepass=3,rd_c_keeppass=3,rd_c_retained=0,rd_c_transferred=1,rd_c_pending=3,rd_c_pattern=3,rd_c_desks=5,rd_c_mara=2,rd_c_ivo=0,rd_c_edda=0,rd_c_seal=0,rd_c_copynames=5,rd_c_keepcopy=2,rd_c_rubbing=1,rd_c_records=3,rd_c_supply=1,rd_c_below=1,rd_c_capsule=2,rd_c_inplace=2,rd_c_post=1,rd_c_plate=5,rd_c_keepnames=2,rd_c_destroy=1,rd_c_slip=4,rd_c_confront=0,rd_c_pull=12,rd_c_leavehim=3,rd_c_evidence=4,rd_c_gate_alarm=0,rd_c_alarm_gate=4,rd_c_valve_water=2,rd_c_water_valve=5,rd_c_footsteps_alarm=0,rd_c_alarm_footsteps=3,rd_c_valve_gate=2,rd_c_gate_valve=4,rd_c_signal_door=4,rd_c_door_signal=5,rd_c_hear_gate=1,rd_c_hear_alarm=0,rd_c_hear_valve=5,rd_c_hear_water=5,rd_c_hear_footsteps=5,rd_c_hear_signal=2,rd_c_hear_door=2,rd_p_paused=10,rd_p_back=13,rd_p_top=0,rd_p_set=3,rd_p_resume=3,rd_p_what=4,rd_p_restart=2,rd_p_quit=1,rd_p_cut=2,rd_p_reconnect=3,rd_p_dialogue=0,rd_p_notes=1,rd_p_nonotes=3,rd_p_streamer=2,rd_p_controls=0,rd_p_captions=1,rd_p_linger=2,rd_p_speak=5,rd_p_buttons=0,rd_p_taphold=3,rd_p_awake=2,rd_p_mix=5,rd_p_master=2,rd_p_around=1,rd_p_music=4,rd_p_steps=1,rd_p_lead=3,rd_p_clarity=1,rd_p_bearing=1,rd_p_zero=0,rd_p_on=3,rd_p_off=3,rd_p_slider=0,rd_p_stall=3,rd_p_error=0,rd_p_of0=3,rd_p_of1=2,rd_p_of2=2,rd_p_of3=5,rd_p_of4=2,rd_p_of5=5,rd_p_of6=2,rd_p_of7=5,rd_p_of8=4,rd_p_of9=2,rd_p_of10=1,rd_n00=0,rd_n01=1,rd_n02=5,rd_n03=0,rd_n04=3,rd_n05=3,rd_n06=2,rd_n07=1,rd_n08=5,rd_n09=4,rd_n10=4,rd_n11=0,rd_n12=5,rd_n13=4,rd_n14=3,rd_n15=1,rd_n16=4,rd_n17=0,rd_n18=5,rd_n19=1,rd_n20=2)
out={}
for k,n in PICK.items():
    r,a=read(O/f'{k}-{n}.wav');x=a/32768;e=np.sqrt(np.convolve(x*x,np.ones(240)/240,'same'));on=np.where(e>max(e)*.02)[0]
    i,j=max(0,on[0]-int(.035*r)),min(len(x),on[-1]+int(.12*r));y=x[i:j].copy();f=int(.006*r);y[:f]*=np.linspace(0,1,f);g=int(.05*r);y[-g:]*=np.linspace(1,0,g)
    write(O/f'{k}.wav',r,np.rint(y*32767).astype('<i2'));out[k]={**T[f'{k}-{n}'],'keep':[int(i),int(j)]};print(k,n,round(len(y)/r,2))
# Mother's own first take of the choice (v_e7), then only the last three words of the new one.
r,a=read(O/'nr_door_twice.wav');x=a/32768;e=np.sqrt(np.convolve(x*x,np.ones(480)/480,'same'));quiet=e<max(e)*.03
runs=[];i=0
while i<len(x):
    j=i
    while j<len(x) and quiet[j]:j+=1
    if j-i>.12*r and i>.5*len(x) and j<len(x)-.4*r:runs.append((i,j))
    i=max(j,i+1)
cut=runs[-1];tail=x[cut[1]-int(.03*r):];_,m=read(O/'ref-mum.wav');m=m/32768
while abs(m[-1])<.01:m=m[:-1]
loud=lambda y:np.sqrt(np.mean(y[np.abs(y)>.02]**2))
tail=tail*loud(m)/loud(tail);tail[:int(.01*r)]*=np.linspace(0,1,int(.01*r))
y=np.concatenate([m,np.zeros(int(.62*r)),tail]);y*=min(1,.95/max(abs(y)));write(O/'nr_door_twice.wav',r,np.rint(y*32767).astype('<i2'))
out['nr_door_twice']['text']=json.loads((O.parents[1]/'pass10/lines.json').read_text())['nr_door_twice'][1];out['nr_door_twice']['before']='v_e7'
print('Mother',round(len(m)/r,2),'s then',round(len(tail)/r,2),'s; pauses',[(round(a/r,2),round(b/r,2)) for a,b in runs])
(O/'chosen.json').write_text(json.dumps(out,indent=1)+'\n')
