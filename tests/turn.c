/* A ring kept by direction, played while it loads and while the head turns, against plain convolution, turning and ears in double precision.
   cc -O3 -ffast-math -o turn tests/turn.c pb3d/src/late.c && ./turn */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
extern float in[],out[],ir_in[],ears_ir[];extern int load_info[];
int dir_open(int,int,int,int,int),dir_run(int,float,float),room_load_next(int),room_load_step(int),room_need(int),room_pool_used(void),ears_run(float,float),room_open(int,int,int,int,int,int),room_run(int);void room_close(int),ears_set(void);
static double rnd(void){return rand()/(double)RAND_MAX*2-1;}
enum{NB=130,N=NB*128};
int main(void){int bad=0,was=room_pool_used();
 for(int t=0;t<8;t++){int R=t%2+1,P=t%4<2?4:3,len=t&4?7000:9600,id[2];static float h[2][8][4][9600],x[2][4][N];static double b[8][N],w[2][N],e[7][2][256];memset(b,0,sizeof b);memset(w,0,sizeof w);memset(x,0,sizeof x);
  for(int c=0;c<7;c++)for(int s=0;s<2;s++)for(int i=0;i<256;i++)ears_ir[(2*c+s)*256+i]=e[c][s][i]=c<2*P-1?rnd()*exp(-i/30.):0;ears_set();
  int other[7],o=t*3%7;for(int k=0;k<o;k++)other[k]=room_open(0,0,0,0,99,0);
  for(int r=0;r<R;r++){for(int c=0;c<8;c++)for(int s=0;s<4;s++)for(int i=0;i<9600;i++)h[r][c][s][i]=i<len&&c<2*P-1?rnd()*exp(-i/2500.):0;id[r]=dir_open(len,len,len,len,P);if(id[r]<0)return puts("no room"),1;for(int s=0;s<4;s++)for(int k=0;k<25;k++)x[r][s][k?rand()%(N*2/3):s]=rnd();}
  double g[NB+1][2],a[NB+1];for(int k=0;k<=NB;k++){g[k][0]=.5+.5*sin(k*.1);g[k][1]=k<40?0:1;a[k]=k<60?k*.05:3-.09*(k-60);}
  for(int r=0;r<R;r++)for(int c=0;c<2*P-1;c++)for(int s=0;s<4;s++)for(int n=0;n<N;n++)if(x[r][s][n])for(int i=0;i<len&&n+i<N;i++){int m=n+i,k=m/128;b[c][m]+=(double)x[r][s][n]*h[r][c][s][i]*(g[k][r]+(g[k+1][r]-g[k][r])*(m%128)/128.);}
  for(int m=1;m<P;m++)for(int n=0;n<N;n++){int k=n/128;double f=(n%128)/128.,c=cos(m*a[k])*(1-f)+cos(m*a[k+1])*f,s=sin(m*a[k])*(1-f)+sin(m*a[k+1])*f,p=b[2*m-1][n],q=b[2*m][n];b[2*m-1][n]=c*p+s*q;b[2*m][n]=c*q-s*p;}
  for(int c=0;c<7;c++)for(int s=0;s<2;s++)for(int n=0;n<N;n++)for(int i=0;i<256&&n+i<N;i++)w[s][n+i]+=b[c][n]*e[c][s][i];
  double err=0,all=0,worst=0;int late=0,at=0;
  for(int k=0;k<NB;k++){for(int r=0;r<R;r++){for(int j=0;(j<8||room_need(id[r]))&&room_load_next(id[r]);j++){late+=j>=8&&k;int c=load_info[0]%5,q=load_info[0]/5,s=load_info[1],n=load_info[2];if(n)for(int u=0;u<2;u++)for(int i=0;i<n;i++)ir_in[u*n+i]=s+i<len?h[r][2*q+u][c][s+i]:0;room_load_step(id[r]);}
    for(int s=0;s<4;s++)memcpy(in+s*128,x[r][s]+k*128,512);memset(in+512,0,512);dir_run(id[r],g[k][r],g[k+1][r]);}
   ears_run(a[k],a[k+1]);double be=0;for(int s=0;s<2;s++)for(int i=0;i<128;i++){double d=out[s*128+i]-w[s][k*128+i];be+=d*d;all+=w[s][k*128+i]*w[s][k*128+i];}err+=be;if(be>worst){worst=be;at=k;}}
  double q=10*log10(err/all);int mem=0;for(int k=0;k<400;k++)ears_run(0,0);mem=room_pool_used();for(int r=0;r<R;r++)room_close(id[r]);for(int k=0;k<o;k++)room_close(other[k]);
  printf("%s case %d: %d room%s, %d channels, error %.1f dB, worst block %d, %d pieces at the last moment, %d KB a room\n",q<-115?"ok  ":"FAIL",t,R,R>1?"s":"",2*P-1,q,at,late,(mem-was)/R/1024);bad|=!(q<-115);}
 if(room_pool_used()!=was){printf("FAIL %d bytes left behind\n",room_pool_used()-was);bad=1;}return bad;}
