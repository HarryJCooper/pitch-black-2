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
typedef struct { float d[2]; int from, n; } Dl;
typedef struct { float dl, w[NV], r[3]; } Echo;
typedef struct { int on, fresh, wr, idle, ver; float far, vel; int still, glide; int held; float vis[6][3], see[6][3]; float ring[3][2*RING], lp1, lp2, p[5], sh[2][2], shz[2], dl[2], c[2][T], h[2][T-1+B]; Echo e[NE]; } Src;
typedef struct { float itd[EL][AZ], h[EL][AZ][T]; } Head;
static Src S[NS]; static float sinc[SQ+1][SP];
static float V[NV][3]; static float vf[2][NV][R]; static int vd[2][NV], vlive[NG][NV]; static float bus[2][NG][NV][B], vh[NG][NV][R+64+B]; static int used[2][NG][NV];
static float fs=48000, wall[6]={3,3,3,3,1.8f,1.6f}, goal[6]={3,3,3,3,1.8f,1.6f}, way[6]={3,3,3,3,1.8f,1.6f}, back[6][3], keepA=.09f, keepB=.3f, cy=1, sy=0, M[9]={1,0,0,0,1,0,0,0,1}, headsize=1; static int ver=1, order=18;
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
  for(int n=0;n<taps;n++){ L[n]=w[0]*l[0][n]+w[1]*l[1][n]+w[2]*l[2][n]+w[3]*l[3][n]; Rr[n]=w[0]*r[0][n]+w[1]*r[1][n]+w[2]*r[2][n]+w[3]*r[3][n]; }
  return d*headsize;
}
static void shared(void){  /* filters for the 30 shared directions */
  int k=0; for(int i=0;i<12;i++,k++){ float a=i*PI/6; V[k][0]=sinf(a);V[k][1]=0;V[k][2]=-cosf(a); } for(int s=-1;s<2;s+=2) for(int i=0;i<8;i++,k++){ float a=(i+.5f)*PI/4,c=.70710678f; V[k][0]=sinf(a)*c;V[k][1]=s*c;V[k][2]=-cosf(a)*c; } V[28][1]=1;V[29][1]=-1;
  for(int v=0;v<NV;v++){ float l[T],r[T],d=aim(V[v][0],V[v][1],V[v][2]?V[v][2]:-1e-6f,T,l,r); vd[0][v]=(int)(24+d*.5f+.5f); vd[1][v]=(int)(24-d*.5f+.5f); for(int n=0;n<R;n++){ float w=n<R-16?1:.5f+.5f*cosf(PI*(n-(R-16))/16); vf[0][v][n]=l[n]*w; vf[1][v][n]=r[n]*w; } }
}
API void start(float rate,float size){ fs=rate; headsize=size; keepA=1-expf(-2*PI*500/fs); keepB=1-expf(-2*PI*2000/fs);  /* after table is filled */
  for(int i=0;i<=SQ;i++){ double s=0; for(int k=0;k<SP;k++){ double t=k-(SP/2-1)-(double)i/SQ, w=fabs(t)<SP/2.?.5+.5*cos(PI*t/(SP/2.)):0; sinc[i][k]=(fabs(t)<1e-9?1:sin(PI*.92*t)/(PI*.92*t))*w; s+=sinc[i][k]; } for(int k=0;k<SP;k++) sinc[i][k]/=s; }
  shared(); ver++; }
/* metres from the listener to each surface; how much walls and floor give back (0 = open air); treble they keep, Hz */
/* a game measures the walls a few times a second. Walking towards one, they glide between measurements, because a step of ten centimetres is a chirp in every echo.
   A big change is a different wall, which the echoes cross over to */
API float walls[24]; /* metres to each of the six surfaces, then what each gives back in bass, middle and treble (250 Hz, 1 kHz, 4 kHz): left, right, front, back, up, down */
API void set_walls(void){ for(int k=0;k<6;k++){ float w=walls[k]; goal[k]=w; if(fabsf(w-wall[k])>.6f) wall[k]=way[k]=w; for(int j=0;j<3;j++) back[k][j]=walls[6+3*k+j]; } ver++; }
/* the simple way: every side alike, and one figure for the treble they keep, Hz */
API void set_room(float left,float right,float front,float rear,float up,float down,float side,float floor,float hz){ float w[6]={left,right,front,rear,up,down}; static const float f[3]={250,1000,4000};
  for(int k=0;k<6;k++){ walls[k]=w[k]; for(int j=0;j<3;j++) walls[6+3*k+j]=(k==5?floor:side)/sqrtf(1+f[j]*f[j]/(hz*hz)); } set_walls(); }
/* what one sound sends towards each surface, bass, middle and treble in turn: left, right, front, back, up, down. 1 is as much as it sends to you.
   A doorway, or a pillar in between, leaves nothing to bounce off: 0. Somebody facing a wall sends it more than they send you */
API float sides[18];
API void src_see(int i){ if(i<0||i>=NS)return; memcpy(S[i].see,sides,sizeof sides); if(S[i].fresh) memcpy(S[i].vis,sides,sizeof sides); S[i].glide=1; }
API void set_heading(float h){ cy=cosf(h); sy=sinf(h); ver++; }          /* which way the listener faces inside the room, radians, to the right */
API void set_order(int n){ order=n<0?0:n>18?18:n; ver++; }
API void set_head(float yaw,float pitch,float roll){                      /* tracked head on top of that: right, up, tilt to the right */
  float a=cosf(yaw),b=sinf(yaw),c=cosf(pitch),d=sinf(pitch),e=cosf(roll),f=sinf(roll);
  /* columns: the head's own right, up, back axes in the listener's frame; M is the inverse (transpose) */
  float r[3]={a,0,b},bk[3]={-b,0,a}; float u[3]={0,1,0}, fb[3]={bk[0]*c-u[0]*d*1,-d,bk[2]*c}, uu[3]={bk[0]*d,c,bk[2]*d};
  for(int i=0;i<3;i++){ M[i]=r[i]*e-uu[i]*f; M[3+i]=uu[i]*e+r[i]*f; M[6+i]=fb[i]; } ver++; }
static void turn(float*p){ float x=p[0],y=p[1],z=p[2]; p[0]=M[0]*x+M[1]*y+M[2]*z; p[1]=M[3]*x+M[4]*y+M[5]*z; p[2]=M[6]*x+M[7]*y+M[8]*z; }
API int src_new(void){ for(int i=0;i<NS;i++) if(!S[i].on){ memset(&S[i],0,sizeof(Src)); S[i].on=S[i].fresh=1; for(int k=0;k<18;k++) S[i].vis[0][k]=S[i].see[0][k]=1; return i; } return -1; }
API void src_free(int i){ if(i>=0&&i<NS) S[i].on=0; }

static void shelf(float d,float lat,float g[2]){ /* lat: cosine of the angle between the sound and this ear */
  if(d>=1.2f){ g[0]=g[1]=1; return; } if(d<.15f)d=.15f; int i=0; while(i<6&&d>ND[i+1])i++; float u=(d-ND[i])/(ND[i+1]-ND[i]);
  if(lat>1)lat=1; if(lat<-1)lat=-1; float t=acosf(lat)*(12/PI); int k=(int)t; if(k>11)k=11; t-=k;
  for(int j=0;j<2;j++){ float a=NF[i][k][j]*(1-t)+NF[i][k+1][j]*t, b=NF[i+1][k][j]*(1-t)+NF[i+1][k+1][j]*t; g[j]=powf(10,(a*(1-u)+b*u)/20); }
}
/* read a ring this many samples ago, gliding; a jump too big to glide is a crossfade */
static void tap(const float*ring,int wr,float from,float to,float*o){
  const float*base=ring+RING+wr; if(fabsf(to-from)>B*.3f){ float a[B],b[B]; tap(ring,wr,from,from,a); tap(ring,wr,to,to,b); for(int n=0;n<B;n++){ float u=(n+1)/(float)B; o[n]=a[n]*(1-u)+b[n]*u; } return; }
  float st=(to-from)/B;
  if(fabsf(st)<1e-6f){ int di=(int)to; float f=(1-(to-di))*SQ; int k=(int)f; f-=k; float c[SP]; for(int j=0;j<SP;j++) c[j]=sinc[k][j]+f*(sinc[k<SQ?k+1:k][j]-sinc[k][j]); const float*p=base-di-1-(SP/2-1); for(int n=0;n<B;n++) o[n]=p[n]*c[0]+p[n+1]*c[1]+p[n+2]*c[2]+p[n+3]*c[3]+p[n+4]*c[4]+p[n+5]*c[5]+p[n+6]*c[6]+p[n+7]*c[7]; return; }
  for(int n=0;n<B;n++){ float d=from+st*(n+1); int di=(int)d; float f=(1-(d-di))*SQ; int k=(int)f; f-=k; const float*p=base+n-di-1-(SP/2-1),*a=sinc[k],*b=sinc[k<SQ?k+1:k]; float s=0; for(int j=0;j<SP;j++) s+=p[j]*(a[j]+f*(b[j]-a[j])); o[n]=s; }
}
static void tap2(const float*ring,int wr,float from,float to,float*o){ /* cheaper, for echoes, which are dull anyway */
  const float*base=ring+RING+wr; float st=(to-from)/B; int jump=fabsf(to-from)>B*.3f;
  if(jump||fabsf(st)<1e-6f){ int di=(int)to,dj=(int)from; float f=to-di,g=from-dj; const float*p=base-di,*q=base-dj; if(!jump) for(int n=0;n<B;n++) o[n]=p[n]*(1-f)+p[n-1]*f; else for(int n=0;n<B;n++){ float u=(n+1)/(float)B; o[n]=(p[n]*(1-f)+p[n-1]*f)*u+(q[n]*(1-g)+q[n-1]*g)*(1-u); } return; }
  for(int n=0;n<B;n++){ float d=from+st*(n+1); int di=(int)d; float f=d-di; const float*p=base+n-di; o[n]=p[0]*(1-f)+p[-1]*f; }
}
static void fir(const float*x,const float*c0,const float*c1,int taps,int still,float*o){
  float s[B]={0},t[B]={0};
  for(int k=0;k<taps;k+=4){ float a=c1[k],b=c1[k+1],c=c1[k+2],d=c1[k+3]; const float*q=x+taps-4-k; for(int n=0;n<B;n++) s[n]+=q[n+3]*a+q[n+2]*b+q[n+1]*c+q[n]*d; }
  if(still){ for(int n=0;n<B;n++) o[n]+=s[n]; return; }
  for(int k=0;k<taps;k+=4){ float a=c0[k],b=c0[k+1],c=c0[k+2],d=c0[k+3]; const float*q=x+taps-4-k; for(int n=0;n<B;n++) t[n]+=q[n+3]*a+q[n+2]*b+q[n+1]*c+q[n]*d; }
  for(int n=0;n<B;n++){ float u=(n+1)/(float)B; o[n]+=s[n]*u+t[n]*(1-u); }
}
/* one echo: the three rings in the shares that its walls leave */
static void mix(Src*s,Echo*e,float from,float to,const float*r,float*o){ float far=fabsf(to-from);
  if(far<1.2f||far>B*.3f){ /* a slide of under a sample a block, which is anyone walking, is a fade from how it was to how it will be: the same sound to within a hair, four samples at a time, all three rings at once. So is a jump */
    int di=(int)to,dj=(int)from; float f=to-di,g=from-dj; const float*p0=s->ring[0]+RING+s->wr,*p1=s->ring[1]+RING+s->wr,*p2=s->ring[2]+RING+s->wr,*q0=p0-dj,*q1=p1-dj,*q2=p2-dj; p0-=di;p1-=di;p2-=di;
    const float a0=r[0]*(1-f),b0=r[0]*f,a1=r[1]*(1-f),b1=r[1]*f,a2=r[2]*(1-f),b2=r[2]*f; int same=far<1e-4f&&!memcmp(r,e->r,sizeof e->r);
    if(same){ for(int n=0;n<B;n++) o[n]=p0[n]*a0+p0[n-1]*b0+p1[n]*a1+p1[n-1]*b1+p2[n]*a2+p2[n-1]*b2; return; }
    const float*k=e->r,c0=k[0]*(1-g),d0=k[0]*g,c1=k[1]*(1-g),d1=k[1]*g,c2=k[2]*(1-g),d2=k[2]*g;
    for(int n=0;n<B;n++){ float u=(n+1)*(1.f/B); float x=p0[n]*a0+p0[n-1]*b0+p1[n]*a1+p1[n-1]*b1+p2[n]*a2+p2[n-1]*b2, y=q0[n]*c0+q0[n-1]*d0+q1[n]*c1+q1[n-1]*d1+q2[n]*c2+q2[n-1]*d2; o[n]=y+(x-y)*u; } return; }
  memset(o,0,B*4); for(int j=0;j<3;j++){ float a=e->r[j],u=(r[j]-a)/B; if(a==0&&r[j]==0) continue; float t[B]; tap2(s->ring[j],s->wr,from,to,t); for(int n=0;n<B;n++) o[n]+=t[n]*(a+u*(n+1)); } }
static void put(float*ring,int wr,const float*x){ memcpy(ring+wr,x,B*4); memcpy(ring+wr+RING,x,B*4); }
/* in -> out[0..B) left, out[B..2B) right; echoes and width -> shared directions of this group. half: which of two buffers to fill, alternating
   every block; the host plays the other. Returns 0 once the sound has rung out. */
API int run(int id,int group,int half,int silent,float x,float y,float z,float echo,float width,float travel){
  memset(out,0,sizeof out); if(id<0||id>=NS) return 0; Src*s=&S[id]; s->idle=silent?s->idle+1:0; if(s->idle>RING/B) return 0; group&=NG-1; half&=1;
  static const float zero[B]; const float*x0=silent?zero:in; put(s->ring[0],s->wr,x0);
  { float a[B],b[B],q=s->lp1,r=s->lp2; for(int n=0;n<B;n++){ q+=keepB*(x0[n]-q)+1e-20f; r+=keepA*(x0[n]-r)+1e-20f; a[n]=q; b[n]=r; } s->lp1=q; s->lp2=r; put(s->ring[1],s->wr,a); put(s->ring[2],s->wr,b); }
  /* the distance used for travel time glides, because games move things in steps and steps would warble */
  float go=travel*sqrtf(x*x+y*y+z*z), off=go-s->far, dt=B/fs; if(s->fresh||fabsf(off)>12){ s->far=go; s->vel=0; off=0; } else { s->vel+=dt*25*(25*off-2*s->vel); s->far+=dt*s->vel; }
  if(fabsf(off)<.002f&&fabsf(s->vel)<.01f){ s->far=go; s->vel=0; }
  if(s->glide){ float k=1-expf(-B/(.05f*fs)); int more=0; for(int j=0;j<18;j++){ float u=s->see[0][j]-s->vis[0][j]; if(fabsf(u)<.004f) s->vis[0][j]=s->see[0][j]; else { s->vis[0][j]+=u*k; more=1; } } s->ver=0; s->glide=more; }
  float now[5]={x,y,z,echo,width}; int first=s->fresh, still=!first&&s->ver==ver&&s->far==go&&s->vel==0&&!memcmp(now,s->p,sizeof now)&&s->still==0&&!s->held, hold=!first&&!still&&!s->held; /* where a moving sound is, and how late, is worked out every block; which filters that calls for, every other one, fading in between: five thousandths of a second is far quicker than anyone can hear a direction change */ s->held=hold; s->still=s->far!=go; s->fresh=0; s->ver=ver; memcpy(s->p,now,sizeof now);
  float d=sqrtf(x*x+y*y+z*z); if(d<1e-3f){ d=1e-3f; x=y=0; z=-1e-3f; }
  if(width<0)width=0; if(width>1)width=1; float core=cosf(width*PI*.4f), fly=s->far/343*fs; const float base=SP+44*fs/48000; if(fly>RING*.5f)fly=RING*.5f;
  { float cl[2][T], g[2][2], p[3]={x,y,z}, t=0; turn(p); if(!still) t=aim(p[0],p[1],p[2],hold?0:T,cl[0],cl[1]); shelf(d,-p[0]/d,g[0]); shelf(d,p[0]/d,g[1]);
    for(int c=0;c<2;c++){ for(int j=0;j<2;j++) g[c][j]*=core; float to=still?s->dl[c]:base+fly+(c?-t:t)*.5f; if(first){ s->dl[c]=to; memcpy(s->sh[c],g[c],8); }
      float*h=s->h[c]; memmove(h,h+B,(T-1)*4); float*v=h+T-1; tap(s->ring[0],s->wr,s->dl[c],to,v); s->dl[c]=to;
      if(g[c][0]!=1||g[c][1]!=1||s->sh[c][0]!=1||s->sh[c][1]!=1){ float K=tanf(PI*1500/fs), b=(1-K)/(1+K), l=K/(1+K), q=s->shz[c]; for(int n=0;n<B;n++){ float u=(n+1)/(float)B,i=v[n],lo=l*i+q; q=l*i+b*lo; float gl=s->sh[c][0]+(g[c][0]-s->sh[c][0])*u, gh=s->sh[c][1]+(g[c][1]-s->sh[c][1])*u; v[n]=gl*lo+gh*(i-lo)+1e-20f; } s->shz[c]=q; memcpy(s->sh[c],g[c],8); } else s->shz[c]=0;
      fir(h,s->c[c],still||hold?s->c[c]:cl[c],T,still||hold||first,out+c*B); if(!still&&!hold) memcpy(s->c[c],cl[c],sizeof cl[c]); } }
  if(!still){ /* where every echo and copy is now */
    float q[3]={cy*x-sy*z,y,sy*x+cy*z}, dn=d<.5f?.5f:d;   /* into the room's frame: facing right by h turns the room left by h */
    static const signed char pair[18][2]={{0,-1},{1,-1},{2,-1},{3,-1},{4,-1},{5,-1},{0,2},{0,3},{1,2},{1,3},{0,5},{1,5},{2,5},{3,5},{0,4},{1,4},{2,4},{3,4}};
    for(int i=0;i<NE;i++){ Echo*e=&s->e[i]; float p[3],g,to,w[NV]={0},c3[3]={0},rr[3]; 
      if(i<18){ memcpy(p,q,sizeof p); g=i<order?echo:0; for(int j=0;j<3;j++) c3[j]=1; for(int j=0;j<2;j++){ int k=pair[i][j]; if(k<0)break; /* a wall between you and the sound has nothing to send back to you */ int ax=k<2?0:k<4?2:1, sg=(k==0||k==2||k==5)?-1:1; float a=sg*q[ax],m=wall[k]; if(a>m){ g*=a<m+.5f?1-2*(a-m):0; } if(m<a+.1f)m=a+.1f; p[ax]=sg*(2*m-a); for(int c=0;c<3;c++) c3[c]*=back[k][c]*s->vis[k][c]; }
        if(pair[i][1]>=0) for(int c=0;c<3;c++) if(c3[c]>0){ float a=s->vis[(int)pair[i][0]][c], b=s->vis[(int)pair[i][1]][c], m=a>b?a:b; if(m>1) c3[c]/=sqrtf(a>1?a:1)*sqrtf(b>1?b:1); } /* it left the mouth once, not twice */
        float r=sqrtf(p[0]*p[0]+p[1]*p[1]+p[2]*p[2]); g*=dn/(r>dn?r:dn); c3[1]*=1-.0005f*(r-d); c3[2]*=r-d<200?expf(-.0035f*(r-d)):0; to=base+fly+(r-d)/343*fs; float a=p[0],b=p[2]; p[0]=cy*a+sy*b; p[2]=-sy*a+cy*b; }
      else { static const float off[6][3]={{.5f,0,113},{-.5f,0,197},{1,0,331},{-1,0,263},{0,.8f,419},{0,-.8f,157}}; const float*f=off[i-18]; float az=atan2f(x,-z)+f[0]*width*1.5f, el=atan2f(y,sqrtf(x*x+z*z))+f[1]*width; p[0]=sinf(az)*cosf(el); p[1]=sinf(el); p[2]=-cosf(az)*cosf(el);
        c3[0]=c3[1]=c3[2]=1; g=width>0?sinf(width*PI*.4f)*.42f*(i&1?-1:1):0; to=base+fly+f[2]*fs/48000; }
      to-=B+24; if(to<1)to=1; if(to>RING-2*B)to=RING-2*B; /* the shared directions run a block behind and 24 samples deep */ if(g&&hold) memcpy(w,e->w,sizeof w); else if(g){ turn(p); float l=1/sqrtf(p[0]*p[0]+p[1]*p[1]+p[2]*p[2]+1e-12f), sum=0; for(int v=0;v<NV;v++){ float c=(p[0]*V[v][0]+p[1]*V[v][1]+p[2]*V[v][2])*l-.72f; if(c>0){ w[v]=c*c; sum+=w[v]*w[v]; } } sum=1/sqrtf(sum+1e-20f); for(int v=0;v<NV;v++) w[v]*=sum; }
      rr[0]=g*c3[2]; rr[1]=g*(c3[1]-c3[2]); rr[2]=g*(c3[0]-c3[1]); /* the whole sound at treble strength, plus what the middle and the bass have over it */
      if(first) memcpy(e->r,rr,sizeof rr);
      if(!g) memcpy(w,e->w,sizeof w);
      if(g||e->r[0]||e->r[1]||e->r[2]){ float tmp[B]; mix(s,e,(first||e->dl==0)?to:e->dl,to,rr,tmp); for(int v=0;v<NV;v++) if(w[v]!=0||e->w[v]!=0){ float a=first?w[v]:e->w[v], st=(w[v]-a)/B,*o=bus[half][group][v]; for(int n=0;n<B;n++) o[n]+=tmp[n]*(a+st*(n+1)); used[half][group][v]=1; } }
      memcpy(e->w,w,sizeof w); memcpy(e->r,rr,sizeof rr); e->dl=to; } }
  else for(int i=0;i<NE;i++){ Echo*e=&s->e[i]; if(!e->r[0]&&!e->r[1]&&!e->r[2]) continue; float tmp[B]; mix(s,e,e->dl,e->dl,e->r,tmp); for(int v=0;v<NV;v++) if(e->w[v]!=0){ float a=e->w[v],*o=bus[half][group][v]; for(int n=0;n<B;n++) o[n]+=tmp[n]*a; used[half][group][v]=1; } }
  s->wr=(s->wr+B)&(RING-1); return 1;
}
/* once per block: the shared directions filled during the previous block -> gout[group] */
API void room(int half){ half&=1; { static float k; static float at; if(at!=fs){ at=fs; k=1-expf(-B/(.05f*fs)); } for(int i=0;i<6;i++) if(wall[i]!=goal[i]){ way[i]+=(goal[i]-way[i])*k; wall[i]+=(way[i]-wall[i])*k; if(fabsf(goal[i]-wall[i])+fabsf(goal[i]-way[i])<.002f) wall[i]=way[i]=goal[i]; ver++; } }
  for(int g=0;g<NG;g++){ float*o=gout[g]; memset(o,0,sizeof gout[g]); for(int v=0;v<NV;v++){ if(used[half][g][v]) vlive[g][v]=3; else if(!vlive[g][v]) continue; else vlive[g][v]--;
      float*h=vh[g][v]; memmove(h,h+B,(R+64)*4); memcpy(h+R+64,bus[half][g][v],B*4); memset(bus[half][g][v],0,B*4); used[half][g][v]=0;
      for(int c=0;c<2;c++) fir(h+R+64-vd[c][v]-(R-1),0,vf[c][v],R,1,o+c*B); } }
}
