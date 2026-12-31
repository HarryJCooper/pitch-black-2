/* what a standing person takes off a sound that passes them: the waves solved round a stiff body on a 1 cm grid.
     gcc -O3 -march=native -ffast-math -fopenmp realism/person.c -o person -lm; ./person DS DR OFF SIDE HS HR OUT.f32
   DS, DR: metres from the sound to the person and from them to you. OFF: metres they stand beside the line. SIDE: 0 facing it, 1 side on, 2 a round pillar (which has an exact answer, met within 1.3 dB at 1 and 4 kHz), -1 nobody.
   HS, HR: heights of the sound and the ear. It prints the rate. Divide by the run with nobody. */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
static double ip(const double*x,const double*y,int n,double v){if(v<=x[0])return y[0];for(int i=1;i<n;i++)if(v<=x[i])return y[i-1]+(y[i]-y[i-1])*(v-x[i-1])/(x[i]-x[i-1]);return 0;}
int main(int c,char**v){double ds=atof(v[1]),dr=atof(v[2]),off=atof(v[3]);int side=atoi(v[4]);double hs=atof(v[5]),hr=atof(v[6]),h=.01;
 const double Y[]={0,.1,.75,.95,1.1,1.35,1.44,1.5,1.52,1.62,1.72,1.75},W[]={.12,.1,.17,.18,.16,.23,.2,.065,.065,.078,.06,.01},D[]={.12,.07,.09,.13,.12,.13,.09,.07,.08,.1,.08,.01};
 int m=50,nx=(int)((ds+dr)/h)+2*m,ny=atoi(getenv("NY")?getenv("NY"):"250"),nz=300;long N=(long)nx*ny*nz;int z0=70;
 float*a=calloc(N,4),*b=calloc(N,4);unsigned char*s=calloc(N,1),*k=calloc(N,1);
#define I(x,y,z) (((long)(x)*ny+(y))*nz+(z))
 int xb=m+(int)round(ds/h),yb=ny/2;
 if(side==2)for(int x=0;x<nx;x++)for(int y=0;y<ny;y++)for(int z=0;z<nz;z++){double px=(x-xb)*h,py=(y-yb)*h;if(px*px+py*py<.0324)s[I(x,y,z)]=1;}
 else if(side>=0)for(int x=0;x<nx;x++)for(int y=0;y<ny;y++)for(int z=z0;z<z0+175;z++){double q=(z-z0+.5)*h,w=ip(Y,W,12,q),d=ip(Y,D,12,q),px=(x-xb)*h,py=(y-yb)*h;double A=side?w:d,B=side?d:w;if(px*px/A/A+py*py/B/B<1)s[I(x,y,z)]=1;}
 for(int x=1;x<nx-1;x++)for(int y=1;y<ny-1;y++)for(int z=1;z<nz-1;z++){long i=I(x,y,z);k[i]=s[i]?0:6-s[i-1]-s[i+1]-s[i-nz]-s[i+nz]-s[i-(long)ny*nz]-s[i+(long)ny*nz];}
 /* edges that soak: 40 cells, gently more and more */
 float gx[4000],gy[4000],gz[4000];
#define G(g,n) for(int i=0;i<n;i++){double e=i<40?40-i:i>=n-40?i-(n-41):0;g[i]=(float)(.12*e*e/1600);}
 G(gx,nx)G(gy,ny)G(gz,nz)
 int ys=yb+(int)round(off/h),zs=z0+(int)round(hs/h),zr=z0+(int)round(hr/h);long S=I(m,ys,zs),R=I(xb+(int)round(dr/h),ys,zr);double C=343,dt=h/C/sqrt(3.);int T=(int)(((ds+dr)+1.1)/C/dt)+60;FILE*f=fopen(v[7],"wb");long P=(long)ny*nz;float mu=(1/sqrt(3.)-1)/(1/sqrt(3.)+1);
 for(int t=0;t<T;t++){
 #pragma omp parallel for schedule(static)
  for(int x=1;x<nx-1;x++)for(int y=1;y<ny-1;y++){float gg=gx[x]+gy[y];long i=I(x,y,1);for(int z=1;z<nz-1;z++,i++){float o=a[i],sm=b[i-1]+b[i+1]+b[i-nz]+b[i+nz]+b[i-P]+b[i+P];float q=gg+gz[z];a[i]=s[i]?0:((2.f-k[i]/3.f)*b[i]-(1-q)*o+sm/3.f)/(1+q);}}
  /* Mur edges */
  for(int y=0;y<ny;y++)for(int z=0;z<nz;z++){long i=I(0,y,z),j=I(nx-1,y,z);a[i]=b[i+P]+mu*(a[i+P]-b[i]);a[j]=b[j-P]+mu*(a[j-P]-b[j]);}
  for(int x=0;x<nx;x++)for(int z=0;z<nz;z++){long i=I(x,0,z),j=I(x,ny-1,z);a[i]=b[i+nz]+mu*(a[i+nz]-b[i]);a[j]=b[j-nz]+mu*(a[j-nz]-b[j]);}
  for(int x=0;x<nx;x++)for(int y=0;y<ny;y++){long i=I(x,y,0),j=I(x,y,nz-1);a[i]=b[i+1]+mu*(a[i+1]-b[i]);a[j]=b[j-1]+mu*(a[j-1]-b[j]);}
  double u=(t-40)*dt*5000;a[S]+=(float)((1-2*M_PI*M_PI*u*u*.25)*exp(-M_PI*M_PI*u*u*.25));
  float*q=a;a=b;b=q;fwrite(&b[R],4,1,f);}
 fclose(f);printf("%g\n",1/dt);return 0;}
