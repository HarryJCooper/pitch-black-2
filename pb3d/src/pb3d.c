/* pb3d 2: a binaural renderer for games, in plain C. Builds for the web (WebAssembly) and natively.
   Each sound:  direct path = smooth fractional delay per ear + 128-tap measured head filter, blended between the four nearest of 2,664 directions,
                + closeness shelf (near.h), + optional travel time, which gives the pitch shift of something driving past;
                echoes = 6 first and 12 second reflections in a box room that stays put when the listener turns, each late, from its own side,
                and coloured by the walls it met, each of which has its own bass, middle and treble; a sound can be told which walls it cannot use;
                width = decorrelated copies spread round the sound, for things bigger than a point.
   Echoes and width go to 30 fixed directions shared by every sound, so they cost little each. The host plays those once per block with room().
   The late reverberation is left to the host, which can share one tail. */
#include <math.h>
#include <string.h>
#include <wasm_simd128.h>
#include "near.h"
#define API __attribute__((visibility("default")))
#define B 128            /* samples per block */
#define T 128            /* taps, direct */
#define R 64             /* taps, shared directions */
#define NS 48            /* sounds at once */
#define RING 8192        /* 170 ms: 58 m of travel */
#define AZ 72
#define EL 37
#define NV 30            /* shared directions */
#define NG 4             /* groups of sounds that need separate volume control */
#define NE 24            /* 18 echoes, 6 width copies */
#define SP 8
#define SQ 128
#define PI 3.14159265358979f
#define PI_D 3.14159265358979323846
typedef struct { float d[2]; int from, n; } Dl;
#define MV 8             /* max active shared directions per echo (dot > 0.72 on 30-pt sphere is <= 6); Echo is 64 bytes */
typedef struct { float dl, r[3], vw[MV]; unsigned int vmask; unsigned char vi[MV], nw; } Echo;
#define RPAD 16
#define RTAIL (2*B+16)
#define RSZ (RPAD+RING+RTAIL)
#define N 256
typedef float f4 __attribute__((vector_size(16)));
typedef float f4u __attribute__((vector_size(16),aligned(4)));
typedef int i4 __attribute__((vector_size(16)));
#define L4(p) (*(const f4u*)(p))
#define TURN(a,b,c,d) { f4 l=__builtin_shufflevector(a,b,0,4,1,5),m=__builtin_shufflevector(a,b,2,6,3,7),n=__builtin_shufflevector(c,d,0,4,1,5),o=__builtin_shufflevector(c,d,2,6,3,7); a=__builtin_shufflevector(l,n,0,1,4,5); b=__builtin_shufflevector(l,n,2,3,6,7); c=__builtin_shufflevector(m,o,0,1,4,5); d=__builtin_shufflevector(m,o,2,3,6,7); }
typedef struct { f4 lr,li,rr,ri; } Pz4;
typedef struct { Pz4 v[32]; float l128, r128; } Pz; /* half-spectrum two-ear filter of one sound */
typedef struct { int on, fresh, few, wr, idle, ver, fhver, erver, wvalid; unsigned int evalid_mask; float far, vel; int still, glide; int held, ci, hi; float lp1, lp2, p[5], sh[2][2], shz[2], dl[2]; float fx, fy, fz, fw, ft, fg[2][2]; float gx, gy, gz, all; float erx, ery, erz, eq[3], ewp[6], er[20], eair[20], ewfade[18]; float vis[6][3], see[6][3]; float h[2][2][B]; Pz c[2]; Echo e[NE]; } Src;
typedef struct { float itd[EL][AZ], h[EL][AZ][T]; float near[NV][B]; } Head;
typedef struct { f4 a0,a1,d0,d1; } Sinc4;
static Src S[NS]; static float rings[NS][3][RSZ]; static float sinc[SQ+1][SP]; static Sinc4 sinc4[SQ+1];
static float V[NV][3]; static f4 Vx[8],Vy[8],Vz[8]; static float vf[2][NV][B]; static float bus[2][NG][NV][B], rtail[NG][2*B]; static unsigned int used_mask[2][NG];
static int deep=24; static float upto[B]; /* 1 to 128 */ static float fs=48000, wall[6]={3,3,3,3,1.8f,1.6f}, goal[6]={3,3,3,3,1.8f,1.6f}, way[6]={3,3,3,3,1.8f,1.6f}, back[6][3], keepA=.09f, keepB=.3f, cA=.91f, cB=.7f, cA2=.8281f, cB2=.49f, sh_b, sh_l, sh_lb, sh_b2, cy=1, sy=0, M[9]={1,0,0,0,1,0,0,0,1}, MR[9]={1,0,0,0,1,0,0,0,1}, headsize=1; static f4 pA, pB, pS; static int ver=1, head_ver=1, geom_ver=1, order=18;
API Head table[1]; API short pack[EL*AZ*T]; API float packitd[EL*AZ], in[B], out[2*B], gout[NG][2*B];
API int tablesize(void){ return sizeof(Head)/4; }

/* off the audio thread: turn the 48 kHz pack into a table for this sample rate and ear size. ear 1.1 = ears 10% larger, so every notch sits 10% lower */
API void build(float rate, float ear, float scale){
  double q=48000./rate/ear, bw=q>1?1/q:1; static float win[33]; for(int i=0;i<33;i++) win[i]=.5+.5*cos(PI*i/32);
  int near1=fabs(q-1)<1e-6; static float K[T][T]; if(!near1) for(int n=0;n<T;n++) for(int k=0;k<T;k++){ double t=n*q-k,u=PI*bw*t; K[n][k]=fabs(t)<16?(fabs(t)<1e-9?bw:bw*sin(u)/u)*(.5+.5*cos(PI*t/16))*q:0; }
  for(int e=0;e<EL;e++) for(int a=0;a<AZ;a++){ table->itd[e][a]=packitd[e*AZ+a]*rate/48000; const short*h=pack+(e*AZ+a)*T; float x[T],*o=table->h[e][a]; for(int k=0;k<T;k++)x[k]=h[k]*scale;
    if(near1){ memcpy(o,x,sizeof x); continue; } for(int n=0;n<T;n++){ float s=0; for(int k=0;k<T;k++) s+=K[n][k]*x[k]; o[n]=s; } }
}
/* blend the four nearest measured directions (x right, y up, z behind); returns left-minus-right delay in samples */
static float aim(float x,float y,float z,int taps,float*L,float*Rr){
  float az=atan2f(-x,-z)*(180/PI), el=atan2f(y,sqrtf(x*x+z*z))*(180/PI); if(az<0)az+=360;
  float fa=az/5, fe=(el+90)/5; int a0=(int)fa, e0=(int)fe; if(e0>EL-2)e0=EL-2; fa-=a0; fe-=e0; a0%=AZ; int a1=(a0+1)%AZ;
  float w[4]={(1-fa)*(1-fe),fa*(1-fe),(1-fa)*fe,fa*fe}; int A[4]={a0,a1,a0,a1}, E[4]={e0,e0,e0+1,e0+1}; float d=0; const float*l[4],*r[4];
  for(int j=0;j<4;j++){ d+=w[j]*table->itd[E[j]][A[j]]; l[j]=table->h[E[j]][A[j]]; r[j]=table->h[E[j]][(AZ-A[j])%AZ]; }
  if(taps>0){
    const float w0=w[0],w1=w[1],w2=w[2],w3=w[3];
    const float*l0=l[0],*l1=l[1],*l2=l[2],*l3=l[3],*r0=r[0],*r1=r[1],*r2=r[2],*r3=r[3];
    for(int n=0;n<taps;n+=4){
      *(f4u*)(L+n)=L4(l0+n)*w0+L4(l1+n)*w1+L4(l2+n)*w2+L4(l3+n)*w3;
      *(f4u*)(Rr+n)=L4(r0+n)*w0+L4(r1+n)*w1+L4(r2+n)*w2+L4(r3+n)*w3;
    }
  }
  return d*headsize;
}
/* The 30 shared directions go through their 60 filters all at once, as pitches: a Fourier transform of 256 points over the last two blocks, four at a time.
   Two directions travel in one, as its real and imaginary part, and so do the two ears on the way back. The same sums as doing them one by one, to within rounding, for a fraction of the work.
   Good for filters of up to 129 samples, which is 64 and up to 64 of lateness */
/* Fz: one 256-pt complex FFT packed into 64 f4 vectors (4 sub-FFTs in the 4 SIMD lanes) */
typedef struct { f4 re[N/4], im[N/4]; } Fz;
typedef struct { f4 pr, pi, qr, qi; } Hpair4;
typedef struct { f4 u0, u1, v0, v1, w0, w1; } Tw1;
static float tw[3][N][2]; static float tw64[16][6]; static unsigned char mirror[N], mp_a[N/2], mp_b[N/2];
static Tw1 t1p[16]; static unsigned char low[N/4], h_idx[32], h_low[32], h_rev[32];
static const unsigned char pair_dir[15][2]={{1,11},{2,10},{3,9},{4,8},{5,7},{12,19},{13,18},{14,17},{15,16},{20,27},{21,26},{22,25},{23,24},{0,6},{28,29}};
static Hpair4 Hpair[15][32]; static float H128[15][2]; static int room_sym=0;
/* Fallback tables for asymmetric custom head tables */
#define NP ((NV+7)/8)
typedef struct { f4 re[N], im[N]; } Fq;
typedef struct { f4 pr, pi, qr, qi; } Pq;
typedef struct { f4 pr0, pi0, qr0, qi0, pr1, pi1, qr1, qi1; } Pq2;
static Pq PQ0[NP][2]; static Pq2 PQP[NP][N/2-1];
static void plan(void){ int slot[N],pitch[N]; for(int j=1;j<4;j++) for(int k=0;k<N;k++){ double a=-2*PI_D*j*k/N; tw[j-1][k][0]=cos(a); tw[j-1][k][1]=sin(a); }
  for(int j=0;j<16;j++){ tw64[j][0]=tw[0][j*4][0]; tw64[j][1]=tw[0][j*4][1]; tw64[j][2]=tw[1][j*4][0]; tw64[j][3]=tw[1][j*4][1]; tw64[j][4]=tw[2][j*4][0]; tw64[j][5]=tw[2][j*4][1]; }
  for(int i=0;i<N;i++){ int k=0; for(int b=0,m=i;b<4;b++,m>>=2) k=k<<2|(m&3); pitch[i]=k; slot[k]=i; }
  int np=0; for(int i=0;i<N;i++){ int m=slot[(N-pitch[i])&(N-1)]; mirror[i]=m; if(i<m){ mp_a[np]=i; mp_b[np]=m; np++; } }
  for(int q=0;q<16;q++){ int j=q*4; for(int k=0;k<4;k++){ t1p[q].u0[k]=tw[0][j+k][0]; t1p[q].u1[k]=tw[0][j+k][1]; t1p[q].v0[k]=tw[1][j+k][0]; t1p[q].v1[k]=tw[1][j+k][1]; t1p[q].w0[k]=tw[2][j+k][0]; t1p[q].w1[k]=tw[2][j+k][1]; } }
  int s64[64],p64[64]; for(int i=0;i<64;i++){ int k=0; for(int b=0,m=i;b<3;b++,m>>=2) k=k<<2|(m&3); p64[i]=k; s64[k]=i; }
  for(int i=0;i<64;i++) low[i]=s64[(64-p64[i])&63];
  for(int j=0;j<32;j++){ int idx=(j&~1)*2+(j&1); h_idx[j]=idx; h_low[j]=low[idx]; h_rev[j]=63-idx; } }
/* there leaves the pitches in a shuffled order, and back takes them so */
static void there64(f4*a,f4*b){
  const float C45=0.7071067811865475f;
  /* len = 64, q = 16, st = 4 */
  { f4 p=a[0]+a[32],P1=b[0]+b[32],m=a[0]-a[32],M1=b[0]-b[32],r=a[16]+a[48],R1=b[16]+b[48],d=a[16]-a[48],D1=b[16]-b[48];
    a[0]=p+r; b[0]=P1+R1; a[16]=m+D1; b[16]=M1-d; a[32]=p-r; b[32]=P1-R1; a[48]=m-D1; b[48]=M1+d; }
  for(int j=1;j<16;j++){ const float*t=tw64[j]; int i1=j+16,i2=j+32,i3=j+48;
    f4 p=a[j]+a[i2],P1=b[j]+b[i2],m=a[j]-a[i2],M1=b[j]-b[i2],r=a[i1]+a[i3],R1=b[i1]+b[i3],d=a[i1]-a[i3],D1=b[i1]-b[i3];
    a[j]=p+r; b[j]=P1+R1; f4 x=m+D1,y=M1-d; a[i1]=x*t[0]-y*t[1]; b[i1]=x*t[1]+y*t[0]; x=p-r; y=P1-R1; a[i2]=x*t[2]-y*t[3]; b[i2]=x*t[3]+y*t[2]; x=m-D1; y=M1+d; a[i3]=x*t[4]-y*t[5]; b[i3]=x*t[5]+y*t[4]; }
  /* Fused len = 16 + len = 4 per 16-element chunk */
  const float*t1_=tw64[4], *t3_=tw64[12];
  for(int base=0;base<64;base+=16){
    { int i=base,i1=i+4,i2=i+8,i3=i+12; f4 p=a[i]+a[i2],P1=b[i]+b[i2],m=a[i]-a[i2],M1=b[i]-b[i2],r=a[i1]+a[i3],R1=b[i1]+b[i3],d=a[i1]-a[i3],D1=b[i1]-b[i3];
      a[i]=p+r; b[i]=P1+R1; a[i1]=m+D1; b[i1]=M1-d; a[i2]=p-r; b[i2]=P1-R1; a[i3]=m-D1; b[i3]=M1+d; }
    { int i=base+1,i1=i+4,i2=i+8,i3=i+12; f4 p=a[i]+a[i2],P1=b[i]+b[i2],m=a[i]-a[i2],M1=b[i]-b[i2],r=a[i1]+a[i3],R1=b[i1]+b[i3],d=a[i1]-a[i3],D1=b[i1]-b[i3];
      a[i]=p+r; b[i]=P1+R1; f4 x=m+D1,y=M1-d; a[i1]=x*t1_[0]-y*t1_[1]; b[i1]=x*t1_[1]+y*t1_[0]; x=p-r; y=P1-R1; a[i2]=x*t1_[2]-y*t1_[3]; b[i2]=x*t1_[3]+y*t1_[2]; x=m-D1; y=M1+d; a[i3]=x*t1_[4]-y*t1_[5]; b[i3]=x*t1_[5]+y*t1_[4]; }
    { int i=base+2,i1=i+4,i2=i+8,i3=i+12; f4 p=a[i]+a[i2],P1=b[i]+b[i2],m=a[i]-a[i2],M1=b[i]-b[i2],r=a[i1]+a[i3],R1=b[i1]+b[i3],d=a[i1]-a[i3],D1=b[i1]-b[i3];
      a[i]=p+r; b[i]=P1+R1; f4 x=m+D1,y=M1-d; a[i1]=(x+y)*C45; b[i1]=(y-x)*C45; a[i2]=P1-R1; b[i2]=r-p; x=m-D1; y=M1+d; a[i3]=(y-x)*C45; b[i3]=-(x+y)*C45; }
    { int i=base+3,i1=i+4,i2=i+8,i3=i+12; f4 p=a[i]+a[i2],P1=b[i]+b[i2],m=a[i]-a[i2],M1=b[i]-b[i2],r=a[i1]+a[i3],R1=b[i1]+b[i3],d=a[i1]-a[i3],D1=b[i1]-b[i3];
      a[i]=p+r; b[i]=P1+R1; f4 x=m+D1,y=M1-d; a[i1]=x*t3_[0]-y*t3_[1]; b[i1]=x*t3_[1]+y*t3_[0]; x=p-r; y=P1-R1; a[i2]=x*t3_[2]-y*t3_[3]; b[i2]=x*t3_[3]+y*t3_[2]; x=m-D1; y=M1+d; a[i3]=x*t3_[4]-y*t3_[5]; b[i3]=x*t3_[5]+y*t3_[4]; }
    for(int i=base;i<base+16;i+=4){ int i1=i+1,i2=i+2,i3=i+3;
      f4 p=a[i]+a[i2],P1=b[i]+b[i2],m=a[i]-a[i2],M1=b[i]-b[i2],r=a[i1]+a[i3],R1=b[i1]+b[i3],d=a[i1]-a[i3],D1=b[i1]-b[i3];
      a[i]=p+r; b[i]=P1+R1; a[i1]=m+D1; b[i1]=M1-d; a[i2]=p-r; b[i2]=P1-R1; a[i3]=m-D1; b[i3]=M1+d; }
  }
}
static void there(Fq*z){ f4*a=z->re,*b=z->im;
  { f4 p=a[0]+a[128],P1=b[0]+b[128],m=a[0]-a[128],M1=b[0]-b[128],r=a[64]+a[192],R1=b[64]+b[192],d=a[64]-a[192],D1=b[64]-b[192];
    a[0]=p+r; b[0]=P1+R1; a[64]=m+D1; b[64]=M1-d; a[128]=p-r; b[128]=P1-R1; a[192]=m-D1; b[192]=M1+d; }
  for(int j=1;j<64;j++){ const float*u=tw[0][j],*v=tw[1][j],*w=tw[2][j]; int i1=j+64,i2=j+128,i3=j+192;
    f4 p=a[j]+a[i2],P1=b[j]+b[i2],m=a[j]-a[i2],M1=b[j]-b[i2],r=a[i1]+a[i3],R1=b[i1]+b[i3],d=a[i1]-a[i3],D1=b[i1]-b[i3];
    a[j]=p+r; b[j]=P1+R1; f4 x=m+D1,y=M1-d; a[i1]=x*u[0]-y*u[1]; b[i1]=x*u[1]+y*u[0]; x=p-r; y=P1-R1; a[i2]=x*v[0]-y*v[1]; b[i2]=x*v[1]+y*v[0]; x=m-D1; y=M1+d; a[i3]=x*w[0]-y*w[1]; b[i3]=x*w[1]+y*w[0]; }
  for(int off=0;off<N;off+=64) there64(a+off,b+off);
}
static void again64(f4*a,f4*b){
  const float C45=0.7071067811865475f;
  const float*t1_=tw64[4], *t3_=tw64[12];
  /* Fused len = 4 + unrolled len = 16 per 16-element chunk */
  for(int base=0;base<64;base+=16){
    for(int i=base;i<base+16;i+=4){ int i1=i+1,i2=i+2,i3=i+3;
      f4 p=a[i]+a[i2],P1=b[i]+b[i2],m=a[i]-a[i2],M1=b[i]-b[i2],r=a[i1]+a[i3],R1=b[i1]+b[i3],d=a[i1]-a[i3],D1=b[i1]-b[i3];
      a[i]=p+r; b[i]=P1+R1; a[i2]=p-r; b[i2]=P1-R1; a[i1]=m-D1; b[i1]=M1+d; a[i3]=m+D1; b[i3]=M1-d; }
    { int i=base,i1=i+4,i2=i+8,i3=i+12; f4 p=a[i]+a[i2],P1=b[i]+b[i2],m=a[i]-a[i2],M1=b[i]-b[i2],r=a[i1]+a[i3],R1=b[i1]+b[i3],d=a[i1]-a[i3],D1=b[i1]-b[i3];
      a[i]=p+r; b[i]=P1+R1; a[i2]=p-r; b[i2]=P1-R1; a[i1]=m-D1; b[i1]=M1+d; a[i3]=m+D1; b[i3]=M1-d; }
    { int i=base+1,i1=i+4,i2=i+8,i3=i+12;
      f4 x1=a[i1]*t1_[0]+b[i1]*t1_[1],y1=b[i1]*t1_[0]-a[i1]*t1_[1],x2=a[i2]*t1_[2]+b[i2]*t1_[3],y2=b[i2]*t1_[2]-a[i2]*t1_[3],x3=a[i3]*t1_[4]+b[i3]*t1_[5],y3=b[i3]*t1_[4]-a[i3]*t1_[5];
      f4 p=a[i]+x2,P1=b[i]+y2,m=a[i]-x2,M1=b[i]-y2,r=x1+x3,R1=y1+y3,d=x1-x3,D1=y1-y3; a[i]=p+r; b[i]=P1+R1; a[i2]=p-r; b[i2]=P1-R1; a[i1]=m-D1; b[i1]=M1+d; a[i3]=m+D1; b[i3]=M1-d; }
    { int i=base+2,i1=i+4,i2=i+8,i3=i+12;
      f4 x1=(a[i1]-b[i1])*C45,y1=(b[i1]+a[i1])*C45,x2=-b[i2],y2=a[i2],x3=-(a[i3]+b[i3])*C45,y3=(a[i3]-b[i3])*C45;
      f4 p=a[i]+x2,P1=b[i]+y2,m=a[i]-x2,M1=b[i]-y2,r=x1+x3,R1=y1+y3,d=x1-x3,D1=y1-y3; a[i]=p+r; b[i]=P1+R1; a[i2]=p-r; b[i2]=P1-R1; a[i1]=m-D1; b[i1]=M1+d; a[i3]=m+D1; b[i3]=M1-d; }
    { int i=base+3,i1=i+4,i2=i+8,i3=i+12;
      f4 x1=a[i1]*t3_[0]+b[i1]*t3_[1],y1=b[i1]*t3_[0]-a[i1]*t3_[1],x2=a[i2]*t3_[2]+b[i2]*t3_[3],y2=b[i2]*t3_[2]-a[i2]*t3_[3],x3=a[i3]*t3_[4]+b[i3]*t3_[5],y3=b[i3]*t3_[4]-a[i3]*t3_[5];
      f4 p=a[i]+x2,P1=b[i]+y2,m=a[i]-x2,M1=b[i]-y2,r=x1+x3,R1=y1+y3,d=x1-x3,D1=y1-y3; a[i]=p+r; b[i]=P1+R1; a[i2]=p-r; b[i2]=P1-R1; a[i1]=m-D1; b[i1]=M1+d; a[i3]=m+D1; b[i3]=M1-d; }
  }
  /* len = 64, q = 16, st = 4 */
  { f4 p=a[0]+a[32],P1=b[0]+b[32],m=a[0]-a[32],M1=b[0]-b[32],r=a[16]+a[48],R1=b[16]+b[48],d=a[16]-a[48],D1=b[16]-b[48];
    a[0]=p+r; b[0]=P1+R1; a[32]=p-r; b[32]=P1-R1; a[16]=m-D1; b[16]=M1+d; a[48]=m+D1; b[48]=M1-d; }
  for(int j=1;j<16;j++){ const float*t=tw64[j]; int i1=j+16,i2=j+32,i3=j+48;
    f4 x1=a[i1]*t[0]+b[i1]*t[1],y1=b[i1]*t[0]-a[i1]*t[1],x2=a[i2]*t[2]+b[i2]*t[3],y2=b[i2]*t[2]-a[i2]*t[3],x3=a[i3]*t[4]+b[i3]*t[5],y3=b[i3]*t[4]-a[i3]*t[5];
    f4 p=a[j]+x2,P1=b[j]+y2,m=a[j]-x2,M1=b[j]-y2,r=x1+x3,R1=y1+y3,d=x1-x3,D1=y1-y3; a[j]=p+r; b[j]=P1+R1; a[i2]=p-r; b[i2]=P1-R1; a[i1]=m-D1; b[i1]=M1+d; a[i3]=m+D1; b[i3]=M1-d; }
}
#define FLIP(v,i) __builtin_shufflevector(v[low[i]],v[63-(i)],0,7,6,5)  /* the same pitch below nothing */
#define FLIP_H(v,j) __builtin_shufflevector(v[h_low[j]],v[h_rev[j]],0,7,6,5)
static void whole2(const float*x0,const float*x1,const float*y0,const float*y1,Fz*z){ for(int q=0;q<16;q++){ int j=q*4; const Tw1*t=t1p+q; f4 a0=L4(x0+j),a1=L4(x0+64+j),a2=L4(x1+j),a3=L4(x1+64+j),b0=L4(y0+j),b1=L4(y0+64+j),b2=L4(y1+j),b3=L4(y1+64+j);
    f4 p=a0+a2,P1=b0+b2,m=a0-a2,M1=b0-b2,r=a1+a3,R1=b1+b3,d=a1-a3,D1=b1-b3, X=m+D1,Y=M1-d; a0=p+r; b0=P1+R1; a1=X*t->u0-Y*t->u1; b1=X*t->u1+Y*t->u0;
    X=p-r; Y=P1-R1; a2=X*t->v0-Y*t->v1; b2=X*t->v1+Y*t->v0; X=m-D1; Y=M1+d; a3=X*t->w0-Y*t->w1; b3=X*t->w1+Y*t->w0;
    TURN(a0,a1,a2,a3) TURN(b0,b1,b2,b3) z->re[j]=a0; z->re[j+1]=a1; z->re[j+2]=a2; z->re[j+3]=a3; z->im[j]=b0; z->im[j+1]=b1; z->im[j+2]=b2; z->im[j+3]=b3; } there64(z->re,z->im); }
/* half-zero forward transform: x[128..255] = y[128..255] = 0 (for 128-tap head filters) */
static void whole_half(const float*x,const float*y,Fz*z){ for(int q=0;q<16;q++){ int j=q*4; const Tw1*t=t1p+q; f4 a0=L4(x+j),a1=L4(x+64+j),b0=L4(y+j),b1=L4(y+64+j);
    f4 r0=a0+a1, i0=b0+b1;
    f4 X=a0+b1, Y=b0-a1; f4 r1=X*t->u0-Y*t->u1, i1=X*t->u1+Y*t->u0;
    X=a0-a1; Y=b0-b1;    f4 r2=X*t->v0-Y*t->v1, i2=X*t->v1+Y*t->v0;
    X=a0-b1; Y=b0+a1;    f4 r3=X*t->w0-Y*t->w1, i3=X*t->w1+Y*t->w0;
    TURN(r0,r1,r2,r3) TURN(i0,i1,i2,i3) z->re[j]=r0; z->re[j+1]=r1; z->re[j+2]=r2; z->re[j+3]=r3; z->im[j]=i0; z->im[j+1]=i1; z->im[j+2]=i2; z->im[j+3]=i3; } there64(z->re,z->im); }
/* only the second half is wanted, the newest 128 samples */
static void half2(Fz*z,float*x,float*y){ again64(z->re,z->im); for(int q=0;q<16;q++){ int j=q*4; const Tw1*t=t1p+q; f4 a0=z->re[j],a1=z->re[j+1],a2=z->re[j+2],a3=z->re[j+3],b0=z->im[j],b1=z->im[j+1],b2=z->im[j+2],b3=z->im[j+3]; TURN(a0,a1,a2,a3) TURN(b0,b1,b2,b3)
    f4 x1=a1*t->u0+b1*t->u1,y1=b1*t->u0-a1*t->u1, x2=a2*t->v0+b2*t->v1,y2=b2*t->v0-a2*t->v1, x3=a3*t->w0+b3*t->w1,y3=b3*t->w0-a3*t->w1;
    *(f4u*)(x+j)=a0+x2-x1-x3; *(f4u*)(y+j)=b0+y2-y1-y3; *(f4u*)(x+64+j)=a0-x2+y1-y3; *(f4u*)(y+64+j)=b0-y2-x1+x3; } }
static void half2_fade(Fz*z,const float*x0,const float*y0,float*o){
  again64(z->re,z->im);
  const f4 invB={1.f/B,1.f/B,1.f/B,1.f/B};
  for(int q=0;q<16;q++){ int j=q*4; const Tw1*t=t1p+q; f4 a0=z->re[j],a1=z->re[j+1],a2=z->re[j+2],a3=z->re[j+3],b0=z->im[j],b1=z->im[j+1],b2=z->im[j+2],b3=z->im[j+3]; TURN(a0,a1,a2,a3) TURN(b0,b1,b2,b3)
    f4 x1=a1*t->u0+b1*t->u1,y1=b1*t->u0-a1*t->u1, x2=a2*t->v0+b2*t->v1,y2=b2*t->v0-a2*t->v1, x3=a3*t->w0+b3*t->w1,y3=b3*t->w0-a3*t->w1;
    f4 u0=L4(upto+j)*invB, u1=L4(upto+64+j)*invB;
    f4 lx0=L4(x0+j), ly0=L4(y0+j), lx1=L4(x0+64+j), ly1=L4(y0+64+j);
    *(f4u*)(o+j)=lx0+((a0+x2-x1-x3)-lx0)*u0;
    *(f4u*)(o+B+j)=ly0+((b0+y2-y1-y3)-ly0)*u0;
    *(f4u*)(o+64+j)=lx1+((a0-x2+y1-y3)-lx1)*u1;
    *(f4u*)(o+B+64+j)=ly1+((b0-y2-x1+x3)-ly1)*u1;
  }
}
/* off the audio thread, after build: the left ear's filter for each shared direction, the right ear's being the mirror's.
   An echo between shared directions is played from the few round it. With each one's own measured filter, their treble arrives out of step and cancels: 6 dB too little at 4 kHz, up to 9 for echoes off a floor.
   Above 1.5 kHz the ear goes by how strong a sound is, not by the timing of its waves, so there the filters are chosen for the right strength in every direction, and their timing is left to fall where they add up
   (least squares on magnitude: Schoerkhuber, Zaunschirm and Hoeldrich, 2018). size: as in start */
#define NP2 150
static void directions(void){ int k=0; for(int i=0;i<12;i++,k++){ float a=i*PI/6; V[k][0]=sinf(a);V[k][1]=0;V[k][2]=-cosf(a); } for(int s=-1;s<2;s+=2) for(int i=0;i<8;i++,k++){ float a=(i+.5f)*PI/4,c=.70710678f; V[k][0]=sinf(a)*c;V[k][1]=s*c;V[k][2]=-cosf(a)*c; } V[28][1]=1;V[29][1]=-1; }
static int depth(float size){ float far=0; for(int e=0;e<EL;e++) for(int a=0;a<AZ;a++){ float d=fabsf(table->itd[e][a])*size*.5f; if(d>far) far=d; } return far>23?(int)far+2:24; }
API void join(float rate,float size){
  static float w[2*NP2][NV], a[NV][2*NP2], hr[2*NP2][B+1], hi[2*NP2][B+1], qr[NV][B+1], qi[NV][B+1]; static double g[NV][2*NV]; float co[N], si[N];
  directions(); headsize=size; const int dp=depth(size); for(int n=0;n<N;n++){ co[n]=cosf(2*PI*n/N); si[n]=sinf(2*PI*n/N); }
  for(int i=0;i<NP2;i++){ float y=1-(2*i+1.f)/NP2, r=sqrtf(1-y*y), t=2.3999632f*(i+.5f), x=r*cosf(t), z=r*sinf(t), l[2][T], d=aim(x,y,z,T,l[0],l[1]);
    for(int e=0;e<2;e++){ int p=2*i+e; float sum=0; for(int v=0;v<NV;v++){ float c=(e?-x:x)*V[v][0]+y*V[v][1]+z*V[v][2]-.72f; w[p][v]=c>0?c*c:0; sum+=w[p][v]; } for(int v=0;v<NV;v++) w[p][v]/=sum;
      for(int f=0;f<=B;f++){ float re=0,im=0; for(int n=0;n<T;n++){ int m=f*n&(N-1); re+=l[e][n]*co[m]; im-=l[e][n]*si[m]; } float o=-2*PI*f/N*(e?-d:d)*.5f, c=cosf(o), s=sinf(o); hr[p][f]=re*c-im*s; hi[p][f]=re*s+im*c; } } }
  double tr=0; for(int u=0;u<NV;u++) for(int v=0;v<NV;v++){ double s=0; for(int p=0;p<2*NP2;p++) s+=(double)w[p][u]*w[p][v]; g[u][v]=s; g[u][NV+v]=u==v; if(u==v) tr+=s; } for(int u=0;u<NV;u++) g[u][u]+=.01*tr/NV;
  for(int u=0;u<NV;u++){ double k=1/g[u][u]; for(int v=0;v<2*NV;v++) g[u][v]*=k; for(int o=0;o<NV;o++) if(o!=u){ double m=g[o][u]; for(int v=0;v<2*NV;v++) g[o][v]-=m*g[u][v]; } }
  for(int u=0;u<NV;u++) for(int p=0;p<2*NP2;p++){ double s=0; for(int v=0;v<NV;v++) s+=g[u][NV+v]*w[p][v]; a[u][p]=s; }
  for(int f=0;f<=B;f++){ int bass=f*rate/N<=1500; if(!bass) for(int v=0;v<NV;v++){ qr[v][f]=qr[v][f-1]; qi[v][f]=qi[v][f-1]; }
    for(int it=0;it<(bass?1:5);it++){ static float tx[2*NP2], ty[2*NP2]; for(int p=0;p<2*NP2;p++){ float x=hr[p][f], y=hi[p][f]; if(!bass){ float m=sqrtf(x*x+y*y); x=y=0; for(int v=0;v<NV;v++){ x+=w[p][v]*qr[v][f]; y+=w[p][v]*qi[v][f]; } m/=sqrtf(x*x+y*y)+1e-12f; x*=m; y*=m; } tx[p]=x; ty[p]=y; }
      for(int v=0;v<NV;v++){ float x=0,y=0; for(int p=0;p<2*NP2;p++){ x+=a[v][p]*tx[p]; y+=a[v][p]*ty[p]; } qr[v][f]=x; qi[v][f]=y; } } }
  for(int v=0;v<NV;v++) for(int n=0;n<B;n++){ float s=qr[v][0]+((n-dp)&1?-qr[v][B]:qr[v][B]); for(int f=1;f<B;f++){ int m=f*(n-dp)&(N-1); s+=2*(qr[v][f]*co[m]-qi[v][f]*si[m]); } table->near[v][n]=s/N*(n<B-12?1:.5f+.5f*cosf(PI*(n-(B-12))/12)); }
}
static void shared(void){  /* filters for the 30 shared directions */
  directions();
  memset(Vx,0,sizeof Vx); memset(Vy,0,sizeof Vy); memset(Vz,0,sizeof Vz);
  for(int v=0;v<NV;v++){ Vx[v>>2][v&3]=V[v][0]; Vy[v>>2][v&3]=V[v][1]; Vz[v>>2][v&3]=V[v][2]; }
  for(int v=0;v<NV;v++){ int m=v; for(int u=0;u<NV;u++) if(V[u][0]*-V[v][0]+V[u][1]*V[v][1]+V[u][2]*V[v][2]>.999f) m=u; memcpy(vf[0][v],table->near[v],sizeof vf[0][v]); memcpy(vf[1][v],table->near[m],sizeof vf[1][v]); }
  plan();
  /* Check exact left-right symmetry of the 13 mirror pairs and 4 median directions */
  room_sym=1;
  for(int d=0;d<13&&room_sym;d++){
    int u=pair_dir[d][0], v=pair_dir[d][1];
    for(int n=0;n<B;n++) if(fabsf(vf[0][u][n]-vf[1][v][n])>1e-6f||fabsf(vf[1][u][n]-vf[0][v][n])>1e-6f){ room_sym=0; break; }
  }
  for(int d=13;d<15&&room_sym;d++){
    for(int s=0;s<2;s++){
      int v=pair_dir[d][s];
      for(int n=0;n<B;n++) if(fabsf(vf[0][v][n]-vf[1][v][n])>1e-6f){ room_sym=0; break; }
    }
  }
  if(room_sym){
    const float k_ms=.125f/N, k_md=.25f/N;
    for(int d=0;d<13;d++){
      int u=pair_dir[d][0];
      float hl[N]={0}, hr[N]={0};
      for(int n=0;n<B;n++){ int a=n, b=n; hl[a]+=vf[0][u][n]; hr[b]+=vf[1][u][n]; }
      Fz hf; whole2(hl,hl+B,hr,hr+B,&hf);
      for(int j=0;j<32;j++){
        int idx=(j&~1)*2+(j&1);
        f4 a=hf.re[idx], b=hf.im[idx], A=FLIP(hf.re,idx), D=FLIP(hf.im,idx);
        Hpair[d][j].pr=(a+A+b+D)*k_ms; Hpair[d][j].pi=(b-D+A-a)*k_ms;
        Hpair[d][j].qr=(a+A-b-D)*k_ms; Hpair[d][j].qi=(b-D-A+a)*k_ms;
      }
      H128[d][0]=(hf.re[2][0]+hf.im[2][0])*(.5f/N);
      H128[d][1]=(hf.re[2][0]-hf.im[2][0])*(.5f/N);
    }
    for(int d=13;d<15;d++){
      int u=pair_dir[d][0], v=pair_dir[d][1];
      float hu[N]={0}, hv[N]={0};
      for(int n=0;n<B;n++){ int a=n, b=n; hu[a]+=vf[0][u][n]; hv[b]+=vf[0][v][n]; }
      Fz hf; whole2(hu,hu+B,hv,hv+B,&hf);
      for(int j=0;j<32;j++){
        int idx=(j&~1)*2+(j&1);
        f4 a=hf.re[idx], b=hf.im[idx], A=FLIP(hf.re,idx), D=FLIP(hf.im,idx);
        Hpair[d][j].pr=(a+A)*k_md; Hpair[d][j].pi=(b-D)*k_md;
        Hpair[d][j].qr=(b+D)*k_md; Hpair[d][j].qi=(A-a)*k_md;
      }
      H128[d][0]=hf.re[2][0]/N;
      H128[d][1]=hf.im[2][0]/N;
    }
  } else {
    for(int p=0;p<NP;p++){ static Fq g[2]; memset(g,0,sizeof g); for(int v=p*8;v<p*8+8&&v<NV;v++) for(int n=0;n<B;n++){ int a=n, b=n; g[v&1].re[a][(v&7)>>1]+=vf[0][v][n]; g[v&1].im[b][(v&7)>>1]+=vf[1][v][n]; }
      there(g); there(g+1); const float kk=.5f/N;
      static const int self[2]={0,2};
      for(int s=0;s<2;s++){ int i=self[s]; PQ0[p][s].pr=(g[0].re[i]+g[1].im[i])*kk; PQ0[p][s].pi=(g[0].im[i]-g[1].re[i])*kk; PQ0[p][s].qr=(g[0].re[i]-g[1].im[i])*kk; PQ0[p][s].qi=(g[0].im[i]+g[1].re[i])*kk; }
      for(int j=0;j<N/2-1;j++){ int i=mp_a[j], m=mp_b[j];
        PQP[p][j].pr0=(g[0].re[i]+g[1].im[i])*kk; PQP[p][j].pi0=(g[0].im[i]-g[1].re[i])*kk; PQP[p][j].qr0=(g[0].re[i]-g[1].im[i])*kk; PQP[p][j].qi0=(g[0].im[i]+g[1].re[i])*kk;
        PQP[p][j].pr1=(g[0].re[m]+g[1].im[m])*kk; PQP[p][j].pi1=(g[0].im[m]-g[1].re[m])*kk; PQP[p][j].qr1=(g[0].re[m]-g[1].im[m])*kk; PQP[p][j].qi1=(g[0].im[m]+g[1].re[m])*kk; } }
  }
}
API void start(float rate,float size){ for(int n=0;n<B;n++) upto[n]=n+1; fs=rate; headsize=size; deep=depth(size); keepA=1-expf(-2*PI*500/fs); keepB=1-expf(-2*PI*2000/fs);  /* after table is filled */
  cA=1-keepA; cB=1-keepB; cA2=cA*cA; cB2=cB*cB;
  pA=(f4){cA,cA2,cA2*cA,cA2*cA2}; pB=(f4){cB,cB2,cB2*cB,cB2*cB2};
  { float K=tanf(PI*1500/fs); sh_b=(1-K)/(1+K); sh_l=K/(1+K); sh_lb=sh_l*(1+sh_b); sh_b2=sh_b*sh_b;
    pS=(f4){sh_b,sh_b2,sh_b2*sh_b,sh_b2*sh_b2}; }
  for(int i=0;i<=SQ;i++){ double s=0; for(int k=0;k<SP;k++){ double t=k-(SP/2-1)-(double)i/SQ, w=fabs(t)<SP/2.?.5+.5*cos(PI*t/(SP/2.)):0; sinc[i][k]=(fabs(t)<1e-9?1:sin(PI*.92*t)/(PI*.92*t))*w; s+=sinc[i][k]; } for(int k=0;k<SP;k++) sinc[i][k]/=s; }
  for(int i=0;i<=SQ;i++){ int ni=i<SQ?i+1:i; for(int k=0;k<4;k++){ sinc4[i].a0[k]=sinc[i][k]; sinc4[i].a1[k]=sinc[i][k+4]; sinc4[i].d0[k]=sinc[ni][k]-sinc[i][k]; sinc4[i].d1[k]=sinc[ni][k+4]-sinc[i][k+4]; } }
  memset(rtail,0,sizeof rtail); shared(); ver++; head_ver++; geom_ver++; }
/* metres from the listener to each surface; how much walls and floor give back (0 = open air); treble they keep, Hz */
/* a game measures the walls a few times a second. Walking towards one, they glide between measurements, because a step of ten centimetres is a chirp in every echo.
   A big change is a different wall, which the echoes cross over to. With nothing playing there is no echo to chirp, so they are where they are at once:
   otherwise the first sound in a new place meets walls still on their way there, and how far they have got depends on when the message came */
API float walls[24]; /* metres to each of the six surfaces, then what each gives back in bass, middle and treble (250 Hz, 1 kHz, 4 kHz): left, right, front, back, up, down */
API void set_walls(void){ int heard=0, wchg=0; for(int i=0;i<NS;i++) heard|=S[i].on; for(int k=0;k<6;k++){ float w=walls[k]; goal[k]=w; if(!heard||fabsf(w-wall[k])>.6f){ if(wall[k]!=w) wchg=1; wall[k]=way[k]=w; } for(int j=0;j<3;j++) back[k][j]=walls[6+3*k+j]; } ver++; if(wchg) geom_ver++; }
/* the simple way: every side alike, and one figure for the treble they keep, Hz */
API void set_room(float left,float right,float front,float rear,float up,float down,float side,float floor,float hz){ float w[6]={left,right,front,rear,up,down}; static const float f[3]={250,1000,4000};
  for(int k=0;k<6;k++){ walls[k]=w[k]; for(int j=0;j<3;j++) walls[6+3*k+j]=(k==5?floor:side)/sqrtf(1+f[j]*f[j]/(hz*hz)); } set_walls(); }
/* what one sound sends towards each surface, bass, middle and treble in turn: left, right, front, back, up, down. 1 is as much as it sends to you.
   A doorway, or a pillar in between, leaves nothing to bounce off: 0. Somebody facing a wall sends it more than they send you */
API float sides[18];
API void src_see(int i){ if(i<0||i>=NS)return; memcpy(S[i].see,sides,sizeof sides); if(S[i].fresh) memcpy(S[i].vis,sides,sizeof sides); S[i].glide=1; }
static void update_MR(void){
  for(int r=0;r<3;r++){
    float m0=M[3*r], m1=M[3*r+1], m2=M[3*r+2];
    MR[3*r]=m0*cy-m2*sy; MR[3*r+1]=m1; MR[3*r+2]=m0*sy+m2*cy;
  }
}
/* The walls' echoes follow you and the sound a little more smoothly still: a game says where things are 60 times a second, and after one glide a trace of that was left, 30 dB under a note at 4 kHz. Where a sound is and which way you face go through the very same glide (.025 s), because only together do they say where it is in the room */
#define EASE .025f
static float face_to, face_at; static int faced;
static void face(float h){ face_at=h; cy=cosf(h); sy=sinf(h); update_MR(); ver++; geom_ver++; }
API void set_heading(float h){ int heard=0; for(int i=0;i<NS;i++) heard|=S[i].on; face_to=h; if(!heard||!faced){ faced=1; face(h); } }          /* which way the listener faces inside the room, radians, to the right */
API void set_order(int n){ order=n<0?0:n>18?18:n; ver++; }
API void src_few(int i,int few){ if(i<0||i>=NS||S[i].few==few)return; S[i].few=few; S[i].ver=0; } /* only the walls themselves answer this sound, not the corners */
static float head_to[3], head_at[3]; static int tracked;
static void hold(float yaw,float pitch,float roll){                       /* tracked head on top of that: right, up, tilt to the right */
  float a=cosf(yaw),b=sinf(yaw),c=cosf(pitch),d=sinf(pitch),e=cosf(roll),f=sinf(roll);
  /* columns: the head's own right, up, back axes in the listener's frame; M is the inverse (transpose) */
  float r[3]={a,0,b},bk[3]={-b,0,a}; float u[3]={0,1,0}, fb[3]={bk[0]*c-u[0]*d*1,-d,bk[2]*c}, uu[3]={bk[0]*d,c,bk[2]*d};
  for(int i=0;i<3;i++){ M[i]=r[i]*e-uu[i]*f; M[3+i]=uu[i]*e+r[i]*f; M[6+i]=fb[i]; } update_MR(); ver++; head_ver++; geom_ver++; }
/* it glides there, the short way round, as the heading does. Up to 2.60 it jumped, as often as the game had news of it, and a steady note was rough for it */
API void set_head(float yaw,float pitch,float roll){ float to[3]={yaw,pitch,roll}; int heard=0; for(int i=0;i<NS;i++) heard|=S[i].on;
  for(int i=0;i<3;i++){ float d=to[i]-head_to[i]; d-=6.2831853f*floorf(d/6.2831853f+.5f); head_to[i]+=d; }
  if(!heard||!tracked){ tracked=1; for(int i=0;i<3;i++) head_at[i]=head_to[i]=to[i]; hold(yaw,pitch,roll); } }
static void turn(float*p){ float x=p[0],y=p[1],z=p[2]; p[0]=M[0]*x+M[1]*y+M[2]*z; p[1]=M[3]*x+M[4]*y+M[5]*z; p[2]=M[6]*x+M[7]*y+M[8]*z; }
API int src_new(void){ for(int i=0;i<NS;i++) if(!S[i].on){ memset(&S[i],0,sizeof(Src)); memset(rings[i],0,sizeof rings[i]); S[i].on=S[i].fresh=1; for(int k=0;k<18;k++) S[i].vis[0][k]=S[i].see[0][k]=1; return i; } return -1; }
API void src_free(int i){ if(i>=0&&i<NS) S[i].on=0; }

static void shelf_pair(float d,float lat,float g[2][2]){ /* lat: cosine of angle to right ear (+p[0]/d); left is -lat */
  if(d>=1.2f){ g[0][0]=g[0][1]=g[1][0]=g[1][1]=1; return; }
  if(d<.15f)d=.15f; int i=0; while(i<6&&d>ND[i+1])i++; float u=(d-ND[i])/(ND[i+1]-ND[i]), um=1-u;
  if(lat>1)lat=1; if(lat<-1)lat=-1;
  const float ln10_20=0.11512925464970229f;
  float tr=acosf(lat)*(12/PI), tl=12-tr;
  float ts[2]={tl,tr};
  for(int c=0;c<2;c++){
    float t=ts[c]; int k=(int)t; if(k>11)k=11; if(k<0)k=0; t-=k; float tm=1-t;
    for(int j=0;j<2;j++){
      float a=NF[i][k][j]*tm+NF[i][k+1][j]*t, b=NF[i+1][k][j]*tm+NF[i+1][k+1][j]*t;
      g[c][j]=expf((a*um+b*u)*ln10_20);
    }
  }
}
static void apply_shelf(float*v,float*shz,float sh[2],const float g[2]){
  float q=*shz;
  const f4 vl={sh_l,sh_l,sh_l,sh_l}, vlb={sh_lb,sh_lb,sh_lb,sh_lb}, eps={1e-20f,1e-20f,1e-20f,1e-20f};
  const f4 z4={0,0,0,0}, s1S={0,sh_b,0,sh_b}, s2S={0,0,sh_b,sh_b2};
  float gl0=sh[0], gh0=sh[1], dgl=g[0]-gl0, dgh=g[1]-gh0;
  if(dgl==0&&dgh==0){
    float dg=gl0-gh0;
    for(int n=0;n<B;n+=4){
      f4 vx=L4(v+n), uS=vx*vlb;
      f4 tS=uS+s1S*__builtin_shufflevector(z4,uS,0,4,0,6);
      f4 wS=tS+s2S*__builtin_shufflevector(z4,tS,0,0,5,5);
      f4 yS=wS+pS*q;
      f4 qp=__builtin_shufflevector((f4){q,0,0,0},yS,0,4,5,6); q=yS[3];
      f4 lo=vl*vx+qp;
      *(f4u*)(v+n)=gh0*vx+dg*lo+eps;
    }
  } else {
    const f4 invB={1.f/B,1.f/B,1.f/B,1.f/B};
    for(int n=0;n<B;n+=4){
      f4 vx=L4(v+n), uS=vx*vlb;
      f4 tS=uS+s1S*__builtin_shufflevector(z4,uS,0,4,0,6);
      f4 wS=tS+s2S*__builtin_shufflevector(z4,tS,0,0,5,5);
      f4 yS=wS+pS*q;
      f4 qp=__builtin_shufflevector((f4){q,0,0,0},yS,0,4,5,6); q=yS[3];
      f4 lo=vl*vx+qp, uu=L4(upto+n)*invB;
      f4 gl=gl0+dgl*uu, gh=gh0+dgh*uu;
      *(f4u*)(v+n)=gh*vx+(gl-gh)*lo+eps;
    }
  }
  *shz=q; memcpy(sh,g,8);
}
/* read a ring this many samples ago, gliding; a jump too big to glide is a crossfade */
static void tap(const float*ring,int wr,float from,float to,float*o){
  if(fabsf(to-from)>B*.3f){
    float a[B],b[B]; tap(ring,wr,from,from,a); tap(ring,wr,to,to,b);
    const f4 invB={1.f/B,1.f/B,1.f/B,1.f/B};
    for(int n=0;n<B;n+=4){ f4 u=L4(upto+n)*invB, va=L4(a+n); *(f4u*)(o+n)=va+(L4(b+n)-va)*u; }
    return;
  }
  float st=(to-from)/B;
  if(fabsf(st)<1e-6f){
    int di=(int)to; float f=(1-(to-di))*SQ; int k=(int)f; f-=k;
    const Sinc4*sc=sinc4+k;
    f4 c0=sc->a0+f*sc->d0, c1=sc->a1+f*sc->d1;
    const float*p=ring+((wr-di-1-(SP/2-1))&(RING-1));
    float w0=c0[0],w1=c0[1],w2=c0[2],w3=c0[3],w4=c1[0],w5=c1[1],w6=c1[2],w7=c1[3];
    f4 v0=L4(p), v1=L4(p+4);
    for(int n=0;n<B;n+=4){
      f4 v2=L4(p+n+8);
      f4 s1=__builtin_shufflevector(v0,v1,1,2,3,4), s2=__builtin_shufflevector(v0,v1,2,3,4,5), s3=__builtin_shufflevector(v0,v1,3,4,5,6);
      f4 s5=__builtin_shufflevector(v1,v2,1,2,3,4), s6=__builtin_shufflevector(v1,v2,2,3,4,5), s7=__builtin_shufflevector(v1,v2,3,4,5,6);
      *(f4u*)(o+n)=((v0*w0+s1*w1)+(s2*w2+s3*w3))+((v1*w4+s5*w5)+(s6*w6+s7*w7));
      v0=v1; v1=v2;
    }
    return;
  }
  int di_max=(int)(from>to?from:to)+1;
  const float*b0=ring+((wr-di_max-1-(SP/2-1))&(RING-1));
  for(int n=0;n<B;n+=4){
    f4 vd=from+st*L4(upto+n);
    i4 vdi=__builtin_convertvector(vd,i4);
    f4 vf=(1.f-(vd-__builtin_convertvector(vdi,f4)))*(float)SQ;
    i4 vk=__builtin_convertvector(vf,i4);
    f4 vr=vf-__builtin_convertvector(vk,f4);
    f4 s0,s1,s2,s3;
    { const float*p=b0+n+(di_max-vdi[0]); const Sinc4*sc=sinc4+vk[0]; float fm=vr[0]; s0=L4(p)*(sc->a0+fm*sc->d0)+L4(p+4)*(sc->a1+fm*sc->d1); }
    { const float*p=b0+n+1+(di_max-vdi[1]); const Sinc4*sc=sinc4+vk[1]; float fm=vr[1]; s1=L4(p)*(sc->a0+fm*sc->d0)+L4(p+4)*(sc->a1+fm*sc->d1); }
    { const float*p=b0+n+2+(di_max-vdi[2]); const Sinc4*sc=sinc4+vk[2]; float fm=vr[2]; s2=L4(p)*(sc->a0+fm*sc->d0)+L4(p+4)*(sc->a1+fm*sc->d1); }
    { const float*p=b0+n+3+(di_max-vdi[3]); const Sinc4*sc=sinc4+vk[3]; float fm=vr[3]; s3=L4(p)*(sc->a0+fm*sc->d0)+L4(p+4)*(sc->a1+fm*sc->d1); }
    TURN(s0,s1,s2,s3)
    *(f4u*)(o+n)=(s0+s1)+(s2+s3);
  }
}
/* The sound itself goes through its two ears' filters the same way, as pitches (Fz helpers defined above). */
static void ears(const float*l,const float*r,Pz*o){ Fz f; whole_half(l,r,&f); const float k=.25f/N;
  for(int j=0;j<32;j++){ int idx=h_idx[j]; f4 a=f.re[idx],b=f.im[idx],A=FLIP_H(f.re,j),D=FLIP_H(f.im,j);
    o->v[j].lr=(a+A)*k; o->v[j].li=(b-D)*k; o->v[j].rr=(b+D)*k; o->v[j].ri=(A-a)*k; }
  o->l128=f.re[2][0]/N; o->r128=f.im[2][0]/N; }
/* h: 128 samples before and 128 now, for each ear */
static void hearing(const float*l0,const float*l1,const float*r0,const float*r1,const Pz*c0,const Pz*c1,int still,float*o){ Fz z,w0; whole2(l0,l1,r0,r1,&z);
  if(still){
    const Pz4*v1=c1->v;
    float ur0[32], ui0[32];
    for(int j=0;j<32;j++){ int idx=h_idx[j]; f4 a=z.re[idx],b=z.im[idx],A=FLIP_H(z.re,j),D=FLIP_H(z.im,j); const Pz4*q=v1+j;
      f4 lri=a+A, lii=b-D, rri=b+D, rii=A-a;
      f4 lo_r=lri*q->lr-lii*q->li, lo_i=lri*q->li+lii*q->lr;
      f4 ro_r=rri*q->rr-rii*q->ri, ro_i=rri*q->ri+rii*q->rr;
      w0.re[idx]=lo_r-ro_i; w0.im[idx]=lo_i+ro_r;
      f4 ur=lo_r+ro_i, ui=ro_r-lo_i;
      ur0[j]=ur[0]; ui0[j]=ui[0];
      w0.re[h_rev[j]]=__builtin_shufflevector(ur,ur,0,3,2,1);
      w0.im[h_rev[j]]=__builtin_shufflevector(ui,ui,0,3,2,1);
    }
    for(int j=1;j<32;j++){ int li=h_low[j]; w0.re[li]=(f4)wasm_f32x4_replace_lane(w0.re[li],0,ur0[j]); w0.im[li]=(f4)wasm_f32x4_replace_lane(w0.im[li],0,ui0[j]); }
    w0.re[2]=(f4)wasm_f32x4_replace_lane(w0.re[2],0,z.re[2][0]*c1->l128);
    w0.im[2]=(f4)wasm_f32x4_replace_lane(w0.im[2],0,z.im[2][0]*c1->r128);
    half2(&w0,o,o+B);
    return;
  }
  Fz w1; float x0[B],y0[B], ur0[32], ui0[32], ur1[32], ui1[32];
  const Pz4*v0=c0->v,*v1=c1->v;
  for(int j=0;j<32;j++){ int idx=h_idx[j]; f4 a=z.re[idx],b=z.im[idx],A=FLIP_H(z.re,j),D=FLIP_H(z.im,j); const Pz4*q0=v0+j,*q1=v1+j;
    f4 lri=a+A, lii=b-D, rri=b+D, rii=A-a;
    f4 lo0r=lri*q0->lr-lii*q0->li, lo0i=lri*q0->li+lii*q0->lr, ro0r=rri*q0->rr-rii*q0->ri, ro0i=rri*q0->ri+rii*q0->rr;
    w0.re[idx]=lo0r-ro0i; w0.im[idx]=lo0i+ro0r;
    f4 u0r=lo0r+ro0i, u0i=ro0r-lo0i; ur0[j]=u0r[0]; ui0[j]=u0i[0];
    w0.re[h_rev[j]]=__builtin_shufflevector(u0r,u0r,0,3,2,1);
    w0.im[h_rev[j]]=__builtin_shufflevector(u0i,u0i,0,3,2,1);
    f4 lo1r=lri*q1->lr-lii*q1->li, lo1i=lri*q1->li+lii*q1->lr, ro1r=rri*q1->rr-rii*q1->ri, ro1i=rri*q1->ri+rii*q1->rr;
    w1.re[idx]=lo1r-ro1i; w1.im[idx]=lo1i+ro1r;
    f4 u1r=lo1r+ro1i, u1i=ro1r-lo1i; ur1[j]=u1r[0]; ui1[j]=u1i[0];
    w1.re[h_rev[j]]=__builtin_shufflevector(u1r,u1r,0,3,2,1);
    w1.im[h_rev[j]]=__builtin_shufflevector(u1i,u1i,0,3,2,1);
  }
  for(int j=1;j<32;j++){ int li=h_low[j];
    w0.re[li]=(f4)wasm_f32x4_replace_lane(w0.re[li],0,ur0[j]); w0.im[li]=(f4)wasm_f32x4_replace_lane(w0.im[li],0,ui0[j]);
    w1.re[li]=(f4)wasm_f32x4_replace_lane(w1.re[li],0,ur1[j]); w1.im[li]=(f4)wasm_f32x4_replace_lane(w1.im[li],0,ui1[j]); }
  w0.re[2]=(f4)wasm_f32x4_replace_lane(w0.re[2],0,z.re[2][0]*c0->l128); w0.im[2]=(f4)wasm_f32x4_replace_lane(w0.im[2],0,z.im[2][0]*c0->r128);
  w1.re[2]=(f4)wasm_f32x4_replace_lane(w1.re[2],0,z.re[2][0]*c1->l128); w1.im[2]=(f4)wasm_f32x4_replace_lane(w1.im[2],0,z.im[2][0]*c1->r128);
  half2(&w0,x0,y0);
  half2_fade(&w1,x0,y0,o);
}
/* one echo: the three rings in the shares that its walls leave */
#define SHL1(a,b) __builtin_shufflevector(a,b,3,4,5,6)
#define SHL2(a,b) __builtin_shufflevector(a,b,2,3,4,5)
static void mix(const float*rg0,const float*rg1,const float*rg2,int wr,Echo*e,float from,float to,const float*r,float*o){ float far=fabsf(to-from);
  const float*k=e->r;
  if(far<1.2f||far>B*.3f){ /* a slide of under a sample a block, which is anyone walking, is a fade from how it was to how it will be: the same sound to within a hair, four samples at a time, all three rings at once. So is a jump */
    int di=(int)to,dj=(int)from; float f=to-di,fm=1-f,g=from-dj,gm=1-g;
    int offp=(wr-di)&(RING-1);
    const float*p0=rg0+offp,*p1=rg1+offp,*p2=rg2+offp;
    int one=(r[1]==0&&r[2]==0&&k[1]==0&&k[2]==0);
    int same=far<1e-4f&&!memcmp(r,k,sizeof e->r);
    if(same){
      if(one){
        float a0=r[0]*fm,b0=r[0]*f; f4 v0=L4(p0-4);
        for(int n=0;n<B;n+=4){ f4 c0=L4(p0+n),pr0=SHL1(v0,c0); v0=c0; *(f4u*)(o+n)=c0*a0+pr0*b0; }
        return;
      }
      float k0=r[0],k1=r[1],k2=r[2];
      f4 vm=L4(p0-4)*k0+L4(p1-4)*k1+L4(p2-4)*k2;
      for(int n=0;n<B;n+=4){
        f4 m=L4(p0+n)*k0+L4(p1+n)*k1+L4(p2+n)*k2;
        f4 pm=SHL1(vm,m); vm=m;
        *(f4u*)(o+n)=m*fm+pm*f;
      }
      return;
    }
    const f4 invB={1.f/B,1.f/B,1.f/B,1.f/B};
    if(di==dj){
      if(one){
        float a0=r[0]*fm,b0=r[0]*f,c0=k[0]*gm,d0=k[0]*g; f4 v0=L4(p0-4);
        for(int n=0;n<B;n+=4){
          f4 u=L4(upto+n)*invB, s0=L4(p0+n), pr0=SHL1(v0,s0); v0=s0;
          f4 x=s0*a0+pr0*b0, y=s0*c0+pr0*d0; *(f4u*)(o+n)=y+(x-y)*u;
        }
        return;
      }
      float rr0=r[0],rr1=r[1],rr2=r[2],kk0=k[0],kk1=k[1],kk2=k[2];
      f4 s0p=L4(p0-4),s1p=L4(p1-4),s2p=L4(p2-4);
      f4 vx=s0p*rr0+s1p*rr1+s2p*rr2, vy=s0p*kk0+s1p*kk1+s2p*kk2;
      for(int n=0;n<B;n+=4){
        f4 u=L4(upto+n)*invB;
        f4 s0=L4(p0+n),s1=L4(p1+n),s2=L4(p2+n);
        f4 xm=s0*rr0+s1*rr1+s2*rr2, px=SHL1(vx,xm); vx=xm;
        f4 ym=s0*kk0+s1*kk1+s2*kk2, py=SHL1(vy,ym); vy=ym;
        f4 x=xm*fm+px*f, y=ym*gm+py*g;
        *(f4u*)(o+n)=y+(x-y)*u;
      }
      return;
    }
    if(di==dj-1){ /* q = p - 1: q[n] = p[n-1], q[n-1] = p[n-2] */
      if(one){
        float a0=r[0]*fm,b0=r[0]*f,c0=k[0]*gm,d0=k[0]*g; f4 v0=L4(p0-4);
        for(int n=0;n<B;n+=4){
          f4 u=L4(upto+n)*invB, s0=L4(p0+n), m1=SHL1(v0,s0), m2=SHL2(v0,s0); v0=s0;
          f4 x=s0*a0+m1*b0, y=m1*c0+m2*d0; *(f4u*)(o+n)=y+(x-y)*u;
        }
        return;
      }
      float rr0=r[0],rr1=r[1],rr2=r[2],kk0=k[0],kk1=k[1],kk2=k[2];
      f4 s0p=L4(p0-4),s1p=L4(p1-4),s2p=L4(p2-4);
      f4 vx=s0p*rr0+s1p*rr1+s2p*rr2, vy=s0p*kk0+s1p*kk1+s2p*kk2;
      for(int n=0;n<B;n+=4){
        f4 u=L4(upto+n)*invB;
        f4 s0=L4(p0+n),s1=L4(p1+n),s2=L4(p2+n);
        f4 xm=s0*rr0+s1*rr1+s2*rr2, ym=s0*kk0+s1*kk1+s2*kk2;
        f4 x=xm*fm+SHL1(vx,xm)*f; vx=xm;
        f4 y=SHL1(vy,ym)*gm+SHL2(vy,ym)*g; vy=ym;
        *(f4u*)(o+n)=y+(x-y)*u;
      }
      return;
    }
    if(di==dj+1){ /* q = p + 1: q[n] = p[n+1], q[n-1] = p[n] */
      int offq=(wr-dj)&(RING-1);
      const float*q0=rg0+offq,*q1=rg1+offq,*q2=rg2+offq;
      if(one){
        float a0=r[0]*fm,b0=r[0]*f,c0=k[0]*gm,d0=k[0]*g; f4 v0=L4(q0-4);
        for(int n=0;n<B;n+=4){
          f4 u=L4(upto+n)*invB, s0=L4(q0+n), m1=SHL1(v0,s0), m2=SHL2(v0,s0); v0=s0;
          f4 x=m1*a0+m2*b0, y=s0*c0+m1*d0; *(f4u*)(o+n)=y+(x-y)*u;
        }
        return;
      }
      float rr0=r[0],rr1=r[1],rr2=r[2],kk0=k[0],kk1=k[1],kk2=k[2];
      f4 s0p=L4(q0-4),s1p=L4(q1-4),s2p=L4(q2-4);
      f4 vx=s0p*rr0+s1p*rr1+s2p*rr2, vy=s0p*kk0+s1p*kk1+s2p*kk2;
      for(int n=0;n<B;n+=4){
        f4 u=L4(upto+n)*invB;
        f4 s0=L4(q0+n),s1=L4(q1+n),s2=L4(q2+n);
        f4 xm=s0*rr0+s1*rr1+s2*rr2, ym=s0*kk0+s1*kk1+s2*kk2;
        f4 x=SHL1(vx,xm)*fm+SHL2(vx,xm)*f; vx=xm;
        f4 y=ym*gm+SHL1(vy,ym)*g; vy=ym;
        *(f4u*)(o+n)=y+(x-y)*u;
      }
      return;
    }
    int offq=(wr-dj)&(RING-1);
    const float*q0=rg0+offq,*q1=rg1+offq,*q2=rg2+offq;
    if(one){
      float a0=r[0]*fm,b0=r[0]*f,c0=k[0]*gm,d0=k[0]*g;
      f4 vp0=L4(p0-4),vq0=L4(q0-4);
      for(int n=0;n<B;n+=4){
        f4 u=L4(upto+n)*invB, sp0=L4(p0+n), pp0=SHL1(vp0,sp0); vp0=sp0;
        f4 sq0=L4(q0+n), pq0=SHL1(vq0,sq0); vq0=sq0;
        f4 x=sp0*a0+pp0*b0, y=sq0*c0+pq0*d0; *(f4u*)(o+n)=y+(x-y)*u;
      }
      return;
    }
    float rr0=r[0],rr1=r[1],rr2=r[2],kk0=k[0],kk1=k[1],kk2=k[2];
    f4 vx=L4(p0-4)*rr0+L4(p1-4)*rr1+L4(p2-4)*rr2;
    f4 vy=L4(q0-4)*kk0+L4(q1-4)*kk1+L4(q2-4)*kk2;
    for(int n=0;n<B;n+=4){
      f4 u=L4(upto+n)*invB;
      f4 xm=L4(p0+n)*rr0+L4(p1+n)*rr1+L4(p2+n)*rr2, px=SHL1(vx,xm); vx=xm;
      f4 ym=L4(q0+n)*kk0+L4(q1+n)*kk1+L4(q2+n)*kk2, py=SHL1(vy,ym); vy=ym;
      f4 x=xm*fm+px*f, y=ym*gm+py*g;
      *(f4u*)(o+n)=y+(x-y)*u;
    }
    return;
  }
  /* Branchless SIMD gliding delay: |st| <= 0.3, so across 4 samples di changes by at most +-1 */
  int di_max=(int)(from>to?from:to)+1;
  int off0=(wr-di_max)&(RING-1);
  const float*r0=rg0+off0,*r1=rg1+off0,*r2=rg2+off0;
  float st=(to-from)/B;
  float a0=k[0],u0=(r[0]-a0)/B,a1=k[1],u1=(r[1]-a1)/B,a2=k[2],u2=(r[2]-a2)/B;
  int one=(a1==0&&r[1]==0&&a2==0&&r[2]==0);
  if(one){
    if(st>0){
      for(int n=0;n<B;n+=4){
        f4 vnn=L4(upto+n), vd=from+st*vnn, g0=a0+u0*vnn;
        i4 vdi=__builtin_convertvector(vd,i4);
        f4 vf=vd-__builtin_convertvector(vdi,f4);
        int di0=vdi[0];
        i4 mask=(vdi==(i4){di0,di0,di0,di0});
        const float*p0=r0+n+(di_max-di0);
        f4 v0=L4(p0), vm2=L4(p0-2), vm1=__builtin_shufflevector(vm2,v0,1,2,3,6);
        f4 cur=(f4)wasm_v128_bitselect(v0,vm1,mask);
        f4 prv=(f4)wasm_v128_bitselect(vm1,vm2,mask);
        *(f4u*)(o+n)=(cur*(1.f-vf)+prv*vf)*g0;
      }
    } else {
      for(int n=0;n<B;n+=4){
        f4 vnn=L4(upto+n), vd=from+st*vnn, g0=a0+u0*vnn;
        i4 vdi=__builtin_convertvector(vd,i4);
        f4 vf=vd-__builtin_convertvector(vdi,f4);
        int di0=vdi[0];
        i4 mask=(vdi==(i4){di0,di0,di0,di0});
        const float*p0=r0+n+(di_max-di0);
        f4 vp1=L4(p0+1), vm1=L4(p0-1), v0=__builtin_shufflevector(vm1,vp1,1,2,3,6);
        f4 cur=(f4)wasm_v128_bitselect(v0,vp1,mask);
        f4 prv=(f4)wasm_v128_bitselect(vm1,v0,mask);
        *(f4u*)(o+n)=(cur*(1.f-vf)+prv*vf)*g0;
      }
    }
    return;
  }
  if(st>0){
    for(int n=0;n<B;n+=4){
      f4 vnn=L4(upto+n), vd=from+st*vnn;
      f4 g0=a0+u0*vnn, g1=a1+u1*vnn, g2=a2+u2*vnn;
      i4 vdi=__builtin_convertvector(vd,i4);
      f4 vf=vd-__builtin_convertvector(vdi,f4), vfm=1.f-vf;
      int di0=vdi[0];
      i4 mask=(vdi==(i4){di0,di0,di0,di0});
      int idx=n+(di_max-di0);
      const float*p0=r0+idx,*p1=r1+idx,*p2=r2+idx;
      f4 v0_0=L4(p0), vm2_0=L4(p0-2), vm1_0=__builtin_shufflevector(vm2_0,v0_0,1,2,3,6);
      f4 v0_1=L4(p1), vm2_1=L4(p1-2), vm1_1=__builtin_shufflevector(vm2_1,v0_1,1,2,3,6);
      f4 v0_2=L4(p2), vm2_2=L4(p2-2), vm1_2=__builtin_shufflevector(vm2_2,v0_2,1,2,3,6);
      f4 c0=(f4)wasm_v128_bitselect(v0_0,vm1_0,mask), q0=(f4)wasm_v128_bitselect(vm1_0,vm2_0,mask);
      f4 c1=(f4)wasm_v128_bitselect(v0_1,vm1_1,mask), q1=(f4)wasm_v128_bitselect(vm1_1,vm2_1,mask);
      f4 c2=(f4)wasm_v128_bitselect(v0_2,vm1_2,mask), q2=(f4)wasm_v128_bitselect(vm1_2,vm2_2,mask);
      f4 cur=c0*g0+c1*g1+c2*g2;
      f4 prv=q0*g0+q1*g1+q2*g2;
      *(f4u*)(o+n)=cur*vfm+prv*vf;
    }
  } else {
    for(int n=0;n<B;n+=4){
      f4 vnn=L4(upto+n), vd=from+st*vnn;
      f4 g0=a0+u0*vnn, g1=a1+u1*vnn, g2=a2+u2*vnn;
      i4 vdi=__builtin_convertvector(vd,i4);
      f4 vf=vd-__builtin_convertvector(vdi,f4), vfm=1.f-vf;
      int di0=vdi[0];
      i4 mask=(vdi==(i4){di0,di0,di0,di0});
      int idx=n+(di_max-di0);
      const float*p0=r0+idx,*p1=r1+idx,*p2=r2+idx;
      f4 vp1_0=L4(p0+1), vm1_0=L4(p0-1), v0_0=__builtin_shufflevector(vm1_0,vp1_0,1,2,3,6);
      f4 vp1_1=L4(p1+1), vm1_1=L4(p1-1), v0_1=__builtin_shufflevector(vm1_1,vp1_1,1,2,3,6);
      f4 vp1_2=L4(p2+1), vm1_2=L4(p2-1), v0_2=__builtin_shufflevector(vm1_2,vp1_2,1,2,3,6);
      f4 c0=(f4)wasm_v128_bitselect(v0_0,vp1_0,mask), q0=(f4)wasm_v128_bitselect(vm1_0,v0_0,mask);
      f4 c1=(f4)wasm_v128_bitselect(v0_1,vp1_1,mask), q1=(f4)wasm_v128_bitselect(vm1_1,v0_1,mask);
      f4 c2=(f4)wasm_v128_bitselect(v0_2,vp1_2,mask), q2=(f4)wasm_v128_bitselect(vm1_2,v0_2,mask);
      f4 cur=c0*g0+c1*g1+c2*g2;
      f4 prv=q0*g0+q1*g1+q2*g2;
      *(f4u*)(o+n)=cur*vfm+prv*vf;
    }
  }
}
static void spread_const(float (*bg)[B],const float*tmp,const unsigned char*vi,const float*vw,int nw){
  switch(nw){
    case 0: return;
    case 1: { float*o0=bg[vi[0]],a0=vw[0]; for(int n=0;n<B;n+=4) *(f4u*)(o0+n)+=L4(tmp+n)*a0; return; }
    case 2: { float*o0=bg[vi[0]],*o1=bg[vi[1]],a0=vw[0],a1=vw[1]; for(int n=0;n<B;n+=4){ f4 t=L4(tmp+n); *(f4u*)(o0+n)+=t*a0; *(f4u*)(o1+n)+=t*a1; } return; }
    case 3: { float*o0=bg[vi[0]],*o1=bg[vi[1]],*o2=bg[vi[2]],a0=vw[0],a1=vw[1],a2=vw[2]; for(int n=0;n<B;n+=4){ f4 t=L4(tmp+n); *(f4u*)(o0+n)+=t*a0; *(f4u*)(o1+n)+=t*a1; *(f4u*)(o2+n)+=t*a2; } return; }
    case 4: { float*o0=bg[vi[0]],*o1=bg[vi[1]],*o2=bg[vi[2]],*o3=bg[vi[3]],a0=vw[0],a1=vw[1],a2=vw[2],a3=vw[3]; for(int n=0;n<B;n+=4){ f4 t=L4(tmp+n); *(f4u*)(o0+n)+=t*a0; *(f4u*)(o1+n)+=t*a1; *(f4u*)(o2+n)+=t*a2; *(f4u*)(o3+n)+=t*a3; } return; }
    case 5: { float*o0=bg[vi[0]],*o1=bg[vi[1]],*o2=bg[vi[2]],*o3=bg[vi[3]],*o4=bg[vi[4]],a0=vw[0],a1=vw[1],a2=vw[2],a3=vw[3],a4=vw[4]; for(int n=0;n<B;n+=4){ f4 t=L4(tmp+n); *(f4u*)(o0+n)+=t*a0; *(f4u*)(o1+n)+=t*a1; *(f4u*)(o2+n)+=t*a2; *(f4u*)(o3+n)+=t*a3; *(f4u*)(o4+n)+=t*a4; } return; }
    case 6: { float*o0=bg[vi[0]],*o1=bg[vi[1]],*o2=bg[vi[2]],*o3=bg[vi[3]],*o4=bg[vi[4]],*o5=bg[vi[5]],a0=vw[0],a1=vw[1],a2=vw[2],a3=vw[3],a4=vw[4],a5=vw[5]; for(int n=0;n<B;n+=4){ f4 t=L4(tmp+n); *(f4u*)(o0+n)+=t*a0; *(f4u*)(o1+n)+=t*a1; *(f4u*)(o2+n)+=t*a2; *(f4u*)(o3+n)+=t*a3; *(f4u*)(o4+n)+=t*a4; *(f4u*)(o5+n)+=t*a5; } return; }
  }
  int j=0;
  for(;j+3<nw;j+=4){
    float*o0=bg[vi[j]],*o1=bg[vi[j+1]],*o2=bg[vi[j+2]],*o3=bg[vi[j+3]];
    float a0=vw[j],a1=vw[j+1],a2=vw[j+2],a3=vw[j+3];
    for(int n=0;n<B;n+=4){ f4 t=L4(tmp+n); *(f4u*)(o0+n)+=t*a0; *(f4u*)(o1+n)+=t*a1; *(f4u*)(o2+n)+=t*a2; *(f4u*)(o3+n)+=t*a3; }
  }
  for(;j<nw;j++){ float*o=bg[vi[j]],a=vw[j]; for(int n=0;n<B;n+=4) *(f4u*)(o+n)+=L4(tmp+n)*a; }
}
static void mix_spread_still(const float*rg0,const float*rg1,const float*rg2,int wr,const Echo*e,float (*bg)[B]){
  int di=(int)e->dl; float f=e->dl-di, fm=1-f;
  int off=(wr-di)&(RING-1);
  const float*p0=rg0+off,*p1=rg1+off,*p2=rg2+off;
  const float k0=e->r[0],k1=e->r[1],k2=e->r[2];
  int one=(k1==0&&k2==0), nw=e->nw;
  const unsigned char*vi=e->vi; const float*vw=e->vw;
  if(one){
    float a0=k0*fm,b0=k0*f; f4 v0=L4(p0-4);
    if(nw==4){
      float*o0=bg[vi[0]],*o1=bg[vi[1]],*o2=bg[vi[2]],*o3=bg[vi[3]],w0=vw[0],w1=vw[1],w2=vw[2],w3=vw[3];
      for(int n=0;n<B;n+=4){ f4 c0=L4(p0+n),t=c0*a0+SHL1(v0,c0)*b0; v0=c0; *(f4u*)(o0+n)+=t*w0; *(f4u*)(o1+n)+=t*w1; *(f4u*)(o2+n)+=t*w2; *(f4u*)(o3+n)+=t*w3; }
      return;
    }
    if(nw==5){
      float*o0=bg[vi[0]],*o1=bg[vi[1]],*o2=bg[vi[2]],*o3=bg[vi[3]],*o4=bg[vi[4]],w0=vw[0],w1=vw[1],w2=vw[2],w3=vw[3],w4=vw[4];
      for(int n=0;n<B;n+=4){ f4 c0=L4(p0+n),t=c0*a0+SHL1(v0,c0)*b0; v0=c0; *(f4u*)(o0+n)+=t*w0; *(f4u*)(o1+n)+=t*w1; *(f4u*)(o2+n)+=t*w2; *(f4u*)(o3+n)+=t*w3; *(f4u*)(o4+n)+=t*w4; }
      return;
    }
    if(nw==3){
      float*o0=bg[vi[0]],*o1=bg[vi[1]],*o2=bg[vi[2]],w0=vw[0],w1=vw[1],w2=vw[2];
      for(int n=0;n<B;n+=4){ f4 c0=L4(p0+n),t=c0*a0+SHL1(v0,c0)*b0; v0=c0; *(f4u*)(o0+n)+=t*w0; *(f4u*)(o1+n)+=t*w1; *(f4u*)(o2+n)+=t*w2; }
      return;
    }
    if(nw==6){
      float*o0=bg[vi[0]],*o1=bg[vi[1]],*o2=bg[vi[2]],*o3=bg[vi[3]],*o4=bg[vi[4]],*o5=bg[vi[5]],w0=vw[0],w1=vw[1],w2=vw[2],w3=vw[3],w4=vw[4],w5=vw[5];
      for(int n=0;n<B;n+=4){ f4 c0=L4(p0+n),t=c0*a0+SHL1(v0,c0)*b0; v0=c0; *(f4u*)(o0+n)+=t*w0; *(f4u*)(o1+n)+=t*w1; *(f4u*)(o2+n)+=t*w2; *(f4u*)(o3+n)+=t*w3; *(f4u*)(o4+n)+=t*w4; *(f4u*)(o5+n)+=t*w5; }
      return;
    }
    float tmp[B];
    for(int n=0;n<B;n+=4){ f4 c0=L4(p0+n),pr0=SHL1(v0,c0); v0=c0; *(f4u*)(tmp+n)=c0*a0+pr0*b0; }
    spread_const(bg,tmp,vi,vw,nw);
    return;
  }
  f4 vm=L4(p0-4)*k0+L4(p1-4)*k1+L4(p2-4)*k2;
  if(nw==4){
    float*o0=bg[vi[0]],*o1=bg[vi[1]],*o2=bg[vi[2]],*o3=bg[vi[3]],w0=vw[0],w1=vw[1],w2=vw[2],w3=vw[3];
    for(int n=0;n<B;n+=4){ f4 m=L4(p0+n)*k0+L4(p1+n)*k1+L4(p2+n)*k2, t=m*fm+SHL1(vm,m)*f; vm=m; *(f4u*)(o0+n)+=t*w0; *(f4u*)(o1+n)+=t*w1; *(f4u*)(o2+n)+=t*w2; *(f4u*)(o3+n)+=t*w3; }
    return;
  }
  if(nw==5){
    float*o0=bg[vi[0]],*o1=bg[vi[1]],*o2=bg[vi[2]],*o3=bg[vi[3]],*o4=bg[vi[4]],w0=vw[0],w1=vw[1],w2=vw[2],w3=vw[3],w4=vw[4];
    for(int n=0;n<B;n+=4){ f4 m=L4(p0+n)*k0+L4(p1+n)*k1+L4(p2+n)*k2, t=m*fm+SHL1(vm,m)*f; vm=m; *(f4u*)(o0+n)+=t*w0; *(f4u*)(o1+n)+=t*w1; *(f4u*)(o2+n)+=t*w2; *(f4u*)(o3+n)+=t*w3; *(f4u*)(o4+n)+=t*w4; }
    return;
  }
  if(nw==3){
    float*o0=bg[vi[0]],*o1=bg[vi[1]],*o2=bg[vi[2]],w0=vw[0],w1=vw[1],w2=vw[2];
    for(int n=0;n<B;n+=4){ f4 m=L4(p0+n)*k0+L4(p1+n)*k1+L4(p2+n)*k2, t=m*fm+SHL1(vm,m)*f; vm=m; *(f4u*)(o0+n)+=t*w0; *(f4u*)(o1+n)+=t*w1; *(f4u*)(o2+n)+=t*w2; }
    return;
  }
  if(nw==6){
    float*o0=bg[vi[0]],*o1=bg[vi[1]],*o2=bg[vi[2]],*o3=bg[vi[3]],*o4=bg[vi[4]],*o5=bg[vi[5]],w0=vw[0],w1=vw[1],w2=vw[2],w3=vw[3],w4=vw[4],w5=vw[5];
    for(int n=0;n<B;n+=4){ f4 m=L4(p0+n)*k0+L4(p1+n)*k1+L4(p2+n)*k2, t=m*fm+SHL1(vm,m)*f; vm=m; *(f4u*)(o0+n)+=t*w0; *(f4u*)(o1+n)+=t*w1; *(f4u*)(o2+n)+=t*w2; *(f4u*)(o3+n)+=t*w3; *(f4u*)(o4+n)+=t*w4; *(f4u*)(o5+n)+=t*w5; }
    return;
  }
  float tmp[B];
  for(int n=0;n<B;n+=4){ f4 m=L4(p0+n)*k0+L4(p1+n)*k1+L4(p2+n)*k2, pm=SHL1(vm,m); vm=m; *(f4u*)(tmp+n)=m*fm+pm*f; }
  spread_const(bg,tmp,vi,vw,nw);
}
static void spread_fade_same(float (*bg)[B],const float*tmp,const unsigned char*vi,const float*ow,const float*nw_w,int nw){
  switch(nw){
    case 0: return;
    case 1: { float*o0=bg[vi[0]],a0=ow[0],s0=(nw_w[0]-a0)*(1.f/B); for(int n=0;n<B;n+=4){ f4 t=L4(tmp+n),tu=t*L4(upto+n); *(f4u*)(o0+n)+=t*a0+tu*s0; } return; }
    case 2: { float*o0=bg[vi[0]],*o1=bg[vi[1]],a0=ow[0],s0=(nw_w[0]-a0)*(1.f/B),a1=ow[1],s1=(nw_w[1]-a1)*(1.f/B); for(int n=0;n<B;n+=4){ f4 t=L4(tmp+n),tu=t*L4(upto+n); *(f4u*)(o0+n)+=t*a0+tu*s0; *(f4u*)(o1+n)+=t*a1+tu*s1; } return; }
    case 3: { float*o0=bg[vi[0]],*o1=bg[vi[1]],*o2=bg[vi[2]],a0=ow[0],s0=(nw_w[0]-a0)*(1.f/B),a1=ow[1],s1=(nw_w[1]-a1)*(1.f/B),a2=ow[2],s2=(nw_w[2]-a2)*(1.f/B); for(int n=0;n<B;n+=4){ f4 t=L4(tmp+n),tu=t*L4(upto+n); *(f4u*)(o0+n)+=t*a0+tu*s0; *(f4u*)(o1+n)+=t*a1+tu*s1; *(f4u*)(o2+n)+=t*a2+tu*s2; } return; }
    case 4: { float*o0=bg[vi[0]],*o1=bg[vi[1]],*o2=bg[vi[2]],*o3=bg[vi[3]],a0=ow[0],s0=(nw_w[0]-a0)*(1.f/B),a1=ow[1],s1=(nw_w[1]-a1)*(1.f/B),a2=ow[2],s2=(nw_w[2]-a2)*(1.f/B),a3=ow[3],s3=(nw_w[3]-a3)*(1.f/B); for(int n=0;n<B;n+=4){ f4 t=L4(tmp+n),tu=t*L4(upto+n); *(f4u*)(o0+n)+=t*a0+tu*s0; *(f4u*)(o1+n)+=t*a1+tu*s1; *(f4u*)(o2+n)+=t*a2+tu*s2; *(f4u*)(o3+n)+=t*a3+tu*s3; } return; }
    case 5: { float*o0=bg[vi[0]],*o1=bg[vi[1]],*o2=bg[vi[2]],*o3=bg[vi[3]],*o4=bg[vi[4]],a0=ow[0],s0=(nw_w[0]-a0)*(1.f/B),a1=ow[1],s1=(nw_w[1]-a1)*(1.f/B),a2=ow[2],s2=(nw_w[2]-a2)*(1.f/B),a3=ow[3],s3=(nw_w[3]-a3)*(1.f/B),a4=ow[4],s4=(nw_w[4]-a4)*(1.f/B); for(int n=0;n<B;n+=4){ f4 t=L4(tmp+n),tu=t*L4(upto+n); *(f4u*)(o0+n)+=t*a0+tu*s0; *(f4u*)(o1+n)+=t*a1+tu*s1; *(f4u*)(o2+n)+=t*a2+tu*s2; *(f4u*)(o3+n)+=t*a3+tu*s3; *(f4u*)(o4+n)+=t*a4+tu*s4; } return; }
    case 6: { float*o0=bg[vi[0]],*o1=bg[vi[1]],*o2=bg[vi[2]],*o3=bg[vi[3]],*o4=bg[vi[4]],*o5=bg[vi[5]],a0=ow[0],s0=(nw_w[0]-a0)*(1.f/B),a1=ow[1],s1=(nw_w[1]-a1)*(1.f/B),a2=ow[2],s2=(nw_w[2]-a2)*(1.f/B),a3=ow[3],s3=(nw_w[3]-a3)*(1.f/B),a4=ow[4],s4=(nw_w[4]-a4)*(1.f/B),a5=ow[5],s5=(nw_w[5]-a5)*(1.f/B); for(int n=0;n<B;n+=4){ f4 t=L4(tmp+n),tu=t*L4(upto+n); *(f4u*)(o0+n)+=t*a0+tu*s0; *(f4u*)(o1+n)+=t*a1+tu*s1; *(f4u*)(o2+n)+=t*a2+tu*s2; *(f4u*)(o3+n)+=t*a3+tu*s3; *(f4u*)(o4+n)+=t*a4+tu*s4; *(f4u*)(o5+n)+=t*a5+tu*s5; } return; }
  }
  int j=0;
  for(;j+3<nw;j+=4){
    float*o0=bg[vi[j]],*o1=bg[vi[j+1]],*o2=bg[vi[j+2]],*o3=bg[vi[j+3]];
    float a0=ow[j],s0=(nw_w[j]-a0)*(1.f/B),a1=ow[j+1],s1=(nw_w[j+1]-a1)*(1.f/B);
    float a2=ow[j+2],s2=(nw_w[j+2]-a2)*(1.f/B),a3=ow[j+3],s3=(nw_w[j+3]-a3)*(1.f/B);
    for(int n=0;n<B;n+=4){
      f4 t=L4(tmp+n), tu=t*L4(upto+n);
      *(f4u*)(o0+n)+=t*a0+tu*s0; *(f4u*)(o1+n)+=t*a1+tu*s1;
      *(f4u*)(o2+n)+=t*a2+tu*s2; *(f4u*)(o3+n)+=t*a3+tu*s3;
    }
  }
  for(;j<nw;j++){
    float*o=bg[vi[j]],a=ow[j],st=(nw_w[j]-a)*(1.f/B);
    for(int n=0;n<B;n+=4){ f4 t=L4(tmp+n), tu=t*L4(upto+n); *(f4u*)(o+n)+=t*a+tu*st; }
  }
}
static void spread_fade(float (*bg)[B],const float*tmp,const unsigned char*oi,const float*ow,int onw,const unsigned char*ni,const float*nw_w,int nnw){
  unsigned char mv[2*MV]; float ma[2*MV], mb[2*MV]; int nm=0;
  int ia=0,ib=0;
  while(ia<onw||ib<nnw){
    if(ia<onw&&(ib>=nnw||oi[ia]<ni[ib])){ mv[nm]=oi[ia]; ma[nm]=ow[ia]; mb[nm]=0; ia++; nm++; }
    else if(ib<nnw&&(ia>=onw||ni[ib]<oi[ia])){ mv[nm]=ni[ib]; ma[nm]=0; mb[nm]=nw_w[ib]; ib++; nm++; }
    else { mv[nm]=oi[ia]; ma[nm]=ow[ia]; mb[nm]=nw_w[ib]; ia++; ib++; nm++; }
  }
  spread_fade_same(bg,tmp,mv,ma,mb,nm);
}
static inline f4 r2_add(f4 a,f4 b,f4 c){
#pragma clang fp reassociate(off)
  return (a+b)+c;
}
static inline float to_exact(float base,float fly,float r,float d,float k_to){
#pragma clang fp reassociate(off)
  return (base+fly)+(r-d)*k_to;
}
static inline float to_wdel(float base,float fly,float wdel,float fs){
#pragma clang fp reassociate(off)
  return (base+fly)+(wdel/48000.f)*fs;
}
static inline f4 exp_neg_simd(f4 x){
  /* Accurate to <0.5 ULP (>145 dB) for x in [-0.75, 0.05] via exp(x/2)^2 */
  f4 t=x*.5f;
  f4 e=1.f+t*(1.f+t*(.5f+t*(1.f/6.f+t*(1.f/24.f+t*(1.f/120.f+t*(1.f/720.f+t*(1.f/5040.f)))))));
  return e*e;
}
static inline int sphere_weights(float px,float py,float pz,unsigned char*wi,float*ww,unsigned int*omask){
  const f4 z4={0,0,0,0};
  f4 vsum=z4; float wb[32]; unsigned int nmask=0;
  if(py*py<.483f){
    for(int k=0;k<3;k++){
      f4 c=px*Vx[k]+pz*Vz[k]-.72f;
      i4 gt=(c>z4);
      f4 pos=(f4)((i4)c&gt);
      f4 w2=pos*pos;
      *(f4u*)(wb+k*4)=w2; vsum+=w2;
      nmask|=(unsigned int)wasm_i32x4_bitmask(gt)<<(k<<2);
    }
  }
  if(py<-.015f){
    float pyl=py*(-.70710678f)-.72f;
    for(int k=3;k<5;k++){
      f4 c=px*Vx[k]+pz*Vz[k]+pyl;
      i4 gt=(c>z4);
      f4 pos=(f4)((i4)c&gt);
      f4 w2=pos*pos;
      *(f4u*)(wb+k*4)=w2; vsum+=w2;
      nmask|=(unsigned int)wasm_i32x4_bitmask(gt)<<(k<<2);
    }
  }
  if(py>.015f){
    float pyh=py*.70710678f-.72f;
    for(int k=5;k<7;k++){
      f4 c=px*Vx[k]+pz*Vz[k]+pyh;
      i4 gt=(c>z4);
      f4 pos=(f4)((i4)c&gt);
      f4 w2=pos*pos;
      *(f4u*)(wb+k*4)=w2; vsum+=w2;
      nmask|=(unsigned int)wasm_i32x4_bitmask(gt)<<(k<<2);
    }
  }
  float sum=(vsum[0]+vsum[1])+(vsum[2]+vsum[3]);
  if(py>.72f){ float p=py-.72f, w2=p*p; wb[28]=w2; sum+=w2; nmask|=1u<<28; }
  else if(py<-.72f){ float p=-py-.72f, w2=p*p; wb[29]=w2; sum+=w2; nmask|=1u<<29; }
  float inv=1/(sum+1e-20f); /* they add up to 1: the filters of join make that as loud as one sound */
  int nw=0; unsigned int m=nmask;
  while(m){ int v=__builtin_ctz(m); m&=m-1; wi[nw]=v; ww[nw++]=wb[v]*inv; }
  *omask=nmask;
  return nw;
}
/* in -> out[0..B) left, out[B..2B) right; echoes and width -> shared directions of this group. half: which of two buffers to fill, alternating
   every block; the host plays the other. Returns 0 once the sound has rung out. */
API int run(int id,int group,int half,int silent,float x,float y,float z,float echo,float width,float travel){
  if(id<0||id>=NS){ memset(out,0,sizeof out); return 0; }
  Src*s=&S[id]; s->idle=silent?s->idle+1:0; if(s->idle>RING/B){ memset(out,0,sizeof out); return 0; } group&=NG-1; half&=1;
  float*rg0=rings[id][0]+RPAD,*rg1=rings[id][1]+RPAD,*rg2=rings[id][2]+RPAD;
  {
    int wr=s->wr;
    float*r0a=rg0+wr,*r1a=rg1+wr,*r2a=rg2+wr;
    float q=s->lp1, r=s->lp2;
    const f4 z4={0,0,0,0}, eps={1e-20f,1e-20f,1e-20f,1e-20f};
    const f4 s1B={0,cB,0,cB}, s2B={0,0,cB,cB2}, s1A={0,cA,0,cA}, s2A={0,0,cA,cA2};
    if(silent){
      f4 tB=eps+s1B*__builtin_shufflevector(z4,eps,0,4,0,6);
      f4 wB=tB+s2B*__builtin_shufflevector(z4,tB,0,0,5,5);
      f4 tA=eps+s1A*__builtin_shufflevector(z4,eps,0,4,0,6);
      f4 wA=tA+s2A*__builtin_shufflevector(z4,tA,0,0,5,5);
      for(int n=0;n<B;n+=4){
        *(f4u*)(r0a+n)=z4;
        f4 yB=wB+pB*q; q=yB[3]; *(f4u*)(r1a+n)=yB;
        f4 yA=wA+pA*r; r=yA[3]; *(f4u*)(r2a+n)=yA;
      }
    } else {
      const f4 kB={keepB,keepB,keepB,keepB}, kA={keepA,keepA,keepA,keepA};
      for(int n=0;n<B;n+=4){
        f4 vx=L4(in+n);
        *(f4u*)(r0a+n)=vx;
        f4 uB=vx*kB+eps;
        f4 tB=uB+s1B*__builtin_shufflevector(z4,uB,0,4,0,6);
        f4 wB=tB+s2B*__builtin_shufflevector(z4,tB,0,0,5,5);
        f4 yB=wB+pB*q; q=yB[3];
        *(f4u*)(r1a+n)=yB;
        f4 uA=vx*kA+eps;
        f4 tA=uA+s1A*__builtin_shufflevector(z4,uA,0,4,0,6);
        f4 wA=tA+s2A*__builtin_shufflevector(z4,tA,0,0,5,5);
        f4 yA=wA+pA*r; r=yA[3];
        *(f4u*)(r2a+n)=yA;
      }
    }
    s->lp1=q; s->lp2=r;
    if(wr<2*B){
      memcpy(r0a+RING,r0a,B*4); memcpy(r1a+RING,r1a,B*4); memcpy(r2a+RING,r2a,B*4);
    } else if(wr==2*B){
      memcpy(r0a+RING,r0a,16*4); memcpy(r1a+RING,r1a,16*4); memcpy(r2a+RING,r2a,16*4);
    } else if(wr==RING-B){
      memcpy(rg0-RPAD,r0a+B-RPAD,RPAD*4); memcpy(rg1-RPAD,r1a+B-RPAD,RPAD*4); memcpy(rg2-RPAD,r2a+B-RPAD,RPAD*4);
    }
  }
  /* the distance used for travel time glides, because games move things in steps and steps would warble */
  float dist=sqrtf(x*x+y*y+z*z), go=travel*dist, off=go-s->far, dt=B/fs; if(s->fresh||fabsf(off)>12){ s->far=go; s->vel=0; off=0; } else { s->vel+=dt*25*(25*off-2*s->vel); s->far+=dt*s->vel; }
  if(fabsf(off)<.002f&&fabsf(s->vel)<.01f){ s->far=go; s->vel=0; }
  if(s->glide){ float k=1-expf(-B/(.05f*fs)); int more=0; for(int j=0;j<18;j++){ float u=s->see[0][j]-s->vis[0][j]; if(fabsf(u)<.004f) s->vis[0][j]=s->see[0][j]; else { s->vis[0][j]+=u*k; more=1; } } s->ver=0; s->glide=more; }
  int slid=0; { float to=s->few?0:1; if(s->fresh) s->all=to; else if(s->all!=to){ static float k, at; if(at!=fs){ at=fs; k=B/(.08f*fs); } s->all=to>s->all?fminf(to,s->all+k):fmaxf(to,s->all-k); slid=1; s->ver=0; } } /* the corners' echoes go and come back over .08 s: in a crowd that is many times a second, and at once each was a tick */
  { float u=x-s->gx, v=y-s->gy, w=z-s->gz, m=fabsf(u)+fabsf(v)+fabsf(w); if(s->fresh||m>12||m<.0005f){ s->gx=x; s->gy=y; s->gz=z; } else { static float k, at; if(at!=fs){ at=fs; k=1-expf(-B/(EASE*fs)); } s->gx+=u*k; s->gy+=v*k; s->gz+=w*k; slid=1; } }
  float now[5]={x,y,z,echo,width}; int first=s->fresh, still=!first&&!slid&&s->ver==ver&&s->far==go&&s->vel==0&&!memcmp(now,s->p,sizeof now)&&s->still==0&&!s->held, hold=!first&&!still&&!s->held; /* where a moving sound is, and how late, is worked out every block; which filters that calls for, every other one, fading in between: five thousandths of a second is far quicker than anyone can hear a direction change */ s->held=hold; s->still=s->far!=go||slid; s->fresh=0; s->ver=ver; memcpy(s->p,now,sizeof now);
  float d=dist; if(d<1e-3f){ d=1e-3f; x=y=0; z=-1e-3f; }
  if(width<0)width=0; if(width>1)width=1; float fly=s->far/343*fs; const float base=SP+145*fs/48000;/* the echoes are played a block later than they are gathered (room), so nothing they do can come sooner than 3.2 ms from now. Up to 2.74 a sound itself went out after 1.1, and its echoes could not follow it closer than 2.1: right for a wall beside you, but the floor sends back a voice 8 m off after 1.4 ms, one 16 m off after .7 and your own step after .3. The sound now waits those 2.1 ms too */ if(fly>RING*.5f)fly=RING*.5f;
  int same_dir=!first&&s->fhver==head_ver&&x==s->fx&&y==s->fy&&z==s->fz&&width==s->fw;
  { float cl[2][T], g[2][2], t=0;
    if(!still){
      if(same_dir){
        t=s->ft; memcpy(g,s->fg,sizeof g);
      } else {
        float core=cosf(width*PI*.4f), p[3]={x,y,z}; turn(p);
        t=aim(p[0],p[1],p[2],hold?0:T,cl[0],cl[1]);
        shelf_pair(d,p[0]/d,g);
        g[0][0]*=core; g[0][1]*=core; g[1][0]*=core; g[1][1]*=core;
        if(!hold){ s->fhver=head_ver; s->fx=x; s->fy=y; s->fz=z; s->fw=width; s->ft=t; memcpy(s->fg,g,sizeof g); s->wvalid=0; }
      }
    } else {
      g[0][0]=s->sh[0][0]; g[0][1]=s->sh[0][1]; g[1][0]=s->sh[1][0]; g[1][1]=s->sh[1][1];
    }
    int hcur=s->hi, hprev=hcur^1;
#pragma clang loop unroll(disable)
    for(int c=0;c<2;c++){
      float to=still?s->dl[c]:base+fly+(c?-t:t)*.5f;
      if(first){ s->dl[c]=to; memcpy(s->sh[c],g[c],8); }
      float*v=s->h[c][hcur]; tap(rg0,s->wr,s->dl[c],to,v); s->dl[c]=to;
      if(g[c][0]!=1||g[c][1]!=1||s->sh[c][0]!=1||s->sh[c][1]!=1) apply_shelf(v,&s->shz[c],s->sh[c],g[c]);
      else s->shz[c]=0;
    }
    if(still||hold||same_dir) hearing(s->h[0][hprev],s->h[0][hcur],s->h[1][hprev],s->h[1][hcur],0,&s->c[s->ci],1,out);
    else { int nx=s->ci^1; ears(cl[0],cl[1],&s->c[nx]); hearing(s->h[0][hprev],s->h[0][hcur],s->h[1][hprev],s->h[1][hcur],&s->c[s->ci],&s->c[nx],first,out); s->ci=nx; }
    s->hi=hprev; }
  if(!still){ /* where every echo and copy is now */
    float (*bg)[B]=bus[half][group]; unsigned int um=0;
    float dn=d<.5f?.5f:d;
    static const signed char pair[18][2]={{0,-1},{1,-1},{2,-1},{3,-1},{4,-1},{5,-1},{0,2},{0,3},{1,2},{1,3},{0,5},{1,5},{2,5},{3,5},{0,4},{1,4},{2,4},{3,4}};
    static const float wdel[6]={113,197,331,263,419,157};
    static const unsigned char wax[6]={0,0,2,2,1,1};
    static const float wsg[6]={-1,1,-1,1,1,-1};
    float wc[6][3], wvi[6][3]; int has_boost=0;
    if(echo>0){
      for(int k=0;k<6;k++) for(int c=0;c<3;c++){
        float v=s->vis[k][c]; wc[k][c]=back[k][c]*v;
        if(v>1){ has_boost=1; wvi[k][c]=1/sqrtf(v); } else wvi[k][c]=1;
      }
    }
    float gw=width>0?sinf(width*PI*.4f)*.42f:0;
    int w_cached=same_dir&&s->wvalid;
    float wdir[6][3];
    if(gw>0&&!hold&&!w_cached){
      float xz=sqrtf(x*x+z*z), inv_d=1/d, inv_xz=xz>1e-12f?1/xz:0;
      float sin_az0=xz>1e-12f?x*inv_xz:0, cos_az0=xz>1e-12f?-z*inv_xz:1;
      float sin_el0=y*inv_d, cos_el0=xz*inv_d;
      float da=.75f*width, c1=cosf(da), s1=sinf(da), c2=2*c1*c1-1, s2=2*s1*c1;
      float de=.8f*width, ce=cosf(de), se=sinf(de);
      float sa[4]={sin_az0*c1+cos_az0*s1, sin_az0*c1-cos_az0*s1, sin_az0*c2+cos_az0*s2, sin_az0*c2-cos_az0*s2};
      float ca[4]={cos_az0*c1-sin_az0*s1, cos_az0*c1+sin_az0*s1, cos_az0*c2-sin_az0*s2, cos_az0*c2+sin_az0*s2};
      for(int j=0;j<4;j++){ wdir[j][0]=sa[j]*cos_el0; wdir[j][1]=sin_el0; wdir[j][2]=-ca[j]*cos_el0; }
      float se_p=sin_el0*ce+cos_el0*se, ce_p=cos_el0*ce-sin_el0*se;
      float se_m=sin_el0*ce-cos_el0*se, ce_m=cos_el0*ce+sin_el0*se;
      wdir[4][0]=sin_az0*ce_p; wdir[4][1]=se_p; wdir[4][2]=-cos_az0*ce_p;
      wdir[5][0]=sin_az0*ce_m; wdir[5][1]=se_m; wdir[5][2]=-cos_az0*ce_m;
    }
    float ex=s->gx, ey=s->gy, ez=s->gz, ed=sqrtf(ex*ex+ey*ey+ez*ez); if(ed<1e-3f){ ed=1e-3f; ex=ey=0; ez=-1e-3f; }
    int same_r=!first&&s->erver==geom_ver&&ex==s->erx&&ey==s->ery&&ez==s->erz;
    if(!same_r){
      float q[3]={cy*ex-sy*ez,ey,sy*ex+cy*ez};
      float wp[6], wp2[6], wfade[6];
      for(int k=0;k<6;k++){
        int ax=wax[k]; float sg=wsg[k], a=sg*q[ax], m=wall[k];
        wfade[k]=a>m?(a<m+.5f?1-2*(a-m):0):1;
        if(m<a+.1f) m=a+.1f;
        wp[k]=sg*(2*m-a); wp2[k]=wp[k]*wp[k];
      }
      for(int i=0;i<18;i++){ int k0=pair[i][0], k1=pair[i][1]; s->ewfade[i]=wfade[k0]*(k1>=0?wfade[k1]:1.f); }
      float q02=q[0]*q[0], q12=q[1]*q[1], q22=q[2]*q[2];
      f4 r2_v[5]={
        r2_add((f4){wp2[0],wp2[1],q02,q02},(f4){q12,q12,q12,q12},(f4){q22,q22,wp2[2],wp2[3]}),
        r2_add((f4){q02,q02,wp2[0],wp2[0]},(f4){wp2[4],wp2[5],q12,q12},(f4){q22,q22,wp2[2],wp2[3]}),
        r2_add((f4){wp2[1],wp2[1],wp2[0],wp2[1]},(f4){q12,q12,wp2[5],wp2[5]},(f4){wp2[2],wp2[3],q22,q22}),
        r2_add((f4){q02,q02,wp2[0],wp2[1]},(f4){wp2[5],wp2[5],wp2[4],wp2[4]},(f4){wp2[2],wp2[3],q22,q22}),
        r2_add((f4){q02,q02,1,1},(f4){wp2[4],wp2[4],0,0},(f4){wp2[2],wp2[3],0,0})
      };
      const f4 vd={ed,ed,ed,ed}, v200={200,200,200,200}, vatt={-.0035f,-.0035f,-.0035f,-.0035f};
      for(int i=0;i<18;i+=4){
        f4 vr=(f4)wasm_f32x4_sqrt(r2_v[i>>2]);
        *(f4u*)(s->er+i)=vr;
        f4 rd=vr-vd;
        i4 ok=(rd<v200);
        f4 ex=exp_neg_simd(rd*vatt);
        *(f4u*)(s->eair+i)=(f4)((i4)ex&ok);
      }
      s->eq[0]=q[0]; s->eq[1]=q[1]; s->eq[2]=q[2];
      memcpy(s->ewp,wp,sizeof wp);
      s->erver=geom_ver; s->erx=ex; s->ery=ey; s->erz=ez; s->evalid_mask=0;
    }
    const int most=s->all==0&&order>6?6:order; int ne_calc=most>0?most:0;
    unsigned int need_mask=ne_calc?((1u<<ne_calc)-1u):0u;
    int need_sphere=(echo>0&&ne_calc>0&&!hold&&(s->evalid_mask&need_mask)!=need_mask);
    float hq0=0,hq1=0,hq2=0, dh[6][3];
    if(need_sphere){
      const float*q=s->eq,*wp=s->ewp;
      hq0=MR[0]*q[0]+MR[1]*q[1]+MR[2]*q[2];
      hq1=MR[3]*q[0]+MR[4]*q[1]+MR[5]*q[2];
      hq2=MR[6]*q[0]+MR[7]*q[1]+MR[8]*q[2];
      for(int k=0;k<6;k++){
        int ax=wax[k]; float dp=wp[k]-q[ax];
        dh[k][0]=MR[ax]*dp; dh[k][1]=MR[3+ax]*dp; dh[k][2]=MR[6+ax]*dp;
      }
    }
    const float k_to=(1.f/343.f)*fs;
    for(int i=0;i<NE;i++){ Echo*e=&s->e[i]; float g,to,c3[3]={0},rr[3];
      unsigned char wi[MV]; float ww[MV]; unsigned int nmask=0; int nw=0, same_w=0;
      if(i<18){
        int k0=pair[i][0], k1=pair[i][1];
        float r=s->er[i];
        to=to_exact(base,fly,r,ed,k_to);
        g=i<most?echo*s->ewfade[i]*(i<6?1:s->all):0;
        if(g!=0){
          c3[0]=wc[k0][0]; c3[1]=wc[k0][1]; c3[2]=wc[k0][2];
          if(k1>=0){
            c3[0]*=wc[k1][0]; c3[1]*=wc[k1][1]; c3[2]*=wc[k1][2];
            if(has_boost){ c3[0]*=wvi[k0][0]*wvi[k1][0]; c3[1]*=wvi[k0][1]*wvi[k1][1]; c3[2]*=wvi[k0][2]*wvi[k1][2]; }
          }
          g*=dn/(r>dn?r:dn); c3[1]*=1-.0005f*(r-d); c3[2]*=s->eair[i];
          if(!hold&&!(s->evalid_mask&(1u<<i))){
            float hx=hq0+dh[k0][0], hy=hq1+dh[k0][1], hz=hq2+dh[k0][2];
            if(k1>=0){ hx+=dh[k1][0]; hy+=dh[k1][1]; hz+=dh[k1][2]; }
            float inv_r=r>1e-3f?1.f/r:1.f/sqrtf(r*r+1e-12f);
            nw=sphere_weights(hx*inv_r,hy*inv_r,hz*inv_r,wi,ww,&nmask);
            s->evalid_mask|=(1u<<i);
          } else same_w=1;
        } else same_w=1;
      } else {
        int j=i-18;
        c3[0]=c3[1]=c3[2]=1; g=(j&1)?-gw:gw; to=to_wdel(base,fly,wdel[j],fs);
        if(g!=0&&!hold&&!w_cached){
          float p0=wdir[j][0],p1=wdir[j][1],p2=wdir[j][2];
          float hx=M[0]*p0+M[1]*p1+M[2]*p2, hy=M[3]*p0+M[4]*p1+M[5]*p2, hz=M[6]*p0+M[7]*p1+M[8]*p2;
          nw=sphere_weights(hx,hy,hz,wi,ww,&nmask);
        } else same_w=1;
      }
      to-=B+deep; if(to<1)to=1; if(to>RING-2*B)to=RING-2*B;
      rr[0]=g*c3[2]; rr[1]=g*(c3[1]-c3[2]); rr[2]=g*(c3[0]-c3[1]);
      if(first) memcpy(e->r,rr,sizeof rr);
      if(g||e->r[0]||e->r[1]||e->r[2]){
        float from=(first||e->dl==0)?to:e->dl;
        if(same_w&&fabsf(to-from)<1e-4f&&!memcmp(rr,e->r,sizeof e->r)){
          e->dl=to; um|=e->vmask; mix_spread_still(rg0,rg1,rg2,s->wr,e,bg);
        } else {
          float tmp[B]; mix(rg0,rg1,rg2,s->wr,e,from,to,rr,tmp);
          if(same_w){ um|=e->vmask; spread_const(bg,tmp,e->vi,e->vw,e->nw); }
          else if(first){ um|=nmask; spread_const(bg,tmp,wi,ww,nw); }
          else if(e->vmask==nmask){ um|=nmask; spread_fade_same(bg,tmp,wi,e->vw,ww,nw); }
          else { um|=e->vmask|nmask; spread_fade(bg,tmp,e->vi,e->vw,e->nw,wi,ww,nw); }
        }
      }
      if(!same_w){ e->vmask=nmask; e->nw=nw; memcpy(e->vi,wi,nw); memcpy(e->vw,ww,nw*4); }
      memcpy(e->r,rr,sizeof rr); e->dl=to; }
    if(gw>0&&!hold&&!w_cached) s->wvalid=1;
    used_mask[half][group]|=um; }
  else {
    float (*bg)[B]=bus[half][group]; unsigned int um=0;
    for(int i=0;i<NE;i++){ Echo*e=&s->e[i]; if(!e->r[0]&&!e->r[1]&&!e->r[2]) continue; um|=e->vmask; mix_spread_still(rg0,rg1,rg2,s->wr,e,bg); }
    used_mask[half][group]|=um;
  }
  s->wr=(s->wr+B)&(RING-1); return 1;
}
/* Fused half-zero forward FFT for room(): reads bu, bv, zeros them, forms (S, D) or (bu, bv) */
static void room_fwd_sd(float*bu,float*bv,int hu,int hv,Fz*z){
  const f4 z4={0,0,0,0};
  if(hu&&hv){
    for(int q=0;q<16;q++){ int j=q*4; const Tw1*t=t1p+q;
      f4 u0=L4(bu+j), u1=L4(bu+64+j), v0=L4(bv+j), v1=L4(bv+64+j);
      *(f4u*)(bu+j)=z4; *(f4u*)(bu+64+j)=z4; *(f4u*)(bv+j)=z4; *(f4u*)(bv+64+j)=z4;
      f4 a0=u0+v0, a1=u1+v1, b0=u0-v0, b1=u1-v1;
      f4 r0=a0+a1, i0=b0+b1;
      f4 X=a0+b1, Y=b0-a1; f4 r1=X*t->u0-Y*t->u1, i1=X*t->u1+Y*t->u0;
      X=a0-a1; Y=b0-b1;    f4 r2=X*t->v0-Y*t->v1, i2=X*t->v1+Y*t->v0;
      X=a0-b1; Y=b0+a1;    f4 r3=X*t->w0-Y*t->w1, i3=X*t->w1+Y*t->w0;
      TURN(r0,r1,r2,r3) TURN(i0,i1,i2,i3)
      z->re[j]=r0; z->re[j+1]=r1; z->re[j+2]=r2; z->re[j+3]=r3;
      z->im[j]=i0; z->im[j+1]=i1; z->im[j+2]=i2; z->im[j+3]=i3;
    }
  } else if(hu){
    for(int q=0;q<16;q++){ int j=q*4; const Tw1*t=t1p+q;
      f4 a0=L4(bu+j), a1=L4(bu+64+j);
      *(f4u*)(bu+j)=z4; *(f4u*)(bu+64+j)=z4;
      f4 r0=a0+a1, i0=r0;
      f4 X=a0+a1, Y=a0-a1; f4 r1=X*t->u0-Y*t->u1, i1=X*t->u1+Y*t->u0;
      X=Y;                 f4 r2=X*t->v0-Y*t->v1, i2=X*t->v1+Y*t->v0;
      X=a0-a1; Y=r0;       f4 r3=X*t->w0-Y*t->w1, i3=X*t->w1+Y*t->w0;
      TURN(r0,r1,r2,r3) TURN(i0,i1,i2,i3)
      z->re[j]=r0; z->re[j+1]=r1; z->re[j+2]=r2; z->re[j+3]=r3;
      z->im[j]=i0; z->im[j+1]=i1; z->im[j+2]=i2; z->im[j+3]=i3;
    }
  } else {
    for(int q=0;q<16;q++){ int j=q*4; const Tw1*t=t1p+q;
      f4 a0=L4(bv+j), a1=L4(bv+64+j);
      *(f4u*)(bv+j)=z4; *(f4u*)(bv+64+j)=z4;
      f4 b0=-a0, b1=-a1;
      f4 r0=a0+a1, i0=b0+b1;
      f4 X=a0+b1, Y=b0-a1; f4 r1=X*t->u0-Y*t->u1, i1=X*t->u1+Y*t->u0;
      X=a0-a1; Y=b0-b1;    f4 r2=X*t->v0-Y*t->v1, i2=X*t->v1+Y*t->v0;
      X=a0-b1; Y=b0+a1;    f4 r3=X*t->w0-Y*t->w1, i3=X*t->w1+Y*t->w0;
      TURN(r0,r1,r2,r3) TURN(i0,i1,i2,i3)
      z->re[j]=r0; z->re[j+1]=r1; z->re[j+2]=r2; z->re[j+3]=r3;
      z->im[j]=i0; z->im[j+1]=i1; z->im[j+2]=i2; z->im[j+3]=i3;
    }
  }
  there64(z->re,z->im);
}
static void room_fwd_md(float*bu,float*bv,int hu,int hv,Fz*z){
  const f4 z4={0,0,0,0};
  for(int q=0;q<16;q++){ int j=q*4; const Tw1*t=t1p+q;
    f4 a0=z4, a1=z4, b0=z4, b1=z4;
    if(hu){ a0=L4(bu+j); a1=L4(bu+64+j); *(f4u*)(bu+j)=z4; *(f4u*)(bu+64+j)=z4; }
    if(hv){ b0=L4(bv+j); b1=L4(bv+64+j); *(f4u*)(bv+j)=z4; *(f4u*)(bv+64+j)=z4; }
    f4 r0=a0+a1, i0=b0+b1;
    f4 X=a0+b1, Y=b0-a1; f4 r1=X*t->u0-Y*t->u1, i1=X*t->u1+Y*t->u0;
    X=a0-a1; Y=b0-b1;    f4 r2=X*t->v0-Y*t->v1, i2=X*t->v1+Y*t->v0;
    X=a0-b1; Y=b0+a1;    f4 r3=X*t->w0-Y*t->w1, i3=X*t->w1+Y*t->w0;
    TURN(r0,r1,r2,r3) TURN(i0,i1,i2,i3)
    z->re[j]=r0; z->re[j+1]=r1; z->re[j+2]=r2; z->re[j+3]=r3;
    z->im[j]=i0; z->im[j+1]=i1; z->im[j+2]=i2; z->im[j+3]=i3;
  }
  there64(z->re,z->im);
}
static void full2_ola(Fz*z,float*go,float*rt){
  again64(z->re,z->im);
  for(int q=0;q<16;q++){ int j=q*4; const Tw1*t=t1p+q;
    f4 a0=z->re[j],a1=z->re[j+1],a2=z->re[j+2],a3=z->re[j+3];
    f4 b0=z->im[j],b1=z->im[j+1],b2=z->im[j+2],b3=z->im[j+3];
    TURN(a0,a1,a2,a3) TURN(b0,b1,b2,b3)
    f4 x1=a1*t->u0+b1*t->u1,y1=b1*t->u0-a1*t->u1;
    f4 x2=a2*t->v0+b2*t->v1,y2=b2*t->v0-a2*t->v1;
    f4 x3=a3*t->w0+b3*t->w1,y3=b3*t->w0-a3*t->w1;
    f4 pr=a0+x2, P1=b0+y2, m=a0-x2, M1=b0-y2, rr=x1+x3, R1=y1+y3, d=x1-x3, D1=y1-y3;
    *(f4u*)(go+j)=pr+rr+L4(rt+j);
    *(f4u*)(go+64+j)=m-D1+L4(rt+64+j);
    *(f4u*)(go+B+j)=P1+R1+L4(rt+B+j);
    *(f4u*)(go+B+64+j)=M1+d+L4(rt+B+64+j);
    *(f4u*)(rt+j)=pr-rr;
    *(f4u*)(rt+64+j)=m+D1;
    *(f4u*)(rt+B+j)=P1-R1;
    *(f4u*)(rt+B+64+j)=M1-d;
  }
}
/* once per block: the shared directions filled during the previous block -> gout[group] */
API void room(int half){ half&=1; if(face_to!=face_at){ static float k, at; if(at!=fs){ at=fs; k=1-expf(-B/(EASE*fs)); } float u=face_to-face_at; face(fabsf(u)<1e-5f?face_to:face_at+u*k); }
  if(head_to[0]!=head_at[0]||head_to[1]!=head_at[1]||head_to[2]!=head_at[2]){ static float k, at; if(at!=fs){ at=fs; k=1-expf(-B/(EASE*fs)); } for(int i=0;i<3;i++){ float u=head_to[i]-head_at[i]; head_at[i]=fabsf(u)<1e-5f?head_to[i]:head_at[i]+u*k; } hold(head_at[0],head_at[1],head_at[2]); }
  { static float k; static float at; if(at!=fs){ at=fs; k=1-expf(-B/(.05f*fs)); } for(int i=0;i<6;i++) if(wall[i]!=goal[i]){ way[i]+=(goal[i]-way[i])*k; wall[i]+=(way[i]-wall[i])*k; if(fabsf(goal[i]-wall[i])+fabsf(goal[i]-way[i])<.002f) wall[i]=way[i]=goal[i]; ver++; geom_ver++; } }
  if(room_sym){
    unsigned int gm[NG]; int any=0;
    for(int g=0;g<NG;g++){ gm[g]=used_mask[half][g]; used_mask[half][g]=0; if(gm[g]) any=1; }
    if(!any){
      memcpy(gout,rtail,sizeof gout);
      memset(rtail,0,sizeof rtail);
      return;
    }
    f4 Mr[NG][32], Mi[NG][32], Kr[NG][32], Ki[NG][32];
    float m128[NG]={0}, k128[NG]={0};
    int gon[NG]={0};
    const f4 z4={0,0,0,0};
    Fz z;
    /* 13 left-right mirror pairs: Mid-Side halves MAC ops and filter table size */
    for(int d=0;d<13;d++){
      int u=pair_dir[d][0], v=pair_dir[d][1];
      unsigned int mu=1u<<u, mv=1u<<v, mb=mu|mv;
      const Hpair4*hp=Hpair[d];
      float h128p=H128[d][0], h128m=H128[d][1];
      for(int g=0;g<NG;g++){
        unsigned int um=gm[g]&mb;
        if(!um) continue;
        room_fwd_sd(bus[half][g][u],bus[half][g][v],(um&mu)!=0,(um&mv)!=0,&z);
        m128[g]+=z.re[2][0]*h128p;
        k128[g]+=z.im[2][0]*h128m;
        if(!gon[g]){
          gon[g]=1;
          for(int j=0;j<32;j++){
            int idx=h_idx[j];
            f4 a=z.re[idx], b=z.im[idx], A=FLIP_H(z.re,j), D=FLIP_H(z.im,j);
            f4 sr=a+A, si=b-D, dr=b+D, di=A-a;
            const Hpair4*q=hp+j;
            Mr[g][j]=sr*q->pr-si*q->pi; Mi[g][j]=sr*q->pi+si*q->pr;
            Kr[g][j]=dr*q->qr-di*q->qi; Ki[g][j]=dr*q->qi+di*q->qr;
          }
        } else {
          for(int j=0;j<32;j++){
            int idx=h_idx[j];
            f4 a=z.re[idx], b=z.im[idx], A=FLIP_H(z.re,j), D=FLIP_H(z.im,j);
            f4 sr=a+A, si=b-D, dr=b+D, di=A-a;
            const Hpair4*q=hp+j;
            Mr[g][j]+=sr*q->pr-si*q->pi; Mi[g][j]+=sr*q->pi+si*q->pr;
            Kr[g][j]+=dr*q->qr-di*q->qi; Ki[g][j]+=dr*q->qi+di*q->qr;
          }
        }
      }
    }
    /* 2 median-plane pairs (0,6) and (28,29): L == R, so K == 0 */
    for(int d=13;d<15;d++){
      int u=pair_dir[d][0], v=pair_dir[d][1];
      unsigned int mu=1u<<u, mv=1u<<v, mb=mu|mv;
      const Hpair4*hp=Hpair[d];
      float h128u=H128[d][0], h128v=H128[d][1];
      for(int g=0;g<NG;g++){
        unsigned int um=gm[g]&mb;
        if(!um) continue;
        room_fwd_md(bus[half][g][u],bus[half][g][v],(um&mu)!=0,(um&mv)!=0,&z);
        m128[g]+=z.re[2][0]*h128u+z.im[2][0]*h128v;
        if(!gon[g]){
          gon[g]=1;
          for(int j=0;j<32;j++){
            int idx=h_idx[j];
            f4 a=z.re[idx], b=z.im[idx], A=FLIP_H(z.re,j), D=FLIP_H(z.im,j);
            f4 sr=a+A, si=b-D, dr=b+D, di=A-a;
            const Hpair4*q=hp+j;
            Mr[g][j]=sr*q->pr-si*q->pi+dr*q->qr-di*q->qi;
            Mi[g][j]=sr*q->pi+si*q->pr+dr*q->qi+di*q->qr;
            Kr[g][j]=z4; Ki[g][j]=z4;
          }
        } else {
          for(int j=0;j<32;j++){
            int idx=h_idx[j];
            f4 a=z.re[idx], b=z.im[idx], A=FLIP_H(z.re,j), D=FLIP_H(z.im,j);
            f4 sr=a+A, si=b-D, dr=b+D, di=A-a;
            const Hpair4*q=hp+j;
            Mr[g][j]+=sr*q->pr-si*q->pi+dr*q->qr-di*q->qi;
            Mi[g][j]+=sr*q->pi+si*q->pr+dr*q->qi+di*q->qr;
          }
        }
      }
    }
    /* Reconstruct full Fz spectrum (using 16-byte vector lane replace to avoid store-forwarding stalls) */
    for(int g=0;g<NG;g++){
      if(!gon[g]){
        memcpy(gout[g],rtail[g],sizeof gout[g]);
        memset(rtail[g],0,sizeof rtail[g]);
        continue;
      }
      float ur0[32], ui0[32];
      for(int j=0;j<32;j++){
        int idx=h_idx[j];
        f4 lr=Mr[g][j]+Kr[g][j], li=Mi[g][j]+Ki[g][j];
        f4 rr=Mr[g][j]-Kr[g][j], ri=Mi[g][j]-Ki[g][j];
        z.re[idx]=lr-ri; z.im[idx]=li+rr;
        f4 ur=lr+ri, ui=rr-li;
        ur0[j]=ur[0]; ui0[j]=ui[0];
        z.re[h_rev[j]]=__builtin_shufflevector(ur,ur,0,3,2,1);
        z.im[h_rev[j]]=__builtin_shufflevector(ui,ui,0,3,2,1);
      }
      for(int j=1;j<32;j++){
        int li=h_low[j];
        z.re[li]=(f4)wasm_f32x4_replace_lane(z.re[li],0,ur0[j]);
        z.im[li]=(f4)wasm_f32x4_replace_lane(z.im[li],0,ui0[j]);
      }
      z.re[2]=(f4)wasm_f32x4_replace_lane(z.re[2],0,m128[g]+k128[g]);
      z.im[2]=(f4)wasm_f32x4_replace_lane(z.im[2],0,m128[g]-k128[g]);
      full2_ola(&z,gout[g],rtail[g]);
    }
    return;
  }
  static Fq z,o; static f4 sr[NG][N],si[NG][N]; static float dummy[B]; int any=0, gon[NG]={0};
  const f4 z4={0,0,0,0};
  for(int p=0;p<NP;p++){
    const Pq*pq0=PQ0[p]; const Pq2*pqp=PQP[p];
    for(int g=0;g<NG;g++){
      unsigned int pm=(used_mask[half][g]>>(p*8))&0xFFu;
      if(!pm) continue; any=1;
      float*rn[4],*inw[4];
      for(int l=0;l<4;l++){
        int ve=p*8+2*l, vo=ve+1;
        rn[l]=(ve<NV&&(pm&(1u<<(2*l))))?bus[half][g][ve]:dummy;
        inw[l]=(vo<NV&&(pm&(1u<<(2*l+1))))?bus[half][g][vo]:dummy;
      }
      /* Overlap-Add: input is [bus[0..127], 0..0]. Fuse 4x4 SIMD transpose + bus zero + half-zero Stage 1 */
      f4*a=z.re,*b=z.im;
      for(int j=0;j<64;j+=4){
        f4 a00=L4(rn[0]+j),a01=L4(rn[1]+j),a02=L4(rn[2]+j),a03=L4(rn[3]+j);
        f4 a10=L4(rn[0]+64+j),a11=L4(rn[1]+64+j),a12=L4(rn[2]+64+j),a13=L4(rn[3]+64+j);
        *(f4u*)(rn[0]+j)=z4; *(f4u*)(rn[1]+j)=z4; *(f4u*)(rn[2]+j)=z4; *(f4u*)(rn[3]+j)=z4;
        *(f4u*)(rn[0]+64+j)=z4; *(f4u*)(rn[1]+64+j)=z4; *(f4u*)(rn[2]+64+j)=z4; *(f4u*)(rn[3]+64+j)=z4;
        TURN(a00,a01,a02,a03) TURN(a10,a11,a12,a13)
        f4 b00=L4(inw[0]+j),b01=L4(inw[1]+j),b02=L4(inw[2]+j),b03=L4(inw[3]+j);
        f4 b10=L4(inw[0]+64+j),b11=L4(inw[1]+64+j),b12=L4(inw[2]+64+j),b13=L4(inw[3]+64+j);
        *(f4u*)(inw[0]+j)=z4; *(f4u*)(inw[1]+j)=z4; *(f4u*)(inw[2]+j)=z4; *(f4u*)(inw[3]+j)=z4;
        *(f4u*)(inw[0]+64+j)=z4; *(f4u*)(inw[1]+64+j)=z4; *(f4u*)(inw[2]+64+j)=z4; *(f4u*)(inw[3]+64+j)=z4;
        TURN(b00,b01,b02,b03) TURN(b10,b11,b12,b13)
        f4 A0[4]={a00,a01,a02,a03},A1[4]={a10,a11,a12,a13};
        f4 B0[4]={b00,b01,b02,b03},B1[4]={b10,b11,b12,b13};
        for(int k=0;k<4;k++){
          int jj=j+k; const float*u=tw[0][jj],*v=tw[1][jj],*w=tw[2][jj];
          f4 x0=A0[k],x1=A1[k],y0=B0[k],y1=B1[k];
          a[jj]=x0+x1; b[jj]=y0+y1;
          f4 xr=x0+y1,yi=y0-x1; a[jj+64]=xr*u[0]-yi*u[1]; b[jj+64]=xr*u[1]+yi*u[0];
          xr=x0-x1; yi=y0-y1; a[jj+128]=xr*v[0]-yi*v[1]; b[jj+128]=xr*v[1]+yi*v[0];
          xr=x0-y1; yi=y0+x1; a[jj+192]=xr*w[0]-yi*w[1]; b[jj+192]=xr*w[1]+yi*w[0];
        }
      }
      used_mask[half][g]&=~(0xFFu<<(p*8));
      for(int off=0;off<N;off+=64) there64(a+off,b+off);
      f4*dr=sr[g],*di=si[g];
      if(!gon[g]){
        gon[g]=1;
        { f4 x=z.re[0],y=z.im[0]; dr[0]=x*(pq0[0].pr+pq0[0].qr)+y*(pq0[0].qi-pq0[0].pi); di[0]=x*(pq0[0].pi+pq0[0].qi)+y*(pq0[0].pr-pq0[0].qr); }
        { f4 x=z.re[2],y=z.im[2]; dr[2]=x*(pq0[1].pr+pq0[1].qr)+y*(pq0[1].qi-pq0[1].pi); di[2]=x*(pq0[1].pi+pq0[1].qi)+y*(pq0[1].pr-pq0[1].qr); }
        for(int j=0;j<N/2-1;j++){ int i=mp_a[j],m=mp_b[j]; f4 x=z.re[i],y=z.im[i],X=z.re[m],Y=z.im[m]; const Pq2*q=pqp+j;
          dr[i]=x*q->pr0-y*q->pi0+X*q->qr0+Y*q->qi0; di[i]=x*q->pi0+y*q->pr0+X*q->qi0-Y*q->qr0;
          dr[m]=X*q->pr1-Y*q->pi1+x*q->qr1+y*q->qi1; di[m]=X*q->pi1+Y*q->pr1+x*q->qi1-y*q->qr1; }
      } else {
        { f4 x=z.re[0],y=z.im[0]; dr[0]+=x*(pq0[0].pr+pq0[0].qr)+y*(pq0[0].qi-pq0[0].pi); di[0]+=x*(pq0[0].pi+pq0[0].qi)+y*(pq0[0].pr-pq0[0].qr); }
        { f4 x=z.re[2],y=z.im[2]; dr[2]+=x*(pq0[1].pr+pq0[1].qr)+y*(pq0[1].qi-pq0[1].pi); di[2]+=x*(pq0[1].pi+pq0[1].qi)+y*(pq0[1].pr-pq0[1].qr); }
        for(int j=0;j<N/2-1;j++){ int i=mp_a[j],m=mp_b[j]; f4 x=z.re[i],y=z.im[i],X=z.re[m],Y=z.im[m]; const Pq2*q=pqp+j;
          dr[i]+=x*q->pr0-y*q->pi0+X*q->qr0+Y*q->qi0; di[i]+=x*q->pi0+y*q->pr0+X*q->qi0-Y*q->qr0;
          dr[m]+=X*q->pr1-Y*q->pi1+x*q->qr1+y*q->qi1; di[m]+=X*q->pi1+Y*q->pr1+x*q->qi1-y*q->qr1; }
      }
    }
  }
  if(!any){
    memcpy(gout,rtail,sizeof gout);
    memset(rtail,0,sizeof rtail);
    return;
  }
  for(int g=0;g<NG;g++){
    if(gon[g]){
      f4*dr=sr[g],*di=si[g];
      for(int i=0;i<N;i+=4){
        f4 r0=dr[i],r1=dr[i+1],r2=dr[i+2],r3=dr[i+3]; TURN(r0,r1,r2,r3) f4 rs=(r0+r1)+(r2+r3);
        f4 m0=di[i],m1=di[i+1],m2=di[i+2],m3=di[i+3]; TURN(m0,m1,m2,m3) f4 ms=(m0+m1)+(m2+m3);
        o.re[i][g]=rs[0]; o.re[i+1][g]=rs[1]; o.re[i+2][g]=rs[2]; o.re[i+3][g]=rs[3];
        o.im[i][g]=ms[0]; o.im[i+1][g]=ms[1]; o.im[i+2][g]=ms[2]; o.im[i+3][g]=ms[3];
      }
    } else {
      for(int i=0;i<N;i++){ o.re[i][g]=0; o.im[i][g]=0; }
    }
  }
  f4*a=o.re,*b=o.im;
  for(int off=0;off<N;off+=64) again64(a+off,b+off);
  /* Final stage len=256: output [0..127] + prev tail -> gout, save [128..255] -> rtail */
  for(int j=0;j<64;j+=4){
    f4 r0[4],r1[4],r2[4],r3[4],i0[4],i1[4],i2[4],i3[4];
    for(int k=0;k<4;k++){
      int jj=j+k, k1=jj+64, k2=jj+128, k3=jj+192;
      const float*u=tw[0][jj],*v=tw[1][jj],*w=tw[2][jj];
      f4 x1=a[k1]*u[0]+b[k1]*u[1],y1=b[k1]*u[0]-a[k1]*u[1];
      f4 x2=a[k2]*v[0]+b[k2]*v[1],y2=b[k2]*v[0]-a[k2]*v[1];
      f4 x3=a[k3]*w[0]+b[k3]*w[1],y3=b[k3]*w[0]-a[k3]*w[1];
      f4 pr=a[jj]+x2,P1=b[jj]+y2,m=a[jj]-x2,M1=b[jj]-y2,rr=x1+x3,R1=y1+y3,d=x1-x3,D1=y1-y3;
      r0[k]=pr+rr; i0[k]=P1+R1; r1[k]=m-D1; i1[k]=M1+d;
      r2[k]=pr-rr; i2[k]=P1-R1; r3[k]=m+D1; i3[k]=M1-d;
    }
    TURN(r0[0],r0[1],r0[2],r0[3]) TURN(r1[0],r1[1],r1[2],r1[3])
    TURN(r2[0],r2[1],r2[2],r2[3]) TURN(r3[0],r3[1],r3[2],r3[3])
    TURN(i0[0],i0[1],i0[2],i0[3]) TURN(i1[0],i1[1],i1[2],i1[3])
    TURN(i2[0],i2[1],i2[2],i2[3]) TURN(i3[0],i3[1],i3[2],i3[3])
    for(int g=0;g<NG;g++){
      *(f4u*)(gout[g]+j)=r0[g]+L4(rtail[g]+j);
      *(f4u*)(gout[g]+64+j)=r1[g]+L4(rtail[g]+64+j);
      *(f4u*)(gout[g]+B+j)=i0[g]+L4(rtail[g]+B+j);
      *(f4u*)(gout[g]+B+64+j)=i1[g]+L4(rtail[g]+B+64+j);
      *(f4u*)(rtail[g]+j)=r2[g]; *(f4u*)(rtail[g]+64+j)=r3[g];
      *(f4u*)(rtail[g]+B+j)=i2[g]; *(f4u*)(rtail[g]+B+64+j)=i3[g];
    }
  }
}
