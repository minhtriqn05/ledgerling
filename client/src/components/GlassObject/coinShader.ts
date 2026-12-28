// The coin as WebGL draws it: a ray for every point of the canvas goes to the coin, through its glass and out to the little
// valley behind it (valley.webp). Four pieces, two of gold and two of jade glass, round outside and square inside.
// view: how far the coin is turned and tilted, the size of a point, and which of the four finer passes this is (or -1).
export const VERTEX = 'attribute vec2 a;varying vec2 at;void main(){at=a;gl_Position=vec4(a,0.,1.);}';

export const FRAGMENT = `precision highp float;varying vec2 at;uniform vec4 view;uniform sampler2D valley;
const float RR=.026,H=.335;
float ss(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
float m(vec3 p){vec2 q=abs(p.xy),h=q-H;float l=length(q),b=length(max(h,0.))+min(max(h.x,h.y),0.);
 float d=max(max(l-(1.-RR),RR-b),.0045+RR*.55-min(q.x,q.y));
 float e=max(ss(.79,.845,l),1.-ss(H+.075,H+.125,max(q.x,q.y)));
 vec2 w=vec2(d,abs(p.z)-(.052+.030*e));return min(max(w.x,w.y),0.)+length(max(w,0.))-RR;}
vec3 N(vec3 p,float e){vec2 h=vec2(e,-e);return normalize(h.xyy*m(p+h.xyy)+h.yyx*m(p+h.yyx)+h.yxy*m(p+h.yxy)+h.xxx*m(p+h.xxx));}
mat3 Q;
float L(vec3 d,vec3 c,float a,float b){return ss(a,b,dot(d,normalize(c)));}
vec3 E(vec3 d){vec3 c=mix(vec3(.010,.030,.042),vec3(.05,.14,.19),ss(-.7,.9,d.y));
 c+=vec3(1.,.95,.86)*4.2*L(d,vec3(-.42,.78,.46),.80,.93)+vec3(1.,.98,.94)*2.2*L(d,vec3(.30,.55,.78),.955,.985);
 c+=vec3(.46,.78,1.)*2.3*L(d,vec3(.93,.10,.34),.84,.97)+vec3(.24,1.,.72)*1.7*L(d,vec3(-.95,-.10,.28),.84,.97)+vec3(1.,.62,.26)*1.5*L(d,vec3(.15,-.92,.34),.80,.97);return c;}
vec3 T(vec3 d,vec2 v){vec3 w=texture2D(valley,clamp(v+d.xy*vec2(.20,.24),.01,.99)).rgb;return E(d)*.78+w*w*1.12*(.55+.75*ss(-.55,.75,d.y));}
vec3 glass(vec3 p,vec3 r,vec3 n,vec2 v,float au){
 vec3 mc=au>.5?vec3(1.,.58,.17):vec3(.10,.88,.62),ab=au>.5?vec3(.10,1.95,5.4):vec3(3.2,.36,1.15),od=vec3(0.),th=vec3(0.);
 float nv=max(-dot(r,n),0.),fr=.045+.955*pow(1.-nv,5.),gl=0.;
 vec3 ri=refract(r,n,1./1.48),q=p-n*.005;
 for(int b=0;b<4;b++){float t=.012;
  for(int i=0;i<34;i++){vec3 s=q+ri*t;float d=-m(s);if(d<.0010)break;d=max(d,.006);od+=(s.x*s.y<0.?vec3(.10,1.95,5.4):vec3(3.2,.36,1.15))*d;t+=d;}
  vec3 p2=q+ri*t,n2=-N(p2,.004),o=refract(ri,n2,1.48);
  if(dot(o,o)<.5&&b<3){ri=reflect(ri,n2);q=p2+n2*.005;continue;}
  vec3 a1=refract(ri,n2,1.462),a2=refract(ri,n2,1.480),a3=refract(ri,n2,1.498),rf=reflect(ri,n2);
  if(dot(a1,a1)<.5)a1=rf;if(dot(a2,a2)<.5)a2=rf;if(dot(a3,a3)<.5)a3=rf;
  vec3 s1=T(Q*a1,v),s2=T(Q*a2,v),s3=T(Q*a3,v);float w=au>.5?.75:0.;const vec3 gg=vec3(.3,.55,.15);
  th=vec3(mix(s1.x,1.18*dot(s1,gg),w),mix(s2.y,dot(s2,gg),w),mix(s3.z,.82*dot(s3,gg),w));
  gl=1.-abs(dot(ri,n2));gl*=gl;break;}
 vec3 A=exp(-(od*2.7+ab*(au>.5?.20:.10))),c=th*A*(1.-fr)+E(Q*reflect(r,n))*fr*.92;
 vec3 k=Q*p;float fl=ss(.75,.98,abs(n.z));
 c+=mc*(.085+.13*(1.-fl)+.12*gl)*(1.+.35*k.y);
 c+=mc*mc*.20*pow(max(0.,1.-length(k.xy-vec2(-.25,.45))),1.5);
 return c*(.74+.26*ss(-1.1,.7,k.y+.35*k.x));}
vec3 turned(vec3 p,float y,float x){float a=cos(x),b=sin(x),c=cos(y),d=sin(y);p=vec3(p.x,a*p.y+b*p.z,-b*p.y+a*p.z);return vec3(c*p.x+d*p.z,p.y,-d*p.x+c*p.z);}
void main(){vec2 s=(at+(view.w<0.?vec2(0.):(vec2(mod(view.w,2.),floor(view.w*.5))-.5)*2.2*view.z)-vec2(.054,-.018))/1.32;vec3 o=turned(vec3(0.,0.,5.2),view.x,view.y),r=turned(normalize(vec3(s*1.2,-4.)),view.x,view.y);
 float c0=cos(view.x+.55),s0=sin(view.x+.55);Q=mat3(c0,0.,s0,0.,1.,0.,-s0,0.,c0);
 float b=dot(o,r),q=dot(o,o)-b*b;gl_FragColor=vec4(0.);if(q>1.09)return;q=sqrt(1.09-q);
 float t=-b-q,e=-b+q,near=9.,tg=t;bool hit=false;
 for(int i=0;i<56;i++){float h=m(o+r*t);float k=h/(t*view.z);if(k<near){near=k;tg=t;}if(h<.0009){hit=true;tg=t;break;}t+=h*.92;if(t>e)break;}
 float al=hit?1.:clamp(1.15-near,0.,1.);if(al<=0.)return;
 vec3 p=o+r*tg,n=N(p,.0016),c=glass(p,r,n,vec2(.5+s.x*.18,.52+s.y*.30),p.x*p.y<0.?1.:0.)*1.18;
 c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);gl_FragColor=vec4(pow(c,vec3(1./2.2))*al,al);}`;
