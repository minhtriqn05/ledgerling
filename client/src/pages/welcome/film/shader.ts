// The one shader of the landing page. It draws, from back to front: two pictures of the same valley at two hours, mixed; the glitter on
// the water and the morning mist, which a pointer can wipe away; a square tunnel of light behind the hole of the coin; and the
// coin itself, four L of glass, as a shape made of distances (no model to download) that bends the valley behind it.
// The green of uMap is where the water is, the red how far away a point is.

const START = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes,uImg,uPar,uC,uHalo;
uniform float uT,uMix,uFog,uZoom,uCz,uOpen,uRy,uRx,uShow,uTun,uWhite,uSweep;
uniform sampler2D uA,uB,uMap,uWipe;
const float H=.335,F=2.747,L=13.,RR=.026;
`;

// h2 counts with whole numbers: two neighbours have to get exactly the same height for the corner they share, and with fractions some
// graphics cards round it differently, which cut the mist into triangles
const NOISE = `float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){uvec2 q=uvec2(ivec2(p))*uvec2(1597334673u,3812015801u);return float((q.x^q.y)*1597334673u)/4294967295.;}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}
`;

const VALLEY = `vec2 cover(vec2 uv){float k=max(uRes.x/uImg.x,uRes.y/uImg.y);return (uv-.5)*uRes/(uImg*k*uZoom)+.5;}
vec3 world(vec2 uv){
  vec2 u=cover(uv);float d=texture(uMap,u).r;u+=uPar*(.004+(1.-d)*.016);
  vec3 c=mix(texture(uA,u).rgb,texture(uB,u).rgb,uMix);
  float w=texture(uMap,u).g,g=vn(vec2(u.x*420.,u.y*900.-uT*.8))*vn(vec2(u.x*260.+uT*.5,u.y*620.));
  c+=w*smoothstep(.40,.80,g)*.20*(.25+c);
  if(uFog>.001){float n=fbm(uv*vec2(uRes.x/uRes.y,1.)*2.1+vec2(uT*.035,-uT*.014));n=clamp((n-.2)*1.7,0.,1.);
    float m=uFog*(1.-texture(uWipe,uv).r);m=clamp(m*1.5+(d-.6)*.35*uFog,0.,1.5);c=mix(c,vec3(1.,.987,.968),smoothstep(n*.8,n*.8+.42,m));}
  return c;}
`;

// sd: how far a point is from the glass. env: the lamps of the studio the coin hangs in; one of them sweeps over it (uSweep).
const COIN_SHAPE = `float sd(vec3 p){
  vec2 q=abs(p.xy)-uOpen*.30;float l=length(q);vec2 b=q-H;
  float box=length(max(b,0.))+min(max(b.x,b.y),0.);
  float d2=max(max(l-(1.-RR),RR-box),.0045+RR*.55-min(q.x,q.y));
  float e=max(smoothstep(.79,.845,l),1.-smoothstep(H+.075,H+.125,max(q.x,q.y)));
  float dz=abs(p.z)-(.052+.030*e);
  return min(max(d2,dz),0.)+length(max(vec2(d2,dz),0.))-RR;}
vec3 nrm(vec3 p,float e){const vec2 k=vec2(1,-1);return normalize(k.xyy*sd(p+k.xyy*e)+k.yyx*sd(p+k.yyx*e)+k.yxy*sd(p+k.yxy*e)+k.xxx*sd(p+k.xxx*e));}
float soft(vec3 d,vec3 c,float a,float b){return smoothstep(a,b,dot(d,normalize(c)));}
vec3 env(vec3 d){
  vec3 c=mix(vec3(.010,.030,.042),vec3(.05,.14,.19),smoothstep(-.7,.9,d.y));
  c+=vec3(1.,.95,.86)*4.2*soft(d,vec3(-.42,.78,.46),.80,.93);
  c+=vec3(1.,.98,.94)*2.2*soft(d,vec3(.30,.55,.78),.955,.985);
  c+=vec3(.46,.78,1.)*2.3*soft(d,vec3(.93,.10,.34),.84,.97);
  c+=vec3(.24,1.,.72)*1.7*soft(d,vec3(-.95,-.10,.28),.84,.97);
  c+=vec3(1.,.62,.26)*1.5*soft(d,vec3(.15,-.92,.34),.80,.97);
  c+=vec3(1.,.97,.90)*5.*smoothstep(.085,.0,abs(d.x*.92+d.y*.38-uSweep))*smoothstep(-.2,.3,d.z);
  return c;}
`;

const TUNNEL = `vec3 tunnel(vec3 ro,vec3 rd){
  rd+=vec3(1e-5,1.3e-5,0.);
  float tx=((rd.x>0.?H:-H)-ro.x)/rd.x,ty=((rd.y>0.?H:-H)-ro.y)/rd.y;float t=min(tx,ty);float te=(-L-ro.z)/rd.z;
  float mid=pow(max(0.,-rd.z),90.);vec3 white=vec3(1.,.992,.975);
  if(te<t)return white;
  vec3 p=ro+rd*t;float s=-p.z;float u=tx<ty?p.y:p.x;float wall=tx<ty?(rd.x>0.?0.:1.):(rd.y>0.?2.:3.);
  float far=clamp(s/L,0.,1.);
  vec3 c=mix(vec3(.012,.060,.072),vec3(.36,.74,.78),pow(far,1.25));
  c*=.72+.28*smoothstep(0.,.5,abs(u/H));
  for(int k=0;k<2;k++){float N=k==0?9.:15.;float x=(u/H*.5+.5)*N;float ln=floor(x)+wall*N+float(k)*200.;float lu=fract(x)-.5;float r=h1(ln);
    float sv=s*(k==0?.42:.75)*(.6+.8*r)+r*31.+uT*(.25+.35*r);float ce=floor(sv),f=fract(sv);float on=step(k==0?.42:.55,h1(ce*7.13+ln*3.7));
    float st=on*smoothstep(0.,.10,f)*smoothstep(.62,.30,f);float core=smoothstep(.20,.04,abs(lu)),gl=exp(-abs(lu)*7.);
    float pick=h1(ln*5.1+ce);vec3 hue=pick<.42?vec3(1.,.78,.36):pick<.80?vec3(.36,1.,.78):vec3(.92,.98,1.);
    c+=st*(hue*gl*.55+mix(hue,vec3(1),.6)*core*1.1)*(k==0?1.:.55)*(1.-.45*far);}
  c=mix(c,white,smoothstep(.50,.97,far));
  return mix(c,white,clamp(mid*.65*smoothstep(-.5,-9.,ro.z)+mid*.18,0.,1.));}
`;

// The steps of the two loops are the price of a frame: 72 to find the front of the glass, 26 to find its back
const COIN = `vec3 coin(vec3 ro,vec3 rd,vec2 uv,out float hit){
  hit=0.;float B=1.05+uOpen*.45;float b=dot(ro,rd),q=dot(ro,ro)-b*b;if(q>B*B)return vec3(0);float hh=sqrt(B*B-q);float t=max(-b-hh,0.),te=-b+hh;if(te<0.)return vec3(0);
  float d=1.,near=9.,tn=t,px=2./(uRes.y*F);for(int i=0;i<72;i++){d=sd(ro+rd*t);float k=d/(t*px);if(k<near){near=k;tn=t;}if(d<.0009||t>te)break;t+=d*.92;}
  if(d>.004){if(near>1.4)return vec3(0);t=tn;hit=1.-near/1.4;}else hit=1.;
  vec3 p=ro+rd*t,n=nrm(p,.0016);vec3 rf=reflect(rd,n);float fr=.045+.955*pow(1.-max(dot(-rd,n),0.),5.);
  float gold=p.x*p.y<0.?1.:0.;vec3 tint=mix(vec3(.10,.88,.62),vec3(1.,.58,.17),gold);vec3 ab=mix(vec3(3.2,.36,1.15),vec3(.10,1.95,5.4),gold);
  vec3 ri=refract(rd,n,1./1.48);vec3 pi_=p-n*.004;float t2=.012;for(int i=0;i<26;i++){float di=-sd(pi_+ri*t2);if(di<.0012)break;t2+=max(di,.006);}
  vec3 p2=pi_+ri*t2,n2=-nrm(p2,.0075);vec3 thru=vec3(0);
  for(int k=0;k<3;k++){float io=1.462+.018*float(k);vec3 ro2=refract(ri,n2,io);if(dot(ro2,ro2)<.01)ro2=reflect(ri,n2);
    vec3 e=env(ro2);vec3 w=texture(uA,cover(uv+ro2.xy*vec2(uRes.y/uRes.x,1.)*.20)).rgb;vec3 s=e*.66+w*w*1.3;s=mix(s,vec3(dot(s,vec3(.3,.55,.15)))*vec3(1.18,1.,.82),gold*.75);thru[k]=s[k];}
  vec3 body=thru*exp(-ab*(t2*2.6+.10));float fres2=pow(1.-abs(dot(ri,n2)),2.);
  vec3 c=body*(1.-fr)+env(rf)*fr;
  float flatz=smoothstep(.75,.98,abs(n.z));c+=tint*(.085+.13*(1.-flatz)+.12*fres2)*(1.+.35*p.y);
  c+=tint*tint*.20*pow(max(0.,1.-length(p.xy-vec2(-.25,.45))),1.5);
  c*=.72+.28*smoothstep(-1.1,.7,p.y+.35*p.x);
  return c;}
vec3 tone(vec3 x){x=max(x,0.);return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
`;

const MAIN = `void main(){
  vec2 uv=gl_FragCoord.xy/uRes,p=(gl_FragCoord.xy*2.-uRes)/uRes.y;vec3 c=vec3(1);
  if(uTun<.999||uCz>-.2)c=world(uv);
  if(uShow>.001){
    float ca=cos(uRy),sa=sin(uRy),cb=cos(uRx),sb=sin(uRx);mat3 M=mat3(ca,0,sa,0,1,0,-sa,0,ca)*mat3(1,0,0,0,cb,-sb,0,sb,cb);
    vec3 ro=M*vec3(-uC,uCz),rd=M*normalize(vec3(p,-F));
    if(uCz>.3){vec2 sc=uC*F/uCz;float r=F/uCz,e=max(length(p-sc)-r*.92,0.);float ha=uShow*(1.-uTun);c+=(vec3(1.,.80,.42)*uHalo.x*exp(-e*5.)+vec3(.35,.85,.80)*uHalo.y*exp(-e*1.9))*ha;}
    bool in_=false;if(uTun>.001){if(ro.z<=0.)in_=true;else if(rd.z<0.){vec2 q=abs((ro+rd*(-ro.z/rd.z)).xy);in_=max(q.x,q.y)<H+.02;}}
    if(in_)c=mix(c,tunnel(ro,rd),uTun);
    if(uCz>-.25){float hit;vec3 k=vec3(0);float a=0.;
      k=tone(coin(ro,rd,uv,hit)*1.18);a=hit;
      k=pow(k,vec3(1./2.2));c=mix(c,k,a*uShow);}
  }
  c=mix(c,vec3(1.,.990,.972),uWhite);c+=(h2(gl_FragCoord.xy+fract(uT))-.5)/255.;o=vec4(c,1);}`;

export const FRAGMENT = START + NOISE + VALLEY + COIN_SHAPE + TUNNEL + COIN + MAIN;

export const VERTEX = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0,1);}`;
