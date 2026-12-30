/* A room played from its very first block while it is still loading, against plain convolution in double precision.
   cc -O3 -ffast-math -o late tests/late.c pb3d/src/late.c && ./late */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
extern float in[],out[],ir_in[];extern int load_info[];
int room_open(int,int,int,int,int,int),room_load_next(int),room_load_step(int),room_run(int),room_need(int),room_pool_used(void);void room_close(int);
#ifndef PACE
#define PACE 4
#endif
static float *H[5][2];static double rnd(void){return rand()/(double)RAND_MAX*2-1;}
int main(void){int bad=0;for(int t=0;t<12;t++){int T=t%6,len[5]={19200,19200,19200,19200,T==1?0:T==2?268276:50000},D=T==4?0:T==5?77:13440;if(T==3)for(int c=0;c<4;c++)len[c]=11246;
 for(int c=0;c<5;c++)for(int e=0;e<2;e++){H[c][e]=calloc(len[c]+1,4);for(int i=0;i<len[c];i++)H[c][e][i]=rnd()*exp(-i/9000.);}
 /* dirty the memory first, so anything read before it is written shows */
 int j=room_open(19200,19200,19200,19200,268276,D);while(room_load_next(j)){for(int i=0;i<load_info[2]*2;i++)ir_in[i]=1e6*rnd();room_load_step(j);}for(int b=0;b<900;b++){for(int i=0;i<640;i++)in[i]=1e3*rnd();room_run(j);}room_close(j);
 int other[7],o=t*3%7;for(int k=0;k<o;k++)other[k]=room_open(0,0,0,0,99,0);/* each room keeps its own time, so try different ones */int id=room_open(len[0],len[1],len[2],len[3],len[4],D),first=1,NB=700,at=0;float *x[5];double *want[2];for(int c=0;c<5;c++){x[c]=calloc(NB*128,4);}
 /* sparse clicks, so plain convolution stays quick: the first on the very first sample */
 for(int c=0;c<5;c++)for(int k=0;k<60;k++)x[c][k==0?c:(rand()%(NB*128))]=rnd();
 for(int e=0;e<2;e++){want[e]=calloc(NB*128,8);for(int c=0;c<5;c++)for(int n=0;n<NB*128;n++)if(x[c][n])for(int i=0;i<len[c];i++){int m=n+i+(c==4?D:0);if(m>=NB*128)break;want[e][m]+=(double)x[c][n]*H[c][e][i];}}
 double err=0,all=0,worst=0;int steps=0,done=-1,late=0;for(int b=0;b<NB;b++){
  for(int k=0;(first||k<PACE||room_need(id))&&room_load_next(id);k++){late+=k>=PACE&&!first;int c=load_info[0],s=load_info[1],n=load_info[2];if(first&&s>=1024)break;if(n)for(int e=0;e<2;e++)for(int i=0;i<n;i++){int q=s+i;ir_in[e*n+i]=q>=0&&q<len[c]?H[c][e][q]:0;}room_load_step(id);steps++;}
  first=0;if(done<0&&!room_load_next(id))done=b;for(int c=0;c<5;c++)for(int i=0;i<128;i++)in[c*128+i]=x[c][b*128+i];room_run(id);
  double be=0;for(int e=0;e<2;e++)for(int i=0;i<128;i++){double d=out[e*128+i]-want[e][b*128+i];be+=d*d;all+=want[e][b*128+i]*want[e][b*128+i];}err+=be;if(be>worst){worst=be;at=b;}}
 double q=10*log10(err/all);printf("%s case %d: error %.1f dB, worst block %d, %d steps, %d of them at the last moment, all in by block %d\n",q<-120?"ok  ":"FAIL",t,q,at,steps,late,done);bad|=!(q<-120);room_close(id);for(int k=0;k<o;k++)room_close(other[k]);if(room_pool_used())bad=1;}
 return bad;}
