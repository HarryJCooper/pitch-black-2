/* A ring kept by direction, played while it loads and while the head turns, against plain convolution, turning and ears in double precision.
   cc -O3 -ffast-math -o turn tests/turn.c pb3d/src/late.c && ./turn */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
extern float n_in[],in[],out[],ir_in[],ears_ir[],dirs[];extern int load_info[];
int dir_open(int,int,int,int,int),dir_run(int),room_load_next(int),room_load_step(int),room_need(int),room_pool_used(void),ears_run(int,float,float),ears_open(void),room_open(int,int,int,int,int,int),room_run(int);void room_close(int),ears_set(int),ears_close(int),dir_want(int,int),sound_run(int,int),sound_set(int,int,float,int),sound_close(int);int near_open(int,int),sound_open(int,int);
static double rnd(void){return rand()/(double)RAND_MAX*2-1;}
enum{NB=130,N=NB*128};
int main(void){int bad=0,was=room_pool_used();
 for(int t=0;t<8;t++){int R=t%2+1,P=t%4<2?4:3,len=t&4?7000:9600,id[2];static float h[2][8][4][9600],x[2][4][N];static double b[8][N],w[2][N],e[7][2][256];memset(b,0,sizeof b);memset(w,0,sizeof w);memset(x,0,sizeof x);
  for(int c=0;c<7;c++)for(int s=0;s<2;s++)for(int i=0;i<256;i++)ears_ir[(2*c+s)*256+i]=e[c][s][i]=c<2*P-1?rnd()*exp(-i/30.):0;ears_open();ears_set(0);
  int other[7],o=t*3%7;for(int k=0;k<o;k++)other[k]=room_open(0,0,0,0,99,0);
  for(int r=0;r<R;r++){for(int c=0;c<8;c++)for(int s=0;s<4;s++)for(int i=0;i<9600;i++)h[r][c][s][i]=i<len&&c<2*P-1?rnd()*exp(-i/2500.):0;id[r]=dir_open(len,len,len,len,P);if(id[r]<0)return puts("no room"),1;for(int s=0;s<4;s++)for(int k=0;k<25;k++)x[r][s][k?rand()%(N*2/3):s]=rnd();}
  double g[NB+1][2],a[NB+1];for(int k=0;k<=NB;k++){g[k][0]=.5+.5*sin(k*.1);g[k][1]=k<40?0:1;a[k]=k<60?k*.05:3-.09*(k-60);}
  for(int r=0;r<R;r++)for(int c=0;c<2*P-1;c++)for(int s=0;s<4;s++)for(int n=0;n<N;n++)if(x[r][s][n])for(int i=0;i<len&&n+i<N;i++){int m=n+i,k=m/128;b[c][m]+=(double)x[r][s][n]*h[r][c][s][i]*(g[k][r]+(g[k+1][r]-g[k][r])*(m%128)/128.);}
  for(int m=1;m<P;m++)for(int n=0;n<N;n++){int k=n/128;double f=(n%128)/128.,c=cos(m*a[k])*(1-f)+cos(m*a[k+1])*f,s=sin(m*a[k])*(1-f)+sin(m*a[k+1])*f,p=b[2*m-1][n],q=b[2*m][n];b[2*m-1][n]=c*p+s*q;b[2*m][n]=c*q-s*p;}
  for(int c=0;c<7;c++)for(int s=0;s<2;s++)for(int n=0;n<N;n++)for(int i=0;i<256&&n+i<N;i++)w[s][n+i]+=b[c][n]*e[c][s][i];
  double err=0,all=0,worst=0;int late=0,at=0;
  for(int k=0;k<NB;k++){static float sum[1024];memset(sum,0,sizeof sum);for(int r=0;r<R;r++){for(int j=0;(j<8||room_need(id[r]))&&room_load_next(id[r]);j++){late+=j>=8&&k;int c=load_info[0]%5,q=load_info[0]/5,s=load_info[1],n=load_info[2];if(n)for(int u=0;u<2;u++)for(int i=0;i<n;i++)ir_in[u*n+i]=s+i<len?h[r][2*q+u][c][s+i]:0;room_load_step(id[r]);}
    for(int s=0;s<4;s++)memcpy(in+s*128,x[r][s]+k*128,512);memset(in+512,0,512);dir_run(id[r]);for(int c=0;c<7;c++)for(int i=0;i<128;i++)sum[c*128+i]+=dirs[c*128+i]*(g[k][r]+(g[k+1][r]-g[k][r])*i/128);}
   memcpy(dirs,sum,sizeof sum);
   ears_run(0,a[k],a[k+1]);double be=0;for(int s=0;s<2;s++)for(int i=0;i<128;i++){double d=out[s*128+i]-w[s][k*128+i];be+=d*d;all+=w[s][k*128+i]*w[s][k*128+i];}err+=be;if(be>worst){worst=be;at=k;}}
  double q=10*log10(err/all);int mem=0;for(int k=0;k<400;k++){memset(dirs,0,4096);ears_run(0,0,0);}ears_close(0);mem=room_pool_used();for(int r=0;r<R;r++)room_close(id[r]);for(int k=0;k<o;k++)room_close(other[k]);
  printf("%s case %d: %d room%s, %d channels, error %.1f dB, worst block %d, %d pieces at the last moment, %d KB a room\n",q<-115?"ok  ":"FAIL",t,R,R>1?"s":"",2*P-1,q,at,late,(mem-was)/R/1024);bad|=!(q<-115);}
 /* pairs left out for a while and taken up again: what was played throughout is untouched, nothing jumps, and a fifth of a second later all is as if they had never gone */
 {int id[2];static float y[2][300][1024];static const int turns[6][2]={{20,1},{61,4},{97,3},{140,4},{171,1},{190,3}};srand(5);for(int q=0;q<2;q++){id[q]=dir_open(9600,9000,9600,8000,4);srand(7);while(room_load_next(id[q])){int s=load_info[1],n=load_info[2];for(int i=0;i<2*n;i++)ir_in[i]=rnd()*exp(-(s+i%n)/2500.);room_load_step(id[q]);}}
  static float x[300][512];for(int k=0;k<300;k++)for(int i=0;i<512;i++)x[k][i]=k<220?sin(.02*(k*128+i%128))+.01*rnd():0;
  for(int k=0;k<300;k++)for(int q=0;q<2;q++){if(q)for(int i=0;i<6;i++)if(turns[i][0]==k)dir_want(id[1],turns[i][1]);memcpy(in,x[k],2048);memset(in+512,0,512);dir_run(id[q]);memcpy(y[q][k],dirs,4096);}
  double e[4]={0},a[4]={0},late=0,all=0;for(int k=0;k<300;k++)for(int p=0;p<4;p++){double u=0,v=0;for(int i=0;i<256;i++){double d=y[0][k][p*256+i]-y[1][k][p*256+i];u+=d*d;v+=y[0][k][p*256+i]*y[0][k][p*256+i];}if(!p){e[0]+=u;a[0]+=v;}if(p<3&&k>=280||k>=61+76&&k<140&&p<3){late+=u;all+=v;}}
  double A=10*log10(e[0]/a[0]+1e-30),Z=10*log10(late/(all+1e-9)+1e-30);int ok=A<-115&&Z<-115;printf("%s pairs left out and taken up again: the first pair %.0f dB, the rest once settled %.0f dB\n",ok?"ok  ":"FAIL",A,Z);bad|=!ok;room_close(id[0]);room_close(id[1]);}
 /* and each sound's own answer: every pair is as a two-eared room with the same samples would be, answers and all (tests/late.c and the near tests stand behind those), while it all still loads */
 for(int t=0;t<3;t++){int len=t==1?9000:t==2?3000:9600,P=t==1?3:4;static float h[4][4][2][9600];srand(11+t);for(int k=0;k<4;k++)for(int c=0;c<4;c++)for(int e=0;e<2;e++)for(int i=0;i<9600;i++)h[k][c][e][i]=i<len?rnd()*exp(-i/2500.):0;
  int id[5],snd[5][3],pre[5];for(int k=0;k<t;k++)pre[k]=room_open(0,0,0,0,99,0);id[4]=dir_open(len,len,len,len,P);for(int k=0;k<P;k++)id[k]=room_open(len,len,len,len,0,0);double e[4]={0},a[4]={0},w=0;int late=0;
  for(int k=0;k<5;k++)if(k==4||k<P){if(!near_open(id[k],48000))return puts("no answers"),1;for(int q=0;q<3;q++){snd[k][q]=sound_open(id[k],q==1);for(int i=0;i<10;i++)sound_set(snd[k][q],i,i==0||i==2?.7:i==1||i==3?.3-.2*q:i==6||i==9?1.4:3-q*2,1);}}
  for(int b=0;b<420;b++){float x[3][128],o[4][256];int quiet=b>70&&b<200||b>300;for(int q=0;q<3;q++)for(int i=0;i<128;i++)x[q][i]=quiet?0:rnd();float y[512];for(int i=0;i<512;i++)y[i]=quiet||b%50>20?0:rnd();
   for(int k=4;k>=0;k--)if(k==4||k<P){for(int j=0;(j<(k==4?6:4)||room_need(id[k]))&&room_load_next(id[k]);j++){if(k==4&&j>=6)late++;int c=load_info[0]%5,q=k==4?load_info[0]/5:k,s=load_info[1],n=load_info[2];if(n)for(int u=0;u<2;u++)for(int i=0;i<n;i++)ir_in[u*n+i]=s+i<len?h[q][c][u][s+i]:0;room_load_step(id[k]);}
    for(int q=0;q<3;q++){if(b%7==q)for(int i=0;i<10;i++)sound_set(snd[k][q],i,(i==6||i==9?1:0)+.6*sin(b*.03+i),0);memcpy(n_in,x[q],512);sound_run(snd[k][q],quiet);}
    memcpy(in,y,2048);memset(in+512,0,512);if(k<4){room_run(id[k]);memcpy(o[k],out,1024);for(int i=0;i<256;i++){double d=o[k][i]-dirs[k*256+i];e[k]+=d*d;a[k]+=o[k][i]*(double)o[k][i];}}else dir_run(id[4]);}}
  for(int k=0;k<P;k++)w=fmax(w,e[k]/a[k]);double q=10*log10(w+1e-30);printf("%s answers, case %d: %d channels, the worst pair %.0f dB, %d pieces at the last moment\n",q<-110?"ok  ":"FAIL",t,2*P-1,q,late);bad|=!(q<-110);for(int k=0;k<5;k++)if(k==4||k<P)room_close(id[k]);for(int k=0;k<t;k++)room_close(pre[k]);}
 if(room_pool_used()!=was){printf("FAIL %d bytes left behind\n",room_pool_used()-was);bad=1;}return bad;}
