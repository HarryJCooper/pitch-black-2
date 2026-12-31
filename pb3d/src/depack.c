/* Unpacks one part of a packed room file (pack-echoes.cjs), to the last bit as `depack` in world.js does, several times faster. Whole numbers only.
   Memory: `ask(bytes, frames)` makes room and says where the packed bytes go, with eight noughts after them; then `depack(bytes, frames)` gives where the samples are, or 0 if the file is damaged.
   Small enough (under 4 KB) for a browser to take in at once, so it is kept inside world.js as text (build.sh prints it) */
typedef int i32; typedef long long i64; typedef unsigned u32; typedef unsigned char u8; typedef short i16;
extern u8 __heap_base;
#define API __attribute__((visibility("default")))
static u8*in; static i16*out; static i32*A,*B; static i64 pos,end; static int cut;
API int ask(int bytes,int frames){
  u32 p=((u32)(__UINTPTR_TYPE__)&__heap_base+15)&~15u; in=(u8*)(__UINTPTR_TYPE__)p; p=(p+bytes+8+15)&~15u; out=(i16*)(__UINTPTR_TYPE__)p; p=(p+4*frames+15)&~15u; A=(i32*)(__UINTPTR_TYPE__)p; p+=4*(16384+32); B=(i32*)(__UINTPTR_TYPE__)p; p+=4*(16384+32);
  u32 have=__builtin_wasm_memory_size(0)<<16; if(p>have&&__builtin_wasm_memory_grow(0,(p-have+65535)>>16)==(__SIZE_TYPE__)-1) return 0;
  return (int)(__UINTPTR_TYPE__)in; }
static inline u32 see(void){ i64 i=pos>>3; if(i>(end>>3)) return 0; u32 k=pos&7; u32 v=(u32)in[i]<<24|(u32)in[i+1]<<16|(u32)in[i+2]<<8|in[i+3]; return k?v<<k|in[i+4]>>(8-k):v; }
static inline u32 bits(int n){ if(!n) return 0; u32 v=see()>>(32-n); pos+=n; if(pos>end) cut=1; return v; }
typedef struct { int n,shift; i32 c[32]; } F;
static void filter(F*f){ int n=f->n=bits(5); f->shift=n?bits(4):0; int w=n?bits(4)+1:0; for(int i=0;i<n;i++){ i32 v=bits(w); f->c[n-1-i]=v>=1<<(w-1)?v-(1<<w):v; } }
static u32 run(i32*x,int past,int n,const F*f,u32 e){
  const int N=f->n,shift=f->shift; const i64 half=shift?1<<(shift-1):0;
  for(int i=past;i<past+n;i++){
    int k=0; if(e>=24){ u32 v=(u32)((unsigned long long)e*7>>7); /* e*1.75/32 */ k=v?31-__builtin_clz(v):0; if(k<0)k=0; }
    u32 s=see(); int q=s?__builtin_clz(s):32; if(q>24)q=24; pos+=q<24?q+1:24;
    u32 u=q<24?((u32)q<<k)+bits(k):bits(18); i32 a=(u+1)>>1; i64 y=half; int o=i-N,j=o<0?-o:0; const i32*c=f->c,*z=x+o;
    for(;j+3<N;j+=4) y+=(i64)c[j]*z[j]+(i64)c[j+1]*z[j+1]+(i64)c[j+2]*z[j+2]+(i64)c[j+3]*z[j+3];
    for(;j<N;j++) y+=(i64)c[j]*z[j];
    x[i]=(i32)(y>>shift)+(u&1?-a:a); u32 top=(e>>1)+128; e+=((u32)a>top?top:(u32)a)-(e>>5);
  } return e; }
API int depack(int bytes,int frames){
  for(int i=0;i<8;i++) in[bytes+i]=0; if(bytes<4||in[0]!=69||in[1]!=67||in[2]!=4||in[3]>14) return 0; const int size=1<<in[3],P=32; if(size<64) return 0;
  pos=32; end=(i64)bytes*8; cut=0; u32 e=64,f=64; F a,b;
  for(int from=0;from<frames;from+=size){ int n=frames-from<size?frames-from:size; int mode=bits(2),one=bits(1); filter(&a); if(one) b=a; else filter(&b); int past=from<P?from:P;
    for(int i=0;i<past;i++){ i32 l=out[2*(from-past+i)],r=out[2*(from-past+i)+1]; A[i]=mode<2?l:mode<3?l-r:(l+r)>>1; B[i]=mode==0||mode==2?r:l-r; }
    if(bits(1)){ e=1u<<bits(5); f=1u<<bits(5); } e=run(A,past,n,&a,e); f=run(B,past,n,&b,f); if(cut) return 0;
    for(int i=0;i<n;i++){ i32 u=A[past+i],v=B[past+i],l=mode<2?u:mode<3?u+v:u+((v+1)>>1); out[2*(from+i)]=(i16)l; out[2*(from+i)+1]=(i16)(mode==0||mode==2?v:l-v); }
  } return (int)(__UINTPTR_TYPE__)out; }
