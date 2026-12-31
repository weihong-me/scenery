import {fitToken,noseCatch,pawCatch} from './ginger-moments.js';
import {perform} from './ginger-performance.js';
import {padStep,mattress} from './ginger-stride.js';
import * as T from 'three';
import {rawSurvey} from './valley.js';
import {GROUND} from './site.js';
import {weight as bodyWeight,landing} from './ginger-mass.js';
import {airShader} from './daylight.js';
import {smooth} from './ecology.js';
import {land,observe} from './ginger-discovery.js';
import {contact,reach as liftTarget} from './paw-play.js';

const {max,min,sin,cos,PI,abs}=Math;
const vs=`
attribute vec4 pigment, joints;
varying vec3 camP,camN,base,pel;
varying float kind,shadow;
#ifdef CAT
uniform mat4 bones[39];
uniform vec4 stroke,viseme,loadL,loadR,aftertouch;
uniform vec3 denLocal,seatPressure;
attribute vec4 muscle,tissue;
uniform vec4 hunt,trace;
uniform vec4 action[4];
uniform vec4 poise;
uniform vec4 flesh,tuftMotion;
attribute vec3 combAxis;
attribute vec4 anatomy;
uniform vec4 stance;
vec3 triplet(float packedValue){
 return mod(floor(packedValue/vec3(1.,256.,65536.)),256.)-128.;
}
uniform vec3 foldWeight;
varying vec3 strandDir;
uniform vec3 comb;
#ifndef WISP
attribute vec4 jawKey,earKey,padKey,cheekKey;
#else
attribute vec4 follicle;
attribute vec4 huntKey;
#endif
attribute vec4 gain;
attribute vec3 rib;
attribute vec4 tilt;
uniform vec4 flex;
uniform vec3 nappe;
#ifdef WISP
attribute vec4 rootAndBend;
attribute vec3 strand;
#define rootP rootAndBend.xyz
varying vec3 brush;
#endif
uniform vec4 face,gesture;
uniform vec3 coat;
// Breathing, resting pressure, whisker sweep and stride.
uniform vec4 soft;
#else
uniform float uTime;
#endif
mat2 turn(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
void main(){
  vec3 p=position,n=normal;
  #ifdef WISP
    p=rootP;
    float phase=fract(dot(rootP,vec3(1321.37,814.641,1732.453)));
    float h=position.y;
    float velvet=1.-smoothstep(.005,.013,length(strand));
    float bundle=sin(dot(rootP,vec3(218.,327.,191.))+2.2*sin(rootP.y*78.));
    float lift=mix(.052,.225,phase)*(.96+.14*bundle)*(1.-.68*face.w)*(1.-.5*velvet);
    float zone=smoothstep(-.15,.17,p.x);
    vec3 flow=vec3(mix(tuftMotion.z,tuftMotion.x,zone),-.23*abs(tuftMotion.z),tuftMotion.y);
    flow-=n*dot(flow,n);
    float cling=1.-.57*face.w;
    vec3 wispAxis=strand*mix(.7,1.31,phase)+length(strand)*(n*lift+(.31*(phase-.5)+.097*bundle+.067*nappe.x*phase)*cross(combAxis,n)
      +flow*(.41+.24*phase)*h*cling*smoothstep(.016,.115,p.y));
    vec3 guideBow=mod(floor(rootAndBend.w/vec3(1.,256.,65536.)),256.)-128.;
    vec3 curveOffset=guideBow/32000.;
    float fineMask=step(.5,dot(abs(guideBow),vec3(1.)));
    p+=wispAxis*h+4.*h*(1.-h)*mix(n*.00073,curveOffset*cling,fineMask)+n*.00016;
    wispAxis+=curveOffset*(4.-8.*h)*cling;
    brush=vec3(position.x,h,phase);
  #endif
  kind=joints.w;shadow=pigment.a;
  base=pow(pigment.rgb,vec3(2.2));pel=p;
  #ifdef WISP
    pel=rootP;
  #endif
  #ifdef CAT
    #ifdef WISP
      vec3 jawKey=triplet(follicle.x),cheekKey=triplet(follicle.y);
      vec3 earKey=triplet(follicle.z),padKey=triplet(follicle.w);
    #endif
    vec3 relief=triplet(anatomy.x);
    float hemi=smoothstep(-.019,.019,pel.z);
    float bear=mix(stance.x,stance.y,hemi);
    vec3 support=triplet(anatomy.y)*bear;
    vec3 slide=triplet(anatomy.z)*stance.z*(2.*hemi-1.);
    float protract=stance.w*(1.+.23*sign(pel.z)*gesture.x)+.39*viseme.y;
    p+=(support+slide+triplet(anatomy.w)*protract)/11000.;
    n+=.00094*(support+slide);
    // Four independent units per side share one sparse displacement.
    #ifndef WISP
      vec4 huntKey=vec4(jawKey.w,cheekKey.w,earKey.w,padKey.w);
    #endif
    // Skip idle corrective channels uniformly across the draw. Avoid
    // indexing a vector dynamically on the WebGL ANGLE path.
    if(any(greaterThan(hunt,vec4(.0001)))||max(trace.x,trace.y)>.0001){
      float engaged=huntKey.w<2.?(huntKey.w<1.?hunt.x:hunt.y):
        huntKey.w<4.?(huntKey.w<3.?hunt.z:hunt.w):(huntKey.w<5.?trace.x:trace.y);
      p+=huntKey.xyz*(engaged*.0001);
    }
    if(max(trace.z,trace.w)>.001){
      float pawWet=(pel.z<0.?trace.z:trace.w)*smoothstep(.072,.126,pel.x)*(1.-smoothstep(.023,.098,pel.y));
      base*=1.-.37*pawWet;
      #ifdef WISP
        p-=strand*h*pawWet*.38;
      #endif
    }
    vec4 loads=muscle.w<4.?loadL:loadR;
    float load=loads[int(muscle.w)&3];
    int channel=int(tissue.w);
    float pull=action[channel>>2][channel&3];
    vec3 grainAxis=combAxis;
    // Baked from the loaded pose. Fur and skin share the same root and
    // the same supporting limb, even at the transition between LODs.
    float crease=pel.x<0.?foldWeight.z:(pel.z<0.?foldWeight.x:foldWeight.y);
    p+=relief*(crease/7400.);
    p+=tissue.xyz*(pull/6400.);
    n+=tissue.xyz*(pull*.00084);
    p+=muscle.xyz*(load/12000.)+cheekKey.xyz*(viseme.y/5950.);
    n+=load*muscle.xyz*.00083;
      float flexToe=pel.z>0.?loadR.w:loadL.w;
      p+=(jawKey.xyz*viseme.x+earKey.xyz*viseme.z+padKey.xyz*viseme.w*(1.-flexToe*.48))/5950.;
    #ifndef WISP
      if(kind==11.||kind==13.){
        // Uncover the lining early, then open downwards at jaw speed.
        float reveal=smoothstep(.02,.5,viseme.x);
        p.x+=(reveal-viseme.x)*jawKey.x/5950.-.012*(1.-reveal);
      }
    #endif
    // Press into the soft coat in bind space. Hair roots follow the skin,
    // while the tips fan away from the finger and brush along its path.
    if(stroke.w+aftertouch.w>.0005&&(kind<1.5||kind==8.)){
      vec3 delta=pel-stroke.xyz;
      float edge=length(delta);
      float strength=(1.-smoothstep(.009,.081,edge))*stroke.w;
      float back=(1.-smoothstep(.014,.082,length(pel-aftertouch.xyz)))*aftertouch.w;
      float safe=1.-(1.-smoothstep(.018,.034,length(vec3(pel.x-.309,pel.y-.355,abs(pel.z)-.042))));
      safe*=smoothstep(.028,.097,pel.y);
      strength*=safe;back*=safe;
      vec3 sweep=comb-n*dot(n,comb);
      float against=max(0.,-dot(comb,combAxis));
      float shoulder=strength+.52*back;
      grainAxis+=sweep*shoulder*.74;
      // Depress the point of contact. Displaced down rises at the rim
      // and slowly settles behind the finger. Guide roots move with skin.
      float roll=max(0.,1.-abs(edge-.056)*49.)*stroke.w*safe;
      p+=.0054*shoulder*sweep+n*(.0019*roll-.0083*strength-.0019*back);
      n-=strength*(delta*4.1+.19*sweep);
      #ifdef WISP
        p+=h*h*(shoulder*.008*sweep+.084*strength*delta+
                 n*(.005*against*back-.004*strength));
      #endif
    }
    float blink=clamp(face.x+sign(p.z)*gesture.z,0.,1.);
    if(kind==2.||kind==6.||kind==10.){
      p.y+=.106*(pel.y-.355)*(1.-smoothstep(.009,.021,abs(pel.y-.355)))*(1.-blink);
    }
    if(kind==12.){
      // The pads flatten radially under touch. Keep their keratin rim.
      float squeeze=(p.z<0.?loadL.w:loadR.w)*smoothstep(.11,.17,p.x);
      p.y+=.00185*squeeze;
      p.z+=(p.z-sign(p.z)*.074)*.054*squeeze;
    }
    if(kind<1.5){
      float flank=(1.-smoothstep(.05,.185,abs(p.x+.038)))*(1.-smoothstep(.106,.236,p.y));
      float apron=flank*smoothstep(.056,.112,p.y);
      float hip=(1.-smoothstep(.043,.13,abs(p.x+.137)))*smoothstep(.079,.164,p.y)*(1.-smoothstep(.211,.32,p.y));
      p.x+=.017*apron*flesh.z;
      p.y-=.008*apron*abs(flesh.z)+.004*hip*flesh.y;
      p.z+=.018*apron*flesh.w+.009*hip*clamp(p.z*23.,-1.,1.)*flesh.y;
      n.x+=.075*apron*flesh.z;
      n.z+=.083*apron*flesh.w;
      float mass=flank*clamp(.69*soft.y+.23*poise.w+.18*soft.w,0.,1.);
      p.z+=p.z*.098*mass;
      p.y-=mass*(.0067+.0025*soft.x);
      // Squash only the side that meets the finger. Move the vibrissal root too.
      float cheekZone=smoothstep(.218,.289,p.x)*(1.-smoothstep(.31,.353,p.y))*smoothstep(.017,.06,abs(p.z));
      p.z-=sign(p.z)*.0066*cheekZone*max(0.,poise.x*(p.z>0.?loadR.x:loadL.x));
    }
    float dx=abs(p.z)-.042;
    if(kind==6.||kind==2.||kind==10.){
      if(kind==6.)base=mix(base,vec3(.39,.205,.093),.23*blink+.23*(1.-step(.355,p.y)));
      float seam=.355+.113*dx;
      float radius=min(1.,abs(dx)*56.818);
      float arc=sqrt(max(.0,1.-radius*radius))*(1.-.14*radius);
      float upper=step(seam,p.y);
      if(kind!=2.){
        float rim=abs(p.y-seam)-arc*mix(.01065,.01115,upper);
        float move=blink*(1.-.53*smoothstep(.001,.010,rim));
        p.y+=mix(.00995,-.01185,upper)*move*arc;
        // The lid travels over the convex cornea. Keep the waterline on
        // its leading edge instead of stretching the pupil shut.
        p.x+=.00625*(2.-move)*move*arc*arc;
      }else{
        // Recess the globe only at closure. The lid also masks the
        // covered part below to avoid a dark slit between the lids.
        p.x-=.004*smoothstep(.73,.98,blink);
        // Smooth optical surface with no triangle highlights at the pole.
        n=normalize(vec3(1.,(p.y-seam)*67.,sign(p.z)*(.165+49.*dx)));
      }
    }else if(kind==9.){
      p.x+=.021*gesture.w-.006*(1.-max(gesture.w,viseme.x));
      p.y-=.009*gesture.w;
    }else if(kind==5.){
      float end=smoothstep(.044,.13,abs(p.z));
      p.x+=end*.019*soft.z;
      if(abs(p.z)<.036&&p.x>.334&&p.y<.336){
        float corner=smoothstep(.008,.027,abs(p.z));
        p.y+=corner*(.001+.0029*viseme.y-.002*viseme.x);
      }
      p.y+=end*(.005*soft.x-.008*blink);
    }else if(kind<1.5){
      float driver=flex[int(gain.w)];
      p+=(gain.xyz*driver+rib*soft.x)/8192.;
      n+=tilt.xyz*(driver/645.);
      // Roll the apron of fur over the flanks as weight shifts.
      float flank=(1.-smoothstep(.11,.22,abs(p.x)))*smoothstep(.068,.171,p.y)*(1.-smoothstep(.24,.33,p.y));
      p.z+=flank*(clamp(p.z*26.,-1.,1.)*(.001*soft.x+.0085*soft.y)+.0065*soft.w);
      p.y+=flank*.0035*soft.x;
      // Local compression under the cheek pads as the eyelids close.
      float cheek=smoothstep(.202,.304,p.x)*(1.-smoothstep(.344,.36,p.y))*smoothstep(.298,.328,p.y);
      p.y+=cheek*(.002*blink+.0014*nappe.z);
      p.z+=cheek*sign(p.z)*.0016*blink;
      if(p.x>.245&&p.y<.344){
        float muzzle=smoothstep(.245,.32,p.x)*(1.-smoothstep(.322,.344,p.y));
        p.z+=muzzle*sign(p.z)*.0024*soft.z;
      }
    }
    if(kind<1.5||kind==6.||kind==8.){
      float white=smoothstep(.203,.49,base.b);
      base*=mix(coat,vec3(1.),white);
      if(kind==1.)p+=normal*(.00037*face.z-.0006*face.w);
    }
    mat4 pose=bones[int(joints.x)]*(1.-joints.z/255.)+bones[int(joints.y)]*(joints.z/255.);
    float rootWeight=(tilt.w<0.?tilt.w+256.:tilt.w)/255.;
    pose=pose*(1.-rootWeight)+bones[0]*rootWeight;
    // Blend the forelimb through the sliding blade under the ruff.
    if(pel.x>.042&&pel.y>.085&&pel.y<.221&&kind<1.5){
      float shoulderWeight=.31*smoothstep(.092,.162,pel.y)*(1.-smoothstep(.16,.22,pel.y))
        *smoothstep(.034,.086,abs(pel.z))*smoothstep(.042,.091,pel.x)*(1.-smoothstep(.166,.217,pel.x));
      pose=pose*(1.-shoulderWeight)+bones[pel.z<0.?37:38]*shoulderWeight;
    }
    vec4 body=pose*vec4(p,1.);
    // A resting belly and tail spread over the paving. Keep the toes
    // exactly where the solver planted them.
    // Relax the coat outwards at the load-bearing flank, and keep the
    // hairline within a few millimetres of the compressed skin.
    if(poise.w>.001&&body.y<.062){
      float softness=1.-smoothstep(.001,.062,body.y);
      body.z+=.012*poise.w*softness*clamp(body.z*8.,-1.,1.);
      n.y+=.12*poise.w*softness;
    }
    if(poise.w>.0&&body.y<.054)body.y-=.009*poise.w*(1.-smoothstep(.018,.054,body.y));
    if(pel.y>.076&&body.y<.028){
      float compress=.028-body.y;
      body.z+=clamp(body.z*32.,-1.,1.)*min(.014,compress*.29);
      body.y=.028*exp(-compress*(35.7143+poise.w*16.));
    }
    if(pel.y<=.076)body.y=max(.0002,body.y-.005*(1.-smoothstep(.006,.032,body.y)));
    // Fit both skin and guard hairs through the doorway in world axes.
    // Compress the outer coat before the rigid slats, including the tail.
    if(denLocal.z>.0){
      vec3 delta=mat3(modelMatrix)*body.xyz-vec3(denLocal.x,0.,denLocal.y);
      float bound=denLocal.z*(1.-smoothstep(.224,.33,delta.x));
      float cushion=(1.-smoothstep(.231,.252,delta.x))*(1.-smoothstep(.27,.319,abs(delta.z)));
      vec3 dx=delta.x-vec3(.04,-.13,-.30);
      float pressed=.0063*dot(seatPressure,exp(-42.*dx*dx-33.*delta.z*delta.z));
      body.y+=denLocal.z*cushion*max(.0,.023-pressed-body.y);
      // Fold only the ear tips that reach the lintel during a head turn.
      float eave=(1.-smoothstep(.09,.17,abs(delta.x-.21)))*denLocal.z;
      float fold=max(.0,body.y-.383);
      body.y-=eave*(fold-.034*(1.-exp(-fold/.034)));
      vec2 edge=vec2(-delta.x-.351,abs(delta.z)-.208);
      vec2 pressure=max(edge,vec2(.0));
      pressure-=.076*(1.-exp(-pressure/.076));
      body.xyz+=vec3(pressure.x,0.,-sign(delta.z)*pressure.y)*mat3(modelMatrix)*bound;
    }
    vec4 w=modelMatrix*body;
    camN=mat3(modelMatrix)*mat3(pose)*n;
    strandDir=mat3(modelMatrix)*mat3(pose)*grainAxis;
    #ifdef WISP
      vec3 unit=normalize(mat3(modelMatrix)*mat3(pose)*wispAxis);
      vec3 view=normalize(cameraPosition-w.xyz);
      vec3 side=cross(view,unit);
      float width=mix(.00020,.00057,phase)*(1.-.65*face.w)*(1.-.31*velvet);
      w.xyz+=side*inversesqrt(max(.0001,dot(side,side)))*position.x*width*(1.-.94*h);
      w.xyz+=camN*nappe.x*h*h*length(strand)*(.027+.052*phase)*cling;
    #endif
  #else
    vec3 anim=instanceColor;
    if(joints.x>=3.){
      float side=sign(p.z);
      float primary=smoothstep(.12,.49,abs(p.z));
      float u=anim.x-1.3*primary-.32*smoothstep(.46,.92,abs(p.z));
      float flap=side*(.13+anim.y*(sin(u)*.74-.11*primary*cos(2.*u)));
      p.y+=.018*primary*sin(u+.52)*(1.-smoothstep(-.16,.1,p.x))*anim.y;
      vec2 pivot=vec2(.136,.09*side);
      p.yz=turn(flap)*(p.yz-pivot)+pivot;
      n.yz=turn(flap)*n.yz;
      p.x+=.062*primary*anim.y*cos(u);
    }else if(joints.y>=1.){
      float ratio=clamp(joints.x+joints.z/255.,0.,1.);
      vec2 pivot=vec2(.125,.132);
      p.xy=turn(anim.z*ratio)*(p.xy-pivot)+pivot;
      n.xy=turn(anim.z*ratio)*n.xy;
      float swivel=.16*sin(anim.x*.43)*max(0.,joints.x-1.+joints.z/255.);
      p.xz=turn(swivel)*(p.xz-vec2(.181,0.))+vec2(.181,0.);
      n.xz=turn(swivel)*n.xz;
    }
    if(anim.y<0.)base*=mix(vec3(1.),vec3(1.48,1.55,1.16),-anim.y);
    vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);
    camN=mat3(modelMatrix)*mat3(instanceMatrix)*n;
  #endif
  camP=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const fs=`
varying vec3 camP,camN,base,pel;
varying float kind,shadow;
uniform vec3 sunDir,burstColor,holidayLight;
uniform float uNight,daylightGain,flash,wet;
uniform vec4 face,gesture;
${airShader}
float ripple(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec4 a=fract(sin(dot(i,vec2(47.28,28.17))+vec4(0.,47.28,28.17,75.45))*793.43);
 return mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y);
}
#ifdef CAT
uniform float skyMode,underEaves;
uniform vec4 ocular;
uniform sampler2D furGrain;
uniform vec2 carShade;
varying vec3 strandDir;
uniform samplerCube uSky;
uniform vec3 nappe;
#ifdef WISP
varying vec3 brush;
#endif
float thread(vec2 uv){
  vec3 f=texture2D(furGrain,uv).rgb-.5;
  return f.x+.61*f.y+.37*f.z;
}
float fibres(vec2 q){
  q*=vec2(158.,960.);
  q.y+=.85*sin(.65*q.x)+.53*sin(.41*q.x+q.y*.154);
  float pixel=max(length(dFdx(q)),length(dFdy(q)));
  return (ripple(q)-.5)*(1.-smoothstep(.42,2.73,pixel))+
    (ripple(q*vec2(.47,.36))-.5)*.59*(1.-smoothstep(1.29,5.74,pixel));
}
#endif
void main(){
 vec3 n=normalize(camN),v=normalize(cameraPosition-camP);
 if(dot(v,n)<0.)n=-n;
 float d=daylightGain*cloudGap(camP)*mountainSun(camP,n);
 #ifdef CAT
   d*=(1.-.84*underEaves)*(1.-.81*carShade.x);
 #endif
 vec3 sky=diffuseSky(n)*shadow+uNight*(vec3(.105,.112,.135)+.32*holidayLight);
 float nl=dot(n,sunDir),rim=pow(1.-clamp(dot(n,v),.001,1.),3.);
 float g=pow(max(0.,dot(n,normalize(v+sunDir))),32.);
 vec3 color=base,film=vec3(0.);
 #ifdef WISP
   // Filter a central strand and two fine neighbours analytically. The
   // edge is independent of temporal AA and uses the opaque depth buffer.
   float h=brush.y;
   float q=brush.x+.15*sin(h*5.+brush.z*15.)+.105*brush.z*h*sin(17.*h+brush.z*66.);
   float aa=clamp(fwidth(q),.04,2.);
   float offset=fract(brush.z*47.23);
   float comb=exp(-abs(q)*(5.+3.*offset))+
     (.16+.6*offset)*exp(-abs(q-.29-.44*offset+.33*h)*9.)+
     (.73-.62*offset)*exp(-abs(q+.78-.5*offset-.24*h)*10.);
   float strands=mix(comb,.215, smoothstep(.29,1.1,aa));
   float alpha=nappe.y*strands*(1.-smoothstep(.58,1.,abs(brush.x)))*
      smoothstep(.013,.21,h)*(1.-smoothstep(.68,1.,h))*(.80+1.26*rim);
   vec3 fiber=(color*mix(.84,1.31,h)*(.87+.245*offset)+.006)*(sky+d*beam*(.23+max(0.,nl)*.77)+flash*burstColor*.66);
   vec3 tangent=strandDir*inversesqrt(max(dot(strandDir,strandDir),.00001));
   float glint=1.-abs(dot(tangent,normalize(v+sunDir))-.095);
   fiber+=beam*d*pow(max(0.,glint),5.)*(.031+.041*face.w)*(.27+.73*h)*(.22+rim);
   fiber*=mix(.56,1.04,smoothstep(.0,.61,h))*(1.-.21*face.w);
   fiber+=(.247*color+.015)*rim*(skyFill+beam*d*max(.0,-nl));
   // Indirect light and back-scatter are both blocked by the paving.
   fiber*=.26+.74*smoothstep(.016,.121,camP.y);
   gl_FragColor=vec4(fiber,min(.93,alpha));
   return;
 #endif
 float shine=.019,coat=.0;
 #ifdef CAT
   float hair=1.-step(1.5,kind);
   if(hair>.0){
     // The grain is fixed in rest space. Change the direction on the
     // shins and part at the cheeks without a seam down the chest.
     float cheek=sqrt(pel.z*pel.z+.00017);
     // Crossfade the sampled fibres. Interpolating their coordinates
     // pinches the grain into concentric rings at the throat.
     float breast=smoothstep(.055,.159,pel.x)*(1.-smoothstep(.248,.325,pel.y));
     float legs=1.-smoothstep(.127,.195,pel.y);
     float down=max(breast,legs);
     float head=smoothstep(.157,.239,pel.x)*smoothstep(.285,.349,pel.y);
     vec2 coatUV=vec2(pel.x+.33*pel.z,pel.y-.28*pel.x+.34*cheek+.008*sin(28.*pel.x+pel.z*4.));
     // Cross the front and oblique directions at the throat. The long axis
     // is along the hair shaft; pigment stays locked to the skin.
     float grain=ripple((pel.yz+vec2(.7,.22)*pel.x)*211.)-.5;
     float part=smoothstep(.002,.061,cheek);
     vec2 ruff=vec2(pel.y+.28*pel.x-.34*cheek,pel.z*(.86+.33*pel.y)+.14*pel.x+.007*sin(25.*pel.y+17.*pel.z)+.00145*grain);
     vec2 neckFlow=vec2(pel.x+.52*pel.y+.17*cheek,.49*pel.x-.8*pel.y+.39*cheek+.0011*grain);
     float flank=fibres(coatUV);
     float chest=mix(fibres(ruff),fibres(neckFlow),.11+part*.44+.18*grain);
     // The forehead comb runs back from the nose and parts over
     // each brow. A shorter secondary direction breaks up cheek bands.
     float cheekHair=fibres(vec2(cheek-.36*pel.x,pel.y+.37*cheek-.012*cos(33.*pel.x)+.002*sin(75.*pel.z)));
     float brow=fibres(vec2(pel.y-.39*pel.x,pel.z*(1.42-3.9*(pel.y-.316))+.002*sin(pel.y*55.)+.09*pel.x));
     float crown=smoothstep(.337,.403,pel.y+.023*cos(34.*pel.z));
     float micro=mix(mix(flank,chest,down),mix(cheekHair,brow,crown),head);
     vec2 flankUV=coatUV+vec2(.31*pel.z,.004*sin(pel.x*71.+pel.z*33.));
     vec2 cheekUV=vec2(cheek-.39*pel.x,pel.y+.24*cheek-.003*cos(38.*pel.x)+.00088*grain);
     float wisps=mix(mix(thread(flankUV*vec2(2.3,5.)),thread(ruff*vec2(2.6,5.6)),down),
        mix(thread(cheekUV*vec2(3.7,6.4)),thread(vec2(pel.y-.3*pel.x,pel.z*(1.4-3.8*(pel.y-.316)))*vec2(3.,6.)),crown),head);
     float streak=thread(vec2(.64*pel.y+.23*pel.z,.87*pel.z+.19*pel.x+.007*sin(44.*pel.y))*vec2(1.8,2.45));
     float shortCoat=breast*(1.-smoothstep(.323,.37,pel.y));
     micro=mix(.63*micro+.78*wisps+.16*streak,
       .41*micro+.58*wisps+.22*thread(neckFlow*vec2(3.5,6.2))+.105*grain,shortCoat);
     vec3 fold=pel-vec3(.302,.353,sign(pel.z)*.042);
     float socket=exp(-dot(fold*vec3(38.,69.,48.),fold*vec3(38.,69.,48.)));
     color*=1.-.14*socket;
     color=mix(color,vec3(.66,.40,.175),.36*socket*(1.-smoothstep(.342,.349,pel.y)));
     float groove=exp(-abs(pel.z)*910.)*smoothstep(.332,.34,pel.x)*smoothstep(.309,.318,pel.y)*(1.-smoothstep(.332,.338,pel.y));
     // Occluded crease follows the paired whisker pads. Fade it out before
     // reaching the lower jaw and break up the lip with short down.
     float muzzleZone=smoothstep(.307,.334,pel.x)*(1.-smoothstep(.024,.039,cheek));
     float seam=.3117-.0055*smoothstep(.0,.014,cheek)+.0033*smoothstep(.014,.031,cheek);
     float lip=muzzleZone*(1.-smoothstep(.00021,.00173,abs(pel.y-seam-.00043*grain)));
     float divide=exp(-abs(pel.z+.00033*grain)*471.)*muzzleZone*smoothstep(.305,.314,pel.y)*(1.-smoothstep(.327,.335,pel.y));
     color*=1.-(.36+.12*grain)*lip-.21*divide-.06*groove;
     float freckles=ripple(vec2(pel.y+.22*cheek,pel.z-.14*pel.y)*340.);
     color*=1.-.16*smoothstep(.78,.98,freckles)*muzzleZone*smoothstep(.009,.019,cheek);
     // Small, offset streaks split the warm outer coat into separate locks.
     float shortFur=smoothstep(.23,.301,pel.x)*smoothstep(.239,.279,pel.y);
     float tufts=thread(vec2(pel.y*.85+pel.x*.59,cheek-.26*pel.x+.18*pel.y+.0011*grain)*vec2(2.9,10.2));
     float taper=1.-smoothstep(.00052,.0031,length(fwidth(pel)));
     color*=1.+.046*grain+taper*(.16*tufts+.097*shortFur*wisps);
     float maskM=smoothstep(.216,.277,pel.x)*smoothstep(.361,.387,pel.y)*(1.-smoothstep(.052,.069,cheek));
     float browLine=.386+.014*smoothstep(.0,.021,cheek)-.011*smoothstep(.018,.037,cheek);
     float bar=abs(pel.y-browLine+.0015*micro-.24*(pel.x-.286));
     color*=1.-maskM*(.32+.17*tufts)*(1.-smoothstep(.001,.0056,bar));
     color+=vec3(.058,.038,.019)*shortFur*socket;
     // Broken locks separate the coarse markings from the undercoat.
     vec2 whorl=vec2(pel.y+.4*pel.x+.24*sin(pel.z*11.),pel.z+.003*sin(pel.y*81.+pel.x*71.));
     float fluff=fibres(whorl*vec2(.52,.72));
     micro=mix(micro,fluff,.095*breast*(1.-head));
     float lock=ripple(vec2(pel.y+.21*pel.x,pel.z+pel.x-.34*pel.y)*111.)-.5;
     float silk=ripple(vec2(pel.x*.69+pel.y,pel.z+.36*pel.x)*519.)-.5;
     // Break up uninterrupted comb lines with short, cross-oriented locks.
     float parting=1.-smoothstep(.39,.92,abs(cheek-.058)*14.);
     float seal=length(fwidth(pel));
     float breakup=ripple(vec2(pel.z+pel.x*.57,pel.y-.51*pel.x)*188.);
     micro*=.61+.46*breakup;
     // Pigment spreads across the wrist independently of skin weights.
     float pastern=(1.-smoothstep(.034,.071,abs(abs(pel.x)-.153)))*
       (1.-smoothstep(.026,.055,abs(cheek-.074)));
     float border=pel.y+.016*lock+.014*micro+.006*sin(94.*pel.z+116.*pel.x);
     float cuff=pastern*(1.-smoothstep(.05,.135,border));
     color=mix(color,vec3(.94,.75,.576)*(.9+.16*breakup),.32*cuff);
     color=mix(color,vec3(.72,.33,.107),.18*pastern*smoothstep(.033,.079,border)*(1.-smoothstep(.088,.151,border)));
     color*=1.+.58*micro+.134*lock*(1.-smoothstep(.003,.014,length(fwidth(pel))))+
       .196*silk*(1.-smoothstep(.0007,.0035,seal));
     // A longitudinal sheen follows the authored grooming field instead
     // of the coarse surface normal. Stretch the lobe across the strand.
     vec3 T=normalize(strandDir+vec3(.0001));
     float elev=dot(T,normalize(v+sunDir+vec3(.0001)));
     float longitudinal=exp(-31.*(elev-.1)*(elev-.1))*(.93+.31*wisps);
     film+=color*beam*d*pow(max(0.,dot(-v,sunDir)),2.)*rim*(.42+.22*wisps);
     float grazing=sqrt(max(.0,1.-pow(abs(dot(T,v)),2.)));
     film+=grazing*longitudinal*(.092*beam*d*(.48+.52*nl)+.025*sky)*(.24+.76*color)*shadow;
     // Broad, grazing, warm scattering instead of a plastic clear coat.
     float sunRim=pow(max(.0,dot(v,-sunDir)),3.)*rim;
     film+=color*beam*d*(.41*sunRim+.056*rim)*(1.-face.w*.58);
     float ruffAO=(1.-smoothstep(.23,.293,pel.y))*smoothstep(.105,.201,pel.x);
     color*=1.-.32*ruffAO;
     float underside=(1.-smoothstep(.226,.314,pel.y))*smoothstep(.1,.2,pel.x);
     color*=1.-.16*underside*parting;
     float wetClump=smoothstep(.13,.74,breakup)*(1.-smoothstep(.003,.011,seal));
     color*=1.-face.w*.14*wetClump;
     // Self-occlusion under the muzzle and inside the ruff.
     vec3 crease=(pel-vec3(.266,.277,0.))*vec3(17.,48.,10.);
     color*=1.-.33*exp(-dot(crease,crease));
     float warmEdge=max(0.,dot(T,normalize(sunDir-v+vec3(.001))));
     film+=.11*color*beam*d*rim*warmEdge;
     color*=1.-.27*face.w;
     coat=.072+rim*.44*(1.-.57*face.w);
     shine=.008+.053*face.w;
   }
   if(kind>1.7&&kind<2.4){
     float side=sign(pel.z),dx=abs(pel.z)-.042;
     vec2 eye=vec2(dx/.0176,(pel.y-.355-.113*dx)/.0128);
     float rad=length(eye);
     float blink=clamp(face.x+side*gesture.z,0.,1.);
     float arc=sqrt(max(0.,1.-eye.x*eye.x))*(1.-.14*abs(eye.x));
     float edge=min((.8711-.9258*blink)*arc-eye.y,eye.y+(.832-.7773*blink)*arc);
     // Recess the iris optically under the tear film. The optical axis
     // turns ahead of the skull. The reflected sky follows the camera.
     vec2 dir=side<0.?ocular.xy:ocular.zw;
     // Iris behind a domed cornea. At oblique angles it shifts under
     // the tear film, independently of the world-space catchlight.
     float lensDepth=max(0.,1.-rad*rad);
     vec2 shift=vec2(side*dot(v,normalize(cross(n,vec3(0.,1.,0.)))),v.y-n.y);
     vec2 uv=eye*(1.-.093*lensDepth)-dir-.058*lensDepth*shift;
     float openEye=smoothstep(.99,1.93,face.y);
     uv*=1.+.054*dot(uv,uv);
     // Two intersecting arcs create a tapered vertical pupil in daylight.
     float spindle=abs(uv.x)+.134*(1.-openEye)*uv.y*uv.y;
     float pupil=length(vec2(spindle*mix(3.39,1.48,openEye),uv.y*mix(1.52,1.24,openEye)));
     float radius=length(uv);
     float aa=clamp(fwidth(pupil)*.62,.021,.41);
     float high=1.-smoothstep(.04,.31,length(fwidth(eye)));
     vec2 spokes=uv/max(.026,radius);
     float bands=ripple(spokes*29.+vec2(radius,radius*.68)*2.64);
     float grain=ripple(spokes*71.+radius*8.);
     vec3 honey=mix(vec3(.278,.123,.038),vec3(.72,.505,.145),smoothstep(.26,.74,radius));
     honey=mix(honey,vec3(.295,.366,.178),.39*smoothstep(.58,.91,radius));
     honey*=1.+.17*sin(53.*radius+2.*bands)*high;
     float fibresNear=ripple(spokes*104.+radius*vec2(1.4,3.5));
     float collarette=1.-smoothstep(.01,.054,abs(pupil-1.12-.16*(bands-.5)));
     honey*=1.+((bands-.5)*.76+(grain-.5)*.57+.42*(fibresNear-.5)-.29*collarette)*high;
     honey+=vec3(.057,.105,.023)*smoothstep(.51,.91,radius)*(1.-bands);
     honey*=mix(.37,1.29,smoothstep(-.64,.51,-eye.y+.06*side));
     honey+=vec3(.073,.049,.011)*smoothstep(.12,.78,-eye.y)*(1.-rad);
     honey=mix(honey,vec3(.042,.021,.009),smoothstep(.77,.993,rad));
     honey+=vec3(.103,.045,.009)*exp(-abs(pupil-1.11)*11.)*high;
     color=mix(vec3(.0035,.0021,.0018),honey,smoothstep(1.-aa,1.+aa,pupil));
     color*=.48+.52*smoothstep(-.07,.21,edge);
     vec3 ray=reflect(-v,n);
     float skyHeight=clamp(ray.y,0.,1.);
     vec2 uvSky=vec2(.5+atan(ray.x+1.e-6,ray.z)*.159155,asin(skyHeight)*.63662);
     vec3 cloud=textureLod(skyField,uvSky,2.).rgb;
     vec3 daylight=mix(skyFill*(.47+.38*cloud.r),min(vec3(2.3),4.*cloud*cloud),skyMode);
     vec3 reflection=mix(.43*landFill+bankLightAt(ray),daylight*(1.-.97*uNight),
                           smoothstep(.04,.33,ray.y))+.57*textureLod(uSky,ray,1.2).rgb;
     float fresnel=.027+.55*pow(1.-clamp(dot(n,v),0.,1.),4.);
     // Catch lights are angular lobes in world space, never painted
     // dots at a constant UV. Widen the glint for small pixel coverage.
     vec3 catchDir=normalize(sunDir*.56+vec3(.88,.7,-.39));
     vec3 localRay=normalize(vec3(-camP.x,1.24,-camP.z));
     float carRoof=smoothstep(.62,.84,dot(ray,localRay));
     float awning=smoothstep(.21,.39,ray.y)*underEaves;
     reflection*=1.-max(carRoof*.53,awning*.81);
     reflection+=vec3(.19,.23,.29)*carRoof*smoothstep(.27,.38,ray.y)*(1.-smoothstep(.38,.46,ray.y));
     float delta=length(ray-catchDir),fw=clamp(length(fwidth(eye)),.012,.55);
     float spec=1.-smoothstep(.059,.184+fw*.48,delta);
     float second=1.-smoothstep(.012,.099+fw*.37,length(ray-normalize(catchDir+vec3(.18,-.14,.26))));
     float window=1.-smoothstep(.085,.34+fw*.34,delta);
     float lid=smoothstep(-.012,.13,edge)*(1.-smoothstep(.73,.978,blink));
     float tear=(1.-smoothstep(.018,.091,edge))*smoothstep(.001,.04,edge)*
         (1.-smoothstep(-.65,.02,eye.y))*(1.-blink);
     film+=tear*(.14+.47*reflection)*(.5+.5*high)*(.52+.48*bands);
     // A broad opening above the horizon remains visible in both corneas
     // when the key is behind the vehicle. Its position follows the eye
     // tangent frame and viewer, its colour and width follow the weather.
     vec3 tangent=normalize(cross(n,vec3(0.,1.,0.))+.00001);
     vec2 dome=vec2(side*eye.x,eye.y);
     vec2 incident=vec2(dot(tangent,v),v.y-n.y);
     vec2 aperture=dome-vec2(-.19+.19*sunDir.z,.29+.09*sunDir.y)-.21*incident;
     vec2 lensA=aperture*vec2(.84,1.26);
     float glint=1.-smoothstep(.041,.099+fw*.31,length(lensA));
     float reflectedRim=1.-smoothstep(.015,.072+fw*.33,length(aperture+vec2(.16,.067)));
     vec3 source=skyFill*.94+beam*daylightGain*.16+.11*(holidayLight+.36);
     float lintel=(1.-smoothstep(.098,.17,abs(lensA.y+.043)))*(1.-smoothstep(.22,.36,abs(lensA.x)));
     film+=source*lid*high*((1.-.54*underEaves)*(1.37*glint+.34*reflectedRim+.043*exp(-dot(lensA,lensA)*15.))
                  +.134*lintel*(.34+.66*underEaves));
     film+=lid*skyFill*.043*smoothstep(.1,.75,ray.y)*(.6+.4*skyHeight);
     film+=(reflection*fresnel+(skyFill+.17*beam*daylightGain)*(.12*window+1.39*spec+.29*second)*(1.-.85*awning)
          +beam*daylightGain*pow(max(0.,dot(ray,sunDir)),195.)*1.39)*lid;
     film+=lid*(.56*burstColor*flash+.17*holidayLight*uNight)*max(0.,ray.y);
     shine=0.;
     if(edge<-.003||blink>.979)discard;
   }else if(kind>9.5&&kind<10.5){
     float lower=1.-step(.355,pel.y);
     color=mix(vec3(.067,.034,.025),vec3(.19,.107,.081),lower);
     film=(.063+.23*lower)*(.19+.81*pow(max(.0,n.y),3.))*skyFill*(1.-smoothstep(.32,.94,face.x));
   }
 #else
   // Scalloped feather centres, resolved only at an appropriate scale.
   vec2 q=vec2(pel.x*46.+pel.y*13.,(pel.y+.42*abs(pel.z))*68.);
   q.x+=mod(floor(q.y),2.)*.5;
   float speck=length(fract(q)-.5);
   float scale=length(fwidth(pel))*94.;
   float fringe=smoothstep(.22,.57,speck)*(1.-smoothstep(.13,.91,scale));
   if(kind<1.5||kind>6.5)color*=1.-.15*fringe;
   coat=.05+rim*.15;
 #endif
 vec3 key=beam*d;
 float wrap=max(.0,(nl+.19)/1.19);
 vec3 L=sky+key*wrap+burstColor*.68*flash;
 vec3 C=color*L+key*shine*g;
 #ifdef CAT
 C*=.88;
 if(kind<1.5){
   // Ground bounce fades inside the compressed belly and at paw tips.
   float occlude=1.-smoothstep(.018,.118,camP.y);
   C*=1.-occlude*.49;
   C+=color*landFill*.18*(1.-occlude)*(.5-.46*n.y);
   C+=color*skyFill*(.067*carShade.y)*max(0.,dot(n,normalize(vec3(-camP.x,.57,-camP.z))));
   C+=color*holidayLight*.095*uNight*max(0.,dot(n,normalize(vec3(-camP.x,.71,-camP.z))));
 }
 if(kind>7.5&&kind<8.5){
   float silk=thread(vec2(pel.y+.42*pel.x,pel.z+.35*pel.x)*vec2(2.37,7.3));
   C*=(1.+.28*silk);
   C+=vec3(.32,.081,.028)*max(0.,-nl)*d*.31;
 }
 if(kind>3.5&&kind<4.5){
   float pore=ripple(pel.yz*1530.);
   C*=.88+.16*pore;
   C+=skyFill*pow(max(0.,dot(n,normalize(v+vec3(.21,.65,-.36)))),62.)*(.06+.15*pore);
   C+=vec3(.059,.027,.016)*pow(max(0.,n.y),2.);
 }
 if(kind>4.5&&kind<5.5&&pel.y<.341&&pel.x>.334&&abs(pel.z)<.039){
   C=mix(C,vec3(.44,.278,.163)*L,.2+.31*smoothstep(.315,.32,pel.y));
 }
 if(kind>10.5&&kind<11.5)C=color*(sky+.13*key+.21)*.91;
 if(kind>11.5&&kind<12.5){
   float skin=ripple(pel.xz*1370.);
   float padEdge=1.-max(0.,dot(v,n));
    C*=.91+.16*skin-.14*padEdge;
    C+=vec3(.031,.009,.006)*pow(max(0.,dot(n,normalize(v+sunDir))),9.);
   C+=vec3(.045,.012,.007)*(.41+rim)+skyFill*rim*.043;
 }
 if(kind>5.9&&kind<6.1){
   float fluff=fibres(vec2(pel.y+.31*pel.z,pel.z-.36*pel.x));
   float edgeTone=smoothstep(.007,.017,abs(pel.y-.355));
   float lidHair=thread(vec2(pel.y+.33*pel.z,pel.z-.32*pel.y)*vec2(3.7,6.1));
   C=mix(C,vec3(.66,.367,.145)*L,.32+.57*edgeTone);
   C*=1.+.39*lidHair;
   C=mix(C,color*(sky+key*.67),.19)*(1.+.27*fluff*(1.-smoothstep(.001,.006,length(fwidth(pel)))));
 }
 if(kind>.9&&kind<1.1&&pel.y>.39)C=max(C,color*(.85*skyFill+.36*key));
 if(kind<1.5)C+=color*vec3(.058,.047,.036)*shadow*(1.-uNight)*(.41+.59*rim);
 #endif
 C+=coat*(color+.085)*(skyFill*.59+key*(.21+max(.0,-nl)*.67));
 if(kind>1.9&&kind<4.6){
   #ifdef CAT
   if(kind>3.5){
   #endif
   vec3 axis=reflect(-v,n);
   float catchLight=pow(max(.0,dot(n,normalize(v+vec3(.18,.7,.44)))),84.);
   C+=skyFill*(rim*.11+catchLight*.25)+key*pow(g,3.)*.37;
   if(kind<3.6)C+=skyFill*(.009+.042*smoothstep(.19,.73,axis.y));
   #ifdef CAT
   }
   #endif
 }
 C+=film;
 #ifdef CAT
   if(kind<1.5){
     float horizon=smoothstep(.018,.106,camP.y);
     C*=mix(.32+.53*smoothstep(-.86,.33,n.y),1.,horizon);
   }
 #endif
 C*=.72+.28*smoothstep(.017,.169,camP.y);
 gl_FragColor=vec4(airPath(C,camP,0.),1.);
}`;

let library;
function decode(buffer){
  const d=new DataView(buffer);
  if(d.getUint32(0,true)!==0x143ad3)throw Error('Unexpected fauna palette');
  const head=8+d.getUint32(4,true);
  const data=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,head-8)));
  for(const item of Object.values(data)){
    const {offset,n,triangles}=item;
    const position=new Float32Array(3*n),normal=new Int8Array(3*n);
    const pigment=new Uint8Array(n*4),joints=new Uint8Array(n*4);
    let p=head+offset;
    for(let i=0;i<n;i++,p+=17){
      for(let j=0;j<3;j++){
        position[i*3+j]=d.getInt16(p+2*j,true)/16384;
        normal[i*3+j]=d.getInt8(p+6+j);
      }
      for(let j=0;j<4;j++){
        pigment[i*4+j]=d.getUint8(p+9+j);
        joints[i*4+j]=d.getUint8(p+13+j);
      }
    }
    const Id=n>65535?Uint32Array:Uint16Array,unit=Id.BYTES_PER_ELEMENT;
    Object.assign(item,{position,normal,pigment,joints,index:new Id(buffer.slice(p,p+triangles*3*unit))});
    if(item.hunt!=null)item.huntKey=new Int8Array(buffer,head+item.hunt,n*4);
    if(item.keys){
      item.relief=item.relief==null?new Int8Array(3*n):new Int8Array(buffer,head+item.relief,3*n);
      p+=triangles*3*unit;
      item.anatomy=new Int8Array(buffer,head+item.anatomy,9*n);
      if(item.surface)item.surface=new Int8Array(buffer,head+item.surface,item.silk*28);
      item.correctives=new Int8Array(buffer.slice(p,p+11*n));
      p+=11*n;
      item.locks=new Id(buffer.slice(p,p+2*unit*item.guides));
      p+=item.guides*2*unit;
      item.expression=new Int8Array(buffer.slice(p,p+12*n));
      p+=12*n;
      item.response=new Int8Array(buffer.slice(p,p+7*n));
      item.tissue=new Int8Array(buffer.slice(p+7*n,p+11*n));
      if(item.bend)item.bow=new Int8Array(buffer,head+item.bend,item.silk*3);
      if(item.silk)item.velvet=new DataView(buffer,p+11*n,16*item.silk);
    }
  }
  return data;
}

// Close inspections only. Expand Blender guide pairs into one instanced
// pass of curved, feathered wisps. Source positions and weights are shared
// with the opaque undercoat. Skip it below ~135 px at 1280 px height.
function attachMuscles(g,pack){
  g.setAttribute('muscle',new T.InterleavedBufferAttribute(pack,4,0,false));
  g.setAttribute('combAxis',new T.InterleavedBufferAttribute(pack,3,4,true));
}
// Three signed bytes per exact 24-bit integer. The number of vertex
// attributes stays constant on WebGL 2, including the instanced coat.
const pack3=(a,i)=>0x808080+a[i]+256*a[i+1]+65536*a[i+2];
function bindLayer(g,k){
  const a=new Float32Array(4*k.n);
  for(let i=0;i<k.n;i++){
    a[i*4]=pack3(k.relief,i*3);
    for(let j=0;j<3;j++)a[i*4+j+1]=pack3(k.anatomy,i*9+j*3);
  }
  g.setAttribute('anatomy',new T.BufferAttribute(a,4));
}
function guardCoat(source,mat,root,dispose){
  const g=new T.InstancedBufferGeometry();
  const n=g.instanceCount=source.guides+source.silk;
  g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,-1,.53,0,1,.53,0,-1,1,0,1,1,0],3));
  g.setIndex([0,1,2,2,1,3,2,3,4,4,3,5]);
  const span=new Float32Array(6*n),colour=new Uint8Array(n*4),bones=new Uint8Array(n*4);
  const normals=new Int8Array(n*3),pose=new Int8Array(n*11);
  const huntKey=new Int8Array(n*4),tissue=new Int8Array(n*4),motion=new Int8Array(n*7),follicle=new Float32Array(n*4),anatomy=new Float32Array(n*4);
  for(let i=0;i<n;i++){
    const fine=i>=source.guides,off=(i-source.guides)*16,d=source.velvet;
    const a=fine?d.getUint32(off+12,true):source.locks[2*i],b=source.locks[2*i+1];
    for(let j=0;j<3;j++){
      span[i*6+j]=fine?d.getInt16(off+2*j,true)/16384:source.position[3*a+j];
      span[i*6+j+3]=fine?d.getInt8(off+6+j)/6250:source.position[3*b+j]-span[i*6+j];
      normals[3*i+j]=source.normal[3*a+j];

    }
    for(let j=0;j<4;j++){
      huntKey[i*4+j]=source.huntKey[4*a+j];
      tissue[i*4+j]=source.tissue[4*a+j];
      colour[i*4+j]=fine&&j<3?d.getUint8(off+9+j):source.pigment[4*a+j];
      bones[i*4+j]=source.joints[4*a+j];
    }
    bones[i*4+3]=1;
    for(let j=0;j<11;j++)pose[11*i+j]=source.correctives[11*a+j];
    for(let j=0;j<7;j++)motion[7*i+j]=source.response[7*a+j];
    const skin=source.surface,s=(i-source.guides)*28;
    anatomy[4*i]=pack3(source.relief,a*3);
    for(let j=0;j<3;j++)anatomy[4*i+1+j]=fine?pack3(skin,s+16+3*j):pack3(source.anatomy,9*a+3*j);
    for(let j=0;j<4;j++)follicle[4*i+j]=fine?pack3(skin,s+4+j*3):pack3(source.expression,12*a+3*j);
    if(fine){
      for(let j=0;j<3;j++){
        normals[3*i+j]=skin[s+25+j];
        bones[4*i+j]=skin[s+j];
      }
      pose[11*i+10]=skin[s+3];
    }
  }
  // Reuse the 24 exact bits of a float, keeping the instanced pass under
  // the mobile attribute limit with all of the skin correctives present.
  const roots=new Float32Array(n*4);
  for(let i=0;i<n;i++){
    const b=(i-source.guides)*3;
    for(let j=0;j<3;j++)roots[4*i+j]=span[6*i+j];
    roots[4*i+3]=b<0?0x808080:0x808080+source.bow[b]+256*source.bow[b+1]+65536*source.bow[b+2];
  }
  g.setAttribute('rootAndBend',new T.InstancedBufferAttribute(roots,4));
  g.setAttribute("huntKey",new T.InstancedBufferAttribute(huntKey,4));
  g.setAttribute("tissue",new T.InstancedBufferAttribute(tissue,4));
  attachMuscles(g,new T.InstancedInterleavedBuffer(motion,7));
  g.setAttribute('follicle',new T.InstancedBufferAttribute(follicle,4));
  g.setAttribute('anatomy',new T.InstancedBufferAttribute(anatomy,4));
  const axis=new T.InstancedInterleavedBuffer(span,6),muscles=new T.InstancedInterleavedBuffer(pose,11);

  g.setAttribute('strand',new T.InterleavedBufferAttribute(axis,3,3));
  g.setAttribute('pigment',new T.InstancedBufferAttribute(colour,4,true));
  g.setAttribute('joints',new T.InstancedBufferAttribute(bones,4));
  g.setAttribute('normal',new T.InstancedBufferAttribute(normals,3,true));
  g.setAttribute('gain',new T.InterleavedBufferAttribute(muscles,4,0));
  g.setAttribute('rib',new T.InterleavedBufferAttribute(muscles,3,4));
  g.setAttribute('tilt',new T.InterleavedBufferAttribute(muscles,4,7));
  const fur=new T.ShaderMaterial({uniforms:mat.uniforms,vertexShader:vs,fragmentShader:fs,
    defines:{CAT:1,WISP:1},side:T.DoubleSide,transparent:true,depthWrite:false});
  fur.forceSinglePass=true;
  const mesh=new T.Mesh(g,fur);
  mesh.name='Marmalade / fine coat';mesh.visible=false;mesh.frustumCulled=false;
  root.add(mesh);dispose.push(g,fur);return mesh;
}

// All visits keep the same ginger cat. Individual guard coats range
// from apricot to honey, with pale cheeks and paws in every environment.
const dyes=[[.974,.914,.853]];
// Sample the control curves from the same action saved in the master file.
function sampleAction(values,x){
  const u=min(32,max(0,x*32)),i=min(31,u|0);
  return values[i]+(values[i+1]-values[i])*(u-i);
}
// Pin the carpus to the metacarpal root, but distribute the roll
// between radius/ulna and pad. Interpolating matrices would shrink it.
const wristQ=new T.Quaternion(),padQ=new T.Quaternion();
const pivot=new T.Vector3(),tmp=new T.Vector3(),delta=new T.Matrix4(),turnBody=new T.Matrix4();
const atlas=new T.Matrix4();
function wristPose(bones,base,side,i,id,pad,pitch,curl,load,angle){
  const blade=bones[37+i],upper=bones[id],end=bones[id+2];
  pivot.copy(base[id]).applyMatrix4(upper);
  blade.copy(bones[0]);
  tmp.copy(base[id]).applyMatrix4(blade);
  tmp.subVectors(pivot,tmp);
  blade.elements[12]+=tmp.x;blade.elements[13]+=tmp.y;blade.elements[14]+=tmp.z;
  delta.extractRotation(bones[id+1]);
  wristQ.setFromRotationMatrix(delta).slerp(padQ.setFromRotationMatrix(end),.49+.16*curl);
  const wrist=bones[25+i].makeRotationFromQuaternion(wristQ);
  wrist.setPosition(tmp.copy(base[id+2]).applyMatrix4(wrist).negate().add(pad));
  for(let j=0;j<4;j++){
    const tip=27+i*4+j,roll=curl*(.184+.073*cos(j+angle)+.031*abs(j-1.5))+.118*load;
    delta.makeRotationZ(-roll);
    delta.multiply(turnBody.makeRotationY((j-1.5)*(.056*pitch-.087*load)));
    delta.setPosition(tmp.copy(base[tip]).applyMatrix4(delta).negate().add(base[tip]));
    bones[tip].multiplyMatrices(end,delta);
  }
}
// Rotate about the barrel, then counter-rotate the skull about its own
// centre. Clamp the lowest ear and cheek above the pavement.
function turnOver(bones,side,h,rock,squash,progress,tracks){
  const blend=min(1,4.5*h,4.5*(1-h));
  const segment=key=>h+(sampleAction(tracks[key],progress)-h)*blend*.61;
  const fore=segment('shoulder'),belly=segment('ribcage'),hip=segment('pelvis');
  const angle=-side*(2.59*fore+rock*.87);
  // Shoulder bears weight first, then thorax, finally the pelvis.
  // Use a shared instantaneous axis to keep the spine continuous.
  for(let j=0;j<3;j++){
    const u=j===0?belly:j===1?fore:hip;
    const a=-side*(2.59*u+rock*(j===1?.87:j===2?.64:.75));
    const cy=.137,load=sin(PI*u);
    turnBody.makeRotationX(a);
    turnBody.setPosition(-.018*u,cy-.035*u-cy*cos(a)+.019*load-.008*squash*u,
        -.005*side*u-cy*sin(a)+side*.037*load);
    for(let i=0;i<bones.length;i++){
      const group=i===0?0:(i>=5&&i<=12||i>=19&&i<=24)?2:1;
      if(j===group)bones[i].premultiply(turnBody);
    }
  }
  pivot.set(.238,.335,0).applyMatrix4(bones[2]);
  const tilt=-angle*.51;
  delta.makeRotationX(tilt).premultiply(atlas.makeRotationY(-side*(.72*h-.19*rock)));
  tmp.copy(pivot).applyMatrix4(delta).negate().add(pivot);
  tmp.x+=.058*h;tmp.y+=max(0,.112-pivot.y)*smooth(h*2.5)+.005*squash;
  tmp.z+=side*.079*h;
  delta.setPosition(tmp);
  for(const j of [2,3,4,35,36])bones[j].premultiply(delta);
  // Fade the head displacement down the neck, without moving the ribs.
  delta.makeRotationX(tilt*.36).premultiply(atlas.makeRotationY(-side*.26*h));
  delta.setPosition(tmp.copy(pivot).applyMatrix4(delta).negate().add(pivot));
  delta.elements[13]+=max(0,.108-pivot.y)*.34;
  delta.elements[12]+=.017*h;
  delta.elements[14]+=side*.033*h;
  bones[1].premultiply(delta);
}
// Three spatial scales in a small linear texture. Trilinear minification
// removes subpixel contrast instead of rotating or reseeding the fur.
function undercoat(){
  const w=256,p=new Uint8Array(w*w*4);
  let seed=671;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216;
  for(let c=0;c<3;c++){
    const scale=4<<c;
    for(let y=0;y<w;y++){
      const row=(rand()*scale)|0;
      const first=rand();let end=first;
      for(let x=0;x<w;x+=scale){
        const start=end;end=x+scale===w?first:rand();
        for(let k=0;k<scale;k++){
          p[((y*w+((x+k+row)&255))<<2)+c]=Math.round(255*(start+(end-start)*smooth(k/scale)));
        }
      }
    }
  }
  const map=new T.DataTexture(p,w,w);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;map.generateMipmaps=true;map.needsUpdate=true;return map;
}
function puppet(u,dict,root,dispose){
  const ocular=new T.Vector4(),fixation=new T.Vector3(),headInverse=new T.Matrix4();
  const grain=undercoat();dispose.push(grain);
  const soft=new T.Vector4(),gesture=new T.Vector4(),face=new T.Vector4(),coat=new T.Vector3();
  const flex=new T.Vector4(),nappe=new T.Vector3(),flesh=new T.Vector4(),tuftMotion=new T.Vector4();
  const stroke=new T.Vector4(),comb=new T.Vector3(),viseme=new T.Vector4();
  const bones=Array.from({length:39},()=>new T.Matrix4());
  const base=dict.Birch.bones.map(([name,h])=>new T.Vector3(...h));
  const loadL=new T.Vector4(0,0,0,0),loadR=loadL.clone(),aftertouch=loadL.clone();
  const action=Array.from({length:4},()=>new T.Vector4(0,0,0,0)),poise=new T.Vector4();
  const foldWeight=new T.Vector3();
  const mat=new T.ShaderMaterial({uniforms:{...u,action:{value:action},poise:{value:poise},loadL:{value:loadL},loadR:{value:loadR},aftertouch:{value:aftertouch},underEaves:{value:0},stroke:{value:stroke},comb:{value:comb},viseme:{value:viseme},flex:{value:flex},nappe:{value:nappe},face:{value:face},gesture:{value:gesture},coat:{value:coat},soft:{value:soft},bones:{value:bones}},
    defines:{CAT:1},side:T.DoubleSide,vertexShader:vs,fragmentShader:fs});
  const hunt=new T.Vector4(),trace=new T.Vector4();
  const stance=new T.Vector4();mat.uniforms.stance={value:stance};
  mat.uniforms.ocular={value:ocular};mat.uniforms.furGrain={value:grain};
  mat.uniforms.denLocal={value:new T.Vector3()};
  mat.uniforms.hunt={value:hunt};mat.uniforms.trace={value:trace};
  mat.uniforms.foldWeight={value:foldWeight};
  const bird=new T.ShaderMaterial({uniforms:{...u,face:{value:face},gesture:{value:gesture}},side:T.DoubleSide,vertexShader:vs,fragmentShader:fs});
  dispose.push(mat,bird);
  // Light the little rain shelter and the play object with the same sun,
  // sky and fireworks as the cat. They need no additional textures.
  const wings={value:0},damp={value:0};
  const denSeat={value:new T.Vector3()},seasonTint={value:new T.Vector3()};
  mat.uniforms.seatPressure=denSeat;
  const prop=new T.ShaderMaterial({uniforms:{...u,wings,damp,denSeat,seasonTint},side:T.DoubleSide,
    vertexShader:`
    attribute vec4 pigment;
    uniform float wings;
    #ifdef RUG
      uniform vec3 denSeat,seasonTint;
    #endif
    varying vec3 c,n,p;
    void main(){
      c=pow(pigment.rgb,vec3(2.2))*pigment.a;
      vec3 pt=position,nor=normal;
      #ifdef RUG
        vec3 x=pt.x-vec3(.04,-.13,-.30);
        vec3 imprint=denSeat*exp(-x*x*42.-pt.z*pt.z*33.);
        float load=dot(imprint,vec3(.0063));
        pt.y-=load*smoothstep(.003,.021,pt.y);
        nor=normalize(nor-vec3(dot(imprint,x)*.51,0.,66.*pt.z*load));
        c*=seasonTint;
      #endif
      if(wings!=0.&&abs(position.z)>.002){
        float a=wings*sign(position.z);
        mat2 bend=mat2(cos(a),sin(a),-sin(a),cos(a));
        pt.zy=bend*pt.zy;nor.zy=bend*nor.zy;
      }
      #ifdef USE_INSTANCING
        pt=(instanceMatrix*vec4(pt,1.)).xyz;
        nor=mat3(instanceMatrix)*nor;
      #endif
      n=mat3(modelMatrix)*nor;p=(modelMatrix*vec4(pt,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,fragmentShader:`
    varying vec3 c,n,p;
    uniform vec3 sunDir,burstColor,holidayLight;
    #ifdef RUG
      uniform vec3 paw[4],stray;
    #endif
    uniform float flash,daylightGain,uNight,damp;
    ${airShader}
    void main(){
      vec3 N=normalize(n);
      if(dot(cameraPosition-p,N)<0.)N=-N;
      vec3 light=diffuseSky(N)+.071+beam*daylightGain*cloudGap(p)*max(.0,dot(N,sunDir));
      float wood=smoothstep(.04,.16,c.r-c.b)*(1.-smoothstep(.24,.54,c.r));
      float grainMark=sin(dot(p.xzy,vec3(12.,61.,131.))+sin(p.z*26.)*1.9);
      light*=mix(.68,1.,smoothstep(.012,.11,p.y))*(1.+wood*.096*grainMark);
      float pore=sin(dot(p.xyz,vec3(291.,733.,131.))+2.7*grainMark);
      light*=1.+(.09*pore+.06*grainMark)*wood*(1.-smoothstep(.001,.006,length(fwidth(p))));
      float cap=smoothstep(.455,.51,p.y)*smoothstep(.34,.8,N.y)*smoothstep(.04,.68,snowBed.x);
      vec3 outC=mix(c,vec3(.69,.78,.87),cap)*(light+.57*flash*burstColor+uNight*(holidayLight*.28+.19));
      #ifdef RUG
        vec2 weave=p.xz*1287.;
        vec2 weft=sin(weave)*(1.-smoothstep(vec2(.4),vec2(3.1),fwidth(weave)));
        vec2 offset=p.xz-stray.xy;
        float body=exp(-dot(offset,offset)*15.)*step(.01,stray.z);
        float ao=0.;
        for(int j=0;j<4;j++){
          vec2 contact=p.xz-paw[j].xy;
          ao=max(ao,exp(-dot(contact,contact)*182.)*min(1.,paw[j].z*1.87));
        }
        ao*=step(.01,stray.z);
        outC*=(.57+.057*weft.x+.061*weft.y)*(1.-.63*body)*(1.-.83*ao);
        outC+=vec3(.023,.009,.002)*body*(1.-ao);
      #endif
      #ifdef CHARM
        outC+=uNight*c*(.25+.31*holidayLight);
      #endif
      // Broad reflections on rain-darkened timber. The water bead and its
      // splash instances use a much sharper, view-dependent highlight.
      vec3 V=normalize(cameraPosition-p);
      vec3 R=reflect(-V,N);
      float grazing=pow(1.-clamp(dot(N,V),0.,1.),4.);
      float sheen=damp*(1.-cap)*smoothstep(.27,.87,N.y);
      outC=outC*(1.-.17*sheen)+sheen*(.065+.29*grazing)*diffuseSky(R);
      #ifdef DROPLET
        float spec=pow(max(0.,dot(R,normalize(sunDir+vec3(.35,.4,.32)))),24.);
        outC=outC*.44+(.33+.65*grazing)*diffuseSky(R)+vec3(.73,.85,.97)*spec*(1.6-uNight);
      #endif
      gl_FragColor=vec4(airPath(outC,p,0.),1.);
    }`});
  const insect=new T.ShaderMaterial({uniforms:{...u,damp,wings:{value:0}},side:T.DoubleSide,
    vertexShader:prop.vertexShader,fragmentShader:prop.fragmentShader});
  const tint=(rgb)=>new T.ShaderMaterial({uniforms:prop.uniforms,side:T.DoubleSide,
    vertexShader:prop.vertexShader,fragmentShader:prop.fragmentShader.replace('mix(c,vec3(.69','mix(c*vec3('+rgb+'),vec3(.69')});
  const bronze=tint('3.15,.47,.19');
  const pearl=new T.ShaderMaterial({uniforms:prop.uniforms,defines:{DROPLET:1},
    vertexShader:prop.vertexShader,fragmentShader:prop.fragmentShader});
  const extra=defines=>new T.ShaderMaterial({uniforms:prop.uniforms,defines,side:T.DoubleSide,
    vertexShader:prop.vertexShader,fragmentShader:prop.fragmentShader});
  const rug=extra({RUG:1}),charm=extra({CHARM:1});
  dispose.push(prop,insect,bronze,pearl,rug,charm);
  const items=['Camellia','Maple','Butterfly','Knot','Lucky','Hare','Rose','Bauble','Squash','Pinwheel','Lotus','Parcel'];
  for(const [name,o] of Object.entries(dict))if(o.field)items.push(name);
  mat.uniforms.flesh={value:flesh};mat.uniforms.tuftMotion={value:tuftMotion};
  mat.uniforms.carShade={value:new T.Vector2()};
  const meshes={};
  for(const [name,k] of Object.entries(dict)){
    const g=new T.BufferGeometry();
    for(const [key,width,normalize] of [['position',3,false],['normal',3,true],['pigment',4,true],['joints',4,false]]){
      g.setAttribute(key,new T.BufferAttribute(k[key],width,normalize));
    }
    if(k.correctives){
      const a=new T.InterleavedBuffer(k.correctives,11);
      for(const [name,offset,n] of [['gain',0,4],['rib',4,3],['tilt',7,4]]){
        g.setAttribute(name,new T.InterleavedBufferAttribute(a,n,offset,false));
      }
    }
    if(k.expression){
      bindLayer(g,k);
      g.setAttribute("tissue",new T.BufferAttribute(k.tissue,4));
      attachMuscles(g,new T.InterleavedBuffer(k.response,7));
      // The opaque rig already uses all 16 vertex attribute slots on mobile.
      // Put one extra signed byte in each of the four shape-key attributes.
      const packed=new Int8Array(k.n*16);
      for(let j=0;j<4*k.n;j++){
        packed[4*j]=k.expression[3*j];packed[4*j+1]=k.expression[3*j+1];
        packed[4*j+2]=k.expression[3*j+2];packed[4*j+3]=k.huntKey[j];
      }
      const a=new T.InterleavedBuffer(packed,16);
      for(const [i,name] of ['jawKey','cheekKey','earKey','padKey'].entries()){
        g.setAttribute(name,new T.InterleavedBufferAttribute(a,4,i*4,false));
      }
    }
    g.setIndex(new T.BufferAttribute(k.index,1));
    const animal=items.includes(name)?new T.Mesh(g,name==='Butterfly'?insect:name==='Pearl'?pearl:prop):name.startsWith('Birch')?new T.Mesh(g,mat):new T.InstancedMesh(g,bird,5);
    if(name==='Duvet')animal.material=rug;
    if(name.startsWith('Festival_')){
      animal.material=charm;
      g.attributes.position.array=fitToken(name.slice(9),k.position);
      if(name==='Festival_xmas'){
        // Hollow brass bell suspended inside the 45 mm wreath. Its stem,
        // rolled lip and clapper move with the same pendulum as the hit test.
        const profile=[[0,-24],[3,-23],[4,-20],[2,-16],[1,-9],[11,-13],[16,-14],
          [18,-15],[18,-12],[15,-10],[12,-4],[11,5],[8,10],[2,12],[1,30],[0,34]];
        const bell=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x*.001,y*.001)),18);
        const color=new Uint8Array(bell.attributes.position.count*4);
        for(let i=0;i<color.length/4;i++)color.set(i%profile.length<6?[130,73,25,245]:[248,189,73,255],4*i);
        bell.setAttribute('pigment',new T.BufferAttribute(color,4,true));
        const chime=new T.Mesh(bell,charm);
        chime.position.y=-.164;animal.add(chime);dispose.push(bell);
      }
    }
    animal.name='Estuary / '+name;
    if(animal.isInstancedMesh){
      animal.setColorAt(0,new T.Color());animal.instanceMatrix.setUsage(T.DynamicDrawUsage);
      animal.instanceColor.setUsage(T.DynamicDrawUsage);
    }
    animal.frustumCulled=false;animal.visible=false;root.add(animal);
    dispose.push(g);if(animal.isInstancedMesh)dispose.push(animal);
    meshes[name]=animal;
  }
  const spray=new T.InstancedMesh(meshes.Pearl.geometry,pearl,7);
  spray.frustumCulled=false;spray.visible=false;root.add(spray);dispose.push(spray);
  const bead=new T.Object3D();
  function fixtures(e){
    const g=e.garden,r=e.shelter;
    if(!g||!r)return;
    const t=g.clock,bed=g.bed;
    damp.value=max(g.rainTail,g.moisture*.68);
    const trim={spring:'Bloom',summer:'ReedBlind',autumn:'MapleVine',winter:'Fleece'}[g.season];
    for(const key of [e.city?'MetroDen':'CanalDen','Rill','Duvet',trim]){
      const m=meshes[key];if(!m)continue;
      m.visible=true;m.position.set(r.x,GROUND,r.z);
    }
    denSeat.value.fromArray(g.seat);
    seasonTint.value.set(...(g.season==='spring'?[1,.79,.67]:g.season==='summer'?[.43,.88,.89]:
      g.season==='autumn'?[1,.54,.24]:[1,.91,.84]));
    u.littleRoof?.value.set(r.x,r.z,1);
    const stone=meshes.MossPlinth;
    stone.visible=true;stone.position.set(bed.x,GROUND,bed.z);
    u.spur?.value.set(bed.x,bed.z,1);
    const past=Math.max(0,t-(g.active?.dropAt??0)),breeze=e.wind?.061:.017;
    // Only move the sprigs swept by the near side of the body, in world space.
    const cat=e.cat,range=cat?Math.hypot(cat.x-bed.x,cat.z-bed.z):9;
    const deflect=range<.69?smooth((.69-range)/.236)*min(1,cat.speed*2):0;
    const roll=(g.stem||0)+breeze*sin(2.3*t)+.066*sin(18*past)*Math.exp(-past*3.6)+
      (cat?.x>bed.x?1:-1)*.13*deflect;
    for(const key of ['Willow','SummerSprays','Crabapple']){
      const part=meshes[key];
      part.visible=key==='Willow'||(key==='Crabapple'?g.season==='spring':g.season!=='winter');
      if(!part.visible)continue;
      part.position.copy(stone.position);
      part.rotation.set(breeze*.66*cos(1.61*t),0,roll);
      if(key==='SummerSprays')part.material=g.season==='autumn'?bronze:prop;
    }
    const cord=meshes['Festival_'+g.event];
    if(cord){
      cord.visible=true;cord.position.set(g.hook.x,GROUND+.441,g.hook.z);
      cord.rotation.set(g.swing,0,g.splay);
    }
    if(g.residual?.bead){
      const m=meshes.Pearl,r=g.residual;
      m.visible=true;m.position.set(g.lip.x,GROUND+r.drop,g.lip.z);
      m.scale.set(r.bead,r.bead*(1+.49*smooth((.474-r.drop)*4)),r.bead);
    }
    if(g.moisture>.01)u.puddle?.value.set(g.lip.x,g.lip.z,g.moisture,Math.min(1,t-g.lastDrop));
  }
  function field(v,d,t){
    const o=d?.object;
    if(!o?.visible||o.leased)return;
    const age=t-d.born,drip=o.kind==='Pearl',snow=o.kind==='Powder';
    const m=meshes["Drift"+o.kind]||meshes[o.kind];
    if(d.fly){
      const b=meshes.Butterfly,f=d.fly;
      b.visible=true;b.position.set(f.x,f.y+GROUND,f.z);
      b.rotation.set(-.25,-d.side*.89,.09+.11*sin(t*8));
      insect.uniforms.wings.value=.48+sin((d.wingAway?37:8)*t)*(d.wingAway?.63:.29);
      b.scale.setScalar(f.size*.87);
    }
    if(drip){
      m.visible=o.bead>0;m.position.set(o.x,GROUND+o.drop,o.z);
      m.scale.set(o.bead,o.bead*(1+.49*smooth((.474-o.drop)*4)),o.bead);
      u.puddle?.value.set(o.x,o.z,o.wet,min(1,t-d.ring));
    }else{
      m.visible=true;m.position.set(o.x,GROUND+o.y,o.z);
      m.rotation.set(o.roll,o.spin,.32*o.roll);
      m.scale.setScalar(o.scale);
      m.scale.y*=1.-.74*d.gather;
      u.tokenShade?.value.set(o.x,o.z,m.scale.x*(1-smooth(o.y/.25))*.83);
    }
    const shed=d.shed&&t-d.shed.at<.31?d.shed:null;
    const k=shed?t-shed.at:t-d.splash;
    if((drip||snow)&&k>=0&&k<.29){
      spray.visible=true;spray.count=0;
      for(let i=0;i<7;i++){
        const r=k*(.12+.036*i),angle=i*2.4+d.seed;
        const y=shed?shed.y+(.32+.24*sin(i*7.1))*k-4.905*k*k:.007+(.78+.34*sin(i*7.1))*k-4.905*k*k;
        if(y<.002)continue;
        bead.position.set((shed||o).x+r*cos(angle)+(shed?.22*k:0),GROUND+y,
          (shed||o).z+r*sin(angle)+(shed?.31*k*shed.side:0));
        bead.scale.setScalar((.44+.17*sin(i))*smooth((.27-k)*8));
        bead.updateMatrix();spray.setMatrixAt(spray.count++,bead.matrix);
      }
      spray.instanceMatrix.needsUpdate=true;
    }
  }
  let fine;
  const A=new T.Matrix4(),B=new T.Matrix4(),axis=new T.Euler(),a=new T.Vector3(),b=new T.Vector3(),q=new T.Quaternion();
  function rotate(i,x,y,z,parent=-1){
    const o=base[i];
    A.makeRotationFromEuler(axis.set(x,y,z,'YXZ'));
    a.copy(o).applyMatrix4(A);
    A.setPosition(a.subVectors(o,a));
    if(parent>=0)bones[i].multiplyMatrices(bones[parent],A);
    else bones[i].copy(A);
  }
  function align(i,p,r){
    const start=base[i];
    b.subVectors(r,p);a.subVectors(base[i+1],start);
    a.normalize();b.normalize();
    const out=bones[i].makeRotationFromQuaternion(q.setFromUnitVectors(a,b));
    out.setPosition(a.copy(start).applyMatrix4(out).negate().add(p));
  }
  const paws=Array.from({length:4},()=>({pin:new T.Vector3(),goal:new T.Vector3(),old:new T.Vector3(),sole:new T.Vector3()}));
  // Preserve each tail joint's rest length. The last three links follow
  // the cushion instead of flattening the tip against the side screen.
  const restArc=[[-.85,.24,.5],[-.49,.11,.88],[-.18,-.21,.97],[.11,-.55,.83],
    [.39,-.72,.62],[.62,-.66,.47],[.85,-.45,.25],[.98,-.21,-.12]];
  const tailEnds=dict.Birch.bones.slice(5,13).map(([,start,end])=>
    new T.Vector3(...end).sub(new T.Vector3(...start)).normalize());
  // Re-aim each segment about its parent, preserving skin twist and the
  // authored link lengths. A curled tip may twitch but rests on the ground.
  const tailLinks=dict.Birch.bones.slice(5,13).map(([,h,t])=>new T.Vector3(...h).distanceTo(new T.Vector3(...t)));
  const anchor=new T.Vector3(),tangent=new T.Vector3(),goal=new T.Vector3();
  const straight=new T.Quaternion();
  function settleTail(amount,side,curl,roll,twitch,time){
    anchor.copy(base[5]).applyMatrix4(bones[5]);
    for(let j=0;j<8;j++){
      const m=bones[j+5],link=tailLinks[j],u=j/7;
      const curlAngle=.19+u*(1.32+1.56*curl-1.05*roll)+.12*sin(time*1.56-u*2)*u;
      const lift=.034-.012*u*u+u*u*(.003+.003*sin(2.2*time)+.015*twitch);
      const slope=max(-.92,min(.47,(lift-anchor.y)/max(link,.246-.041*j)));
      const horizontal=Math.sqrt(1-slope*slope);
      goal.set(-cos(curlAngle)*horizontal,slope,side*sin(curlAngle)*horizontal);
      tangent.copy(tailEnds[j]).transformDirection(m);
      q.setFromUnitVectors(tangent,goal).slerp(straight,1-amount);
      m.premultiply(A.makeRotationFromQuaternion(q));
      m.setPosition(0,0,0);
      m.setPosition(a.copy(base[5+j]).applyMatrix4(m).negate().add(anchor));
      anchor.addScaledVector(tangent.applyQuaternion(q),link);
    }
  }
  const settleArc=new T.Quaternion(),rot=new T.Quaternion(),local=new T.Matrix4();
  const muzzle=new T.Vector3(),pawTarget=new T.Vector3();
  const world=new T.Matrix4(),inverse=new T.Matrix4(),leg=new T.Vector3(),knee=new T.Vector3(),offset=new T.Vector3();
  let last,previousCat,loaf=0,knead=0,near=false,look=0,ear=0,sleep=0,sniff=0,eyeAim=0,care=0,extend=0;
  let pupil=1.48,pitch=0,prick=0,licking=false;
  function cat(e,air,camera,weather,snow){
    const v=e.cat;
    meshes.Birch.visible=meshes.BirchLow.visible=false;
    if(fine)fine.visible=false;
    spray.visible=false;
    if(u.puddle)u.puddle.value.z=0;
    if(u.spur)u.spur.value.z=0;
    for(const key of items)meshes[key].visible=false;
    if(u.littleRoof)u.littleRoof.value.z=0;
    fixtures(e);
    if(u.tokenShade)u.tokenShade.value.z=0;
    u.stray.value.z=0;
    if(!v||e.quiet){previousCat=null;return}
    const newCat=v!==previousCat;
    v.tracks=dict.Birch.tracks;
    const t=v.time,dt=newCat?0:min(.1,max(0,t-last));previousCat=v;last=t;
    const sign=v.side;
    const pet=v.company,weight=pet?pet.show:0;
    const dsc=v.discovery,attentionToField=dsc?.focus||0,pounce=dsc?.weight||0;
    const shiftLoad=dsc?.load||0,leftPaw=dsc?.side===-1;
    const glide=sin((v.beat||0))*min(1,v.speed*1.48);
    const strain=.88*pounce+.12*shiftLoad,digits=dsc?.gather||0;
    hunt.set((leftPaw?strain:0)+.53*max(0,glide),(leftPaw?0:strain)+.53*max(0,-glide),leftPaw?digits:0,leftPaw?0:digits);
    trace.set(shiftLoad,max(dsc?.scent||0,pet?.sniffHand||0),dsc?.wetL||0,dsc?.wetR||0);
    field(v,dsc,t);
    const load=bodyWeight(v,air,dt);
    const joint=perform(v,dict.Birch.motion,dt);
    const wheel=v.wheel,phase=wheel?wheel.age/wheel.duration:0;
    const preTurn=wheel?wheel.side*smooth(phase*6)*smooth((1-phase)*4):0;
    const rise=v.mode==='enter'?1-smooth((t-v.eventAt)/1.2):0;
    const sit=v.seatedAt!=null?smooth((t-v.seatedAt)/.72)*smooth((1.48-t+v.seatedAt)/.81):0;
    flesh.fromArray(load);tuftMotion.fromArray(load,5);
    const lifePose=v.micro||{},pawLift=lifePose.reach||0,inspect=lifePose.watch||0,startle=lifePose.duck||0;
    const roll=v.rollAmount||0;
    const down=max(roll,(pet?.recline||0)*weight),swirl=(pet?.rock||0)*weight+
      roll*(v.act==='roll'?.196*sin(v.rollProgress*16):.026*sin(1.7*t));
    const hop=v.hop,post=v.restPose,curled=post?.[1]||0,pillow=post?.[3]||0,long=post?.[5]||0;
    const tuckHead=.96*curled+.49*pillow;
    const napSide=v.company?v.side:(v.rollSide||v.side);
    const uplift=(pet?.wave||0)*weight;
    foldWeight.set(pet?.handSide<0?uplift:0,pet?.handSide>0?uplift:0,smooth((v.pose-.29)/.59)*(1-down));
    const bunt=(pet?.bunt||0)*weight;
    const expect=(pet?.expect||0)*weight,affection=(pet?.affection||0)*weight;
    const nose=weight*(pet?.probe||0),pressIn=weight*(pet?.pressFace||0);
    const reach=pet?weight*(pet.aim+.034*bunt)+.023*nose+.011*pressIn:0;
    poise.set(bunt,expect,swirl,down);
    for(let j=0;j<2;j++){
      const side=j?1:-1;
      const raise=pet?.handSide===side?pet.wave*weight:0;
      const cheek=max(0,affection*side);
      action[2*j].set(.28+.14*cos(8.1*t)+.37*bunt+.21*expect,
        .18+.34*expect+.4*(pet?.call||0)+.27*cheek,
        cheek+.35*down+.36*(pet?.chin||0),
        .72*raise+.39*down+.46*load[0]);
      action[2*j+1].set(raise*.81+.27*down,
        min(1.1,max(-.4,(pet?.softness||0)+side*(.15*swirl+.27*load[3])+.26*load[2])),
        .41*load[1]+down*(.58+.4*sin(3*t+side)),.48*down+.34*cheek+.27*(v.earFlick||0));
    }
    stroke.set(...(pet?.zone||[0,0,0]),(pet?.strength||0)*weight);
    if(pet){
      comb.fromArray(pet.comb);
      aftertouch.set(...pet.shadow,pet.trail*weight);
      const left=pet.focusSide===-1,right=!left,shift=pet.support;
      loadL.set(min(1.1,pet.cheek+.82*pressIn)*(left?1:.34),pet.skull*(left?.94:.42),
        .37*pet.fore+.74*max(0,shift),pet.handSide<0?pet.curl:0).multiplyScalar(weight);
      loadR.set(min(1.1,pet.cheek+.82*pressIn)*(right?1:.34),pet.skull*(right?.94:.42),
        .37*pet.fore+.74*max(0,-shift),pet.handSide>0?pet.curl:0).multiplyScalar(weight);
    }else{
      comb.set(0,0,0);loadL.set(0,0,0,0);loadR.copy(loadL);aftertouch.copy(loadL);
    }
    viseme.set(max(weight*(pet?.call||0),lifePose.voice||0,lifePose.chip||0,.32*(lifePose.puff||0)),
      max(weight*(pet?.nuzzle||0),.46*(lifePose.twitch||0)),
      weight*((pet?.flinch||0)+.39*(pet?.pleasure||0)),weight*(pet?.wave||0));
    // Plant, loose object and knot are drawn once in world space,
    // including during the camera blend and when the companion UI closes.
    const ground=GROUND;
    const distance=Math.hypot(v.x-camera.position.x,v.z-camera.position.z);
    // Project size accounts for the user's pinch zoom and the off-axis lens.
    const size=abs(camera.projectionMatrix.elements[5])*.24/max(.1,distance);
    near=weight>.03||(!weather.eco&&size>(near?.116:.137));
    const mesh=near?meshes.Birch:meshes.BirchLow;
    mesh.visible=true;mesh.position.set(v.x,ground,v.z);mesh.rotation.y=v.yaw;
    const detail=near?smooth((size-.138)/.067):0;
    if(detail>0){
      prepareCoat();
      // Full additional down for close views only. Add locks gradually
      // as their projected length becomes visible, using the same draw.
      const reach=smooth((size-.195)/.27)*(.58+.42*smooth((size-.77)/.44));
      fine.geometry.instanceCount=dict.Birch.guides+Math.round(dict.Birch.silk*reach);
      fine.visible=true;fine.position.copy(mesh.position);fine.rotation.y=v.yaw;
    }
    world.makeRotationY(v.yaw).setPosition(mesh.position);inverse.copy(world).invert();
    const f=v.pose,rest=v.mode==='rest',walk=min(1,v.speed*2.7);
    if(newCat){loaf=knead=sleep=look=ear=sniff=eyeAim=care=extend=pitch=prick=0;licking=false;flex.set(0,0,0,0)}
    const alert=v.attend>0||e.alarm>.03;
    const ease=(current,value,k)=>current+(value-current)*(-Math.expm1(-k*dt));
    const lights=v.skyLook;
    const attention=alert||v.watching>0||!!lights;
    sleep=ease(sleep,v.act==='nap'&&!alert&&rest?1:0,alert?8:1.93);
    sniff=ease(sniff,v.act==='sniff'&&rest&&!attention?1:0,3);
    const aimPoint=lights||v.target;
    const track=aimPoint?.x!==undefined?Math.atan2(v.z-aimPoint.z,aimPoint.x-v.x)-v.yaw:0;
    const focus=attention&&aimPoint?.x!==undefined?max(-.73,min(.73,Math.atan2(sin(track),cos(track)))):(v.focus||0);
    const follow=attention&&rest&&aimPoint?.y!=null;
    const altitude=follow?Math.atan2(aimPoint.y-ground-.236,max(.3,Math.hypot(v.x-aimPoint.x,v.z-aimPoint.z))):0;
    pitch=ease(pitch,min(.37,max(-.19,altitude)),7.);
    prick=ease(prick,alert?1:attention?.42:0,attention?11:2.5);
    const distant=focus*(v.act==='wash'?.05:v.act==='scan'||attention?1:.37)*(rest?1:.14);
    // Follow the optical axis of each of the three close-up cameras.
    const lensOffset=Math.atan2(v.z-camera.position.z,camera.position.x-v.x)-v.yaw;
    const yawToLens=weight?Math.atan2(sin(lensOffset),cos(lensOffset)):0;
    const faceLens=max(-.46,min(.46,yawToLens*.78));
    const interest=weight*(v.watching>0&&!pet?.touch&&!pet?.toy ? .56 : 0);
    const familiarAim=distant*(1-weight+interest)+(weight-interest)*((pet?.turn||0)+faceLens+.19*(pet?.glance||0)+.18*(pet?.shy||0))-.26*affection+.17*sign*expect;
    const glance=v.outing==='look'?sampleAction(v.tracks.peekBack,min(1,(t-v.turnBack)/2.25)):0;
    const target=familiarAim*(1-attentionToField)+(dsc?.look||0)*attentionToField+.18*glance*(v.peekSide||-1)+.39*preTurn;
    pitch+=glance*(.087-pitch)*min(1,dt*6.4);
    pitch+=((dsc?.up||0)-pitch)*attentionToField*min(1,dt*18);
    eyeAim=ease(eyeAim,target+weight*(pet?.focus||0)*.34,24);
    look=ease(look,(1-sleep)*target,attention?6.8:3.96);
    ear=ease(ear,alert?.54:0,7.);
    const since=t-v.eventAt;
    const freeze=v.paused&&!alert&&t-v.paused.at<.31;
    care=ease(care,freeze?care:v.act==='wash'&&rest?smooth(since*1.52)*smooth((v.next-t)*1.9):0,9);
    const wash=care;
    const elapsed=v.paused?.phase??since;
    const cycle=sin(5.3*elapsed+.44*sin(elapsed*.91));
    const groom=wash*smooth(.5+.5*cycle);
    extend=ease(extend,rest&&v.act==='stretch'?smooth(since)*smooth(v.next-t):0,5);
    const stretch=extend;
    const breathing=v.breath??(t*2.12),resp=.78*sin(breathing)+.22*sin(2*breathing-.51);
    const quiet=rest&&!alert;
    loaf=ease(loaf,quiet&&(v.act==='loaf'||v.act==='nap')?1:0,alert?6.7:2.46);
    knead=ease(knead,quiet&&v.act==='knead'?smooth(since*1.7)*smooth((v.next-t)*1.65):0,6.2);
    const press=sin(5.61*since+.2*sin(since*2.74));
    const softEyes=quiet&&v.act==='notice'?.105+.041*resp+.047*(1-(v.life?.energy??.6)):0;
    const content=softEyes+loaf*(.28+.129*resp)+knead*.21;
    const slow=v.slowBlink?(v.closure||0):0;
    const blink=v.closure||0;
    const light=(1-(u.uNight?.value??0))*(u.daylightGain.value*.48+.91*(u.beam?.value.x??.5));
    const whiff=max(v.scent||0,trace.y,weight*(pet?.breatheIn||0));
    // Contact state comes from the preceding solved frame. Filtering
    // separates the clavicular skin slide from the heavier rib cage.
    const left=paws[0].support?1:0,right=paws[1].support?1:0;
    const bracing=(pet?.support||0)*weight;
    const drop=(hop?.land||0)*.74+.25*load[0]+.38*f*(1.-down);
    const leanAxis=.38*walk*sin(v.beat||0)+bracing*.67+.18*(v.turnRate||0);
    stance.x=ease(stance.x,min(1.13,max(0,drop+left*.44+leanAxis)),14);
    stance.y=ease(stance.y,min(1.13,max(0,drop+right*.44-leanAxis)),14);
    stance.z=ease(stance.z,min(1,max(-1,1.04*look+.31*leanAxis+.24*preTurn)),9);
    stance.w=ease(stance.w,.35*(lifePose.listen||0)+.31*inspect+.52*(lifePose.puff||0)+whiff*(.77+.23*sin(21*t))+.35*prick+.15*sniff,23);
    const airLift=(v.windSense||0)*sniff;
    const cheekLift=.077*weight*(pet?.pleasure||0)+.075*(1-prick)*max(0,-pitch)+.15*weight*(pet?.sniffHand||0);
    const closed=max(cheekLift,.998*sleep,.74*bunt,.6*(pet?.yawn||0),blink,.95*groom,(v.squint||0)*.48,content);
    // Slow expansion in dim light. Constriction is faster, with a small
    // sympathetic response when the cat detects sudden movement.
    const opening=.984+.21*attentionToField+1.09/(1+light*2.37)+.13*expect+.215*prick+weight*(pet?.pupils||0);
    pupil=newCat?opening:ease(pupil,opening,opening<pupil?4.78:1.67);
    const awning=e.shelter;
    if(awning){
      const dx=awning.x-v.x,dz=awning.z-v.z;
      mat.uniforms.denLocal.value.set(dx,dz,smooth((1.02+dx)*3)*smooth((.26-abs(dz))*9)*smooth((.34-dx)*7));
    }else mat.uniforms.denLocal.value.z=0;
    const roof=awning?smooth((.71-max(abs(v.x-awning.x),1.09*abs(v.z-awning.z)))*3.3):0;
    // Three samples along the sun ray soften the moving penumbra at the
    // sill and hood. One calculation per pose, shared by both coat passes.
    const sun=u.sunDir?.value,foot=u.bodyFoot?.value;
    if(sun&&foot){
      let shade=0;
      for(let j=1;j<=3;j++){
        const len=.35*j/max(.22,sun.y);
        const gap=max(abs(v.x+len*sun.x)-foot.x,abs(v.z+len*sun.z)-foot.y);
        shade=max(shade,smooth((.26-gap)/.58));
      }
      mat.uniforms.carShade.value.set(shade,smooth(1-max(abs(v.x)-foot.x,abs(v.z)-foot.y)/2.3));
    }
    mat.uniforms.underEaves.value=roof;
    face.set(closed,pupil,(1-roof)*snow,min(1,(v.dampness||0)+air.wet*(.15-.085*roof)));
    nappe.set(.35*resp+.47*prick+min(1,air.wind||0)*sin(3*t),detail,whiff);
    soft.set(resp,f, .17*resp+.39*sniff+.49*whiff+.37*ear+.19*prick-.56*sleep,walk*sin((v.beat||0)-.87));
    const fixY=pet?pet.eyeY:0,fixX=pet?pet.eyeX:0;
    // Positive head yaw looks towards negative local Z, while the iris
    // offset is expressed along the outward horizontal of each cornea.
    gesture.set(max(-.26,min(.26,(eyeAim-look)*1.13*(1-weight)
        +weight*(.59*(look-target)-fixX+.11*sign))),
      min(.24,max(-.24,-.012+weight*fixY-.128*sniff+.163*airLift-.16*wash+.42*(altitude-pitch))),
      .062*blink*(1.-closed)+.024*whiff*sin(t*10.4)+.022*(v.earFlick||0)+weight*(pet?.focusSide||0)*
        (.121*(pet?.cheek||0)+.092*(pet?.twitch||0))*(1.-closed),max(smooth((groom-.52)*2.26),lifePose.lap||0,lifePose.blep||0));
    gesture.x*=1-.81*inspect;gesture.y-=.074*inspect;
    if(attentionToField>.01){
      gesture.x+=attentionToField*(max(-.24,min(.24,eyeAim-look))-gesture.x);
      gesture.y+=attentionToField*(max(-.22,min(.22,(dsc.up-pitch)*.5+.19*dsc.up))-gesture.y);
    }
    // Trigger on contact once, including when reflections reuse this pose.
    if(gesture.w>.89&&!licking&&wash>.8&&!alert){
      licking=true;e.emit('lick',v.x+.24*cos(v.yaw),ground+.16,v.z-.24*sin(v.yaw),.74);
    }else if(gesture.w<.24)licking=false;
    coat.fromArray(dyes[0]);
    // Duck under the crosspiece, unload the spine after the ears are
    // through. The pad targets stay fixed while the shoulder girdle drops.
    const clearance=awning?max(0,v.x-awning.x):5;
    const tuck=mat.uniforms.denLocal.value.z*smooth((.84-f)/.61)*smooth((.76-clearance)/.24);
    const sway=.012*walk*sin((v.beat||0))+.0071*knead*press;
    const lean=(pet?.roll||0)*weight*sign*(1.-down);
    const support=weight*(pet?.support||0),braced=weight*(pet?.fore||0);
    const preLoad=weight*(pet?.palm?sampleAction(v.tracks.brace,min(1,(t-pet.downAt)*1.55)):0)*(pet?.handSide||0);
    const transfer=.73*support+.27*preLoad+.47*pounce*(leftPaw?-1:1);
    const settleWeight=(v.life?.calm??.66)*loaf;
    B.makeRotationX(-.084*pawLift+.41*lean-.077*transfer+joint[0]);
    B.multiply(A.makeRotationY(joint[1]-.094*preTurn));
    B.multiply(A.makeRotationZ(.038*f+joint[2]+.069*rise+.051*sit-.125*stretch-.076*loaf+.023*knead*press+.039*(load[1]-load[0])));
    B.scale(a.set(1+.046*stretch,1+.012*resp,1));
    bones[0].copy(B).setPosition(reach*.55,-.101*f-.008*loaf-.004*settleWeight-.0056*abs(transfer)+.0031*resp+.0066*walk*cos(2*(v.beat||0)+.28),sway-.033*lean-.022*transfer+.009*affection);
    bones[0].elements[12]+=.019*shiftLoad-.027*startle;
    bones[0].elements[14]-=.014*pawLift;
    const brush=v.archWide||0;
    bones[0].elements[13]+=-.042*tuck+.019*(v.cushion||0)+.013*brush-.007*shiftLoad-.005*min(1,abs(v.accel||0)*.54)*walk;
    bones[0].elements[14]+=.008*brush*sin(4.7*t)-.006*walk*sin((v.beat||0)-.63);
    bones[0].elements[13]-=.005*(load[0]+load[1]);
    bones[0].elements[14]+=.007*load[3];
    bones[0].elements[12]+=.013*rise-.017*sit;
    if(hop){
      bones[0].elements[13]+=hop.arc-.049*hop.load-.043*hop.land;
      bones[0].elements[12]+=.021*hop.land-.022*hop.load;
      bones[0].elements[14]+=.009*hop.load*sin(t*21);
    }
    bones[0].elements[13]-=.017*(curled+pillow+long)+.008*sleep*(1.-down);
    bones[0].elements[12]+=.031*long-.021*curled;
    bones[0].elements[13]-=.013*sit+.007*abs(preTurn);
    bones[0].elements[14]+=.011*v.pivotLoad*sin((v.phaseTurn||0)*2*PI);
    rotate(1,joint[3],joint[4]+-napSide*.175*tuckHead+.137*preTurn+.177*glance*(v.peekSide||-1)-.046*walk*sin((v.beat||0)),.036*f+joint[5]-.094*sniff-.108*sleep+.009*resp-.025*load[0],0);
    bones[1].elements[12]+=reach*.37+.007*braced;
    bones[1].elements[13]+=-.012*tuck+.017*brush-.013*shiftLoad;
    bones[1].elements[13]-=.004*braced+.0027*(pet?.relax||0)*weight;
    rotate(2,joint[6]+.052*(lifePose.listen||0)+.078*(lifePose.brush||0)*(lifePose.pinSide||1)+napSide*(.16*pillow-.15*curled)-.227*affection+.065*sign*expect+weight*(pet?.nuzzle||0)*.126*(pet?.focusSide||sign)+weight*(pet?.tilt||0)-.014*sin(t*1.52)+.089*wash+(v.tilt||0)*(1-sleep),look*(1.-inspect)-.634*inspect+.15*startle+joint[7]+-napSide*.387*tuckHead-.24*wash,joint[8]+.15*startle+.094*curled+.16*long-.09+.13*(pet?.snuggle||0)-.164*expect+.126*bunt+weight*((pet?.nod||0)+.24*(pet?.chin||0)-.17*(pet?.flinch||0))+.054*ear-.46*sleep-.122*loaf-.064*slow-.49*sniff+.60*airLift+.052*whiff+pitch-.262*groom-.28*wash+.026*sin(1.39*t)-.035*walk*cos(2*(v.beat||0)),1);
    bones[2].elements[12]-=.026*startle;
    bones[2].elements[13]+=.013*startle;
    bones[2].elements[12]+=reach*.31+.016*bunt+.023*long-.021*curled;
    bones[2].elements[13]-=.042*pillow+.028*curled+.029*long;
    bones[2].elements[14]+=.016*napSide*tuckHead;
    bones[2].elements[14]+=.036*affection+.011*weight*(pet?.offerCheek||0)*(pet?.focusSide||1);
    bones[2].elements[13]+=-.009*tuck+.011*bunt-.023*expect-.009*nose+.005*pressIn;
    if(lifePose.sniff>.001&&e.garden?.hook){
      const hook=e.garden.hook;
      // Sniff a stationary point in the arc. Cap neck extension at 4 cm.
      a.set(hook.x+.049,ground+.262,hook.z-.111).applyMatrix4(inverse);
      offset.set(.348,.338,0).applyMatrix4(bones[2]);
      a.sub(offset).clampLength(0,.04).multiplyScalar(.9*lifePose.sniff);
      for(let k=0;k<3;k++){
        const delta=a.getComponent(k);
        bones[1].elements[12+k]+=.31*delta;
        bones[2].elements[12+k]+=delta;
      }
    }
    for(let j=0;j<2;j++){
      const dir=j?1:-1;
      rotate(35+j,dir*.13*(.5*bunt+.42*expect+.29*(v.scent||0)),
        dir*(.23*max(0,affection*dir)-.18*expect-.074*(pet?.wave||0)),.038*bunt,2);
    }
    for(let j=0;j<2;j++){
      const flick=(v.earSide===j?1:.17)*(v.earFlick||0)+.14*(v.dream||0)*sin(16*t+4*j);
      rotate(3+j,joint[9+j*3]+(j?1:-1)*(.289*tuck+.21*sleep+.127*loaf-.086*flick+.13*down+.17*(pet?.listen||0)),joint[10+j*3]+.34*eyeAim+(j?1:-1)*(.18*ear+.46*flick+.121*prick)+weight*(pet?.ear||0),joint[11+j*3]+.44*ear+.18*flick-.057*resp,2);
    }
    const foldTail=mat.uniforms.denLocal.value.z*sampleAction(v.tracks.drape,smooth((.62-clearance)/.53));
    for(let j=0;j<8;j++){
      const curl=foldTail*(1.-foldTail);
      const turn=(.53+.067*loaf)*f+.29*curl*(j<4?1:-.84)+(.017+.078*(v.tailBeat||0))*sin(2.09*t-.41*j)+.087*walk*sin(.5*(v.beat||0)-.41*j);
      const parent=j?4+j:0;
      const tailKey=j===0?15:j===3?18:j===7?21:-1;
      const angle=turn*(.39+j*.095)*sign+(.208*curled+.119*pillow)*sign-.26*long*sign+.105*load[4]+(tailKey>0?joint[tailKey+1]:0)-.044*preTurn;
      const drop=(tailKey>0?joint[tailKey+2]:0)+(-.103+.121*f)+.024*sin(2.5*t-.69*j)+(.141*loaf+.162*f)*(j<2?1:0)-.072*loaf*(j>4?1:0)
        +(j<2?.128:j<4?-.066:0)*sleep*(1-down);
      if(foldTail<.0001){rotate(5+j,0,angle,drop,parent);continue}
      const dir=a.fromArray(restArc[j]);
      dir.z=sign*(dir.z+.082*sin(1.92*t-j*.47)+.12*load[4]);
      dir.y+=.12*(1-f)+.27*(v.tailBeat||0)*smooth((j-3)/4);
      dir.transformDirection(local.copy(bones[parent]).invert());
      settleArc.setFromUnitVectors(tailEnds[j],dir);
      rot.setFromEuler(axis.set(0,angle,drop,'YXZ')).slerp(settleArc,foldTail);
      const pivot=base[5+j];
      A.makeRotationFromQuaternion(rot);
      b.copy(pivot).applyMatrix4(A);
      A.setPosition(b.subVectors(pivot,b));
      bones[5+j].multiplyMatrices(bones[parent],A);
    }
    
    function plant(point,front,side,i){
      const rug=mattress(e,point.x,point.z)>.04;
      if(!rug)e.track(point.x,point.z,v.yaw,i);
      landing(v,front,side);
      // One audible impact per load transfer. Quiet shifts on cloth
      // should not trill on a fast pivot or duplicate the kneading cue.
      if(hop){
        e.emit('pad',point.x,ground,point.z,front?.89:.61,front?.82:.73);
        v.stepSound=t;
      }else if((v.speed>.075||rug&&abs(v.turnRate)>.4)&&t-(v.stepSound??-1)>(rug?.23:.086)){
        v.stepSound=t;
        e.emit(rug?'rustle':'pad',point.x,ground,point.z,
          (rug?.22:front?.44:.28)*(.52+.64*v.speed)*(air.wet>.4&&!rug?1.25:1),rug?.71:front?1:.84);
      }
    }
    for(let i=0;i<4;i++){
      const id=13+i*3,o=paws[i],front=i<2,side=i%2?1:-1;
      const pad=o.sole.copy(base[id+2]);
      pad.x+=(front?.038:-.058)*f+.084*stretch*(front?1:-1);
      pad.z+=side*(front?.006:.018)*f;
      if(!front)pad.x+=.021*f;
      if(front&&pet&&!pet.toy&&!pet.palm&&side===pet.handSide&&side===pet.reachSide){
        pad.x+=.021*pressIn;
        pad.y+=.0125*max(0,nose-pressIn);
      }
      if(front){
        pad.x+=-.078*loaf+.031*knead+.014*sin(t*2.12+i)*knead;
        pad.z-=side*.037*loaf;
      }
      pad.x+=long*(front?.148:-.089)+(front&&side===napSide?.11*pillow:0);
      pad.z+=side*(.021*long+.014*pillow);
      if(front)pad.y+=.004*(v.dream||0)*max(0,sin(11*t+i));
      o.goal.copy(pad).applyMatrix4(world);
      padStep(e,v,o,i,dt,newCat,ground,plant);
      pad.copy(o.pin).applyMatrix4(inverse);
      if(front&&knead>.001){
        const raise=smooth((press*side+.18)/1.18);
        pad.y+=.032*knead*raise;
        pad.x+=.012*knead*raise;
        if(raise>.64)o.raised=true;
        if(raise<.025&&o.raised){
          o.raised=false;
          if(knead>.7)e.emit('pat',o.pin.x,ground,o.pin.z,.61);
        }
      }else o.raised=false;
      const activePad=pet&&front&&pet.handSide===side&&weight>.0001;
      let pitchPad=activePad?liftTarget(pet,weight*(1.-down),pad):0;
      if(pet&&front&&!pet.palm&&!pet.toy&&pet.handSide===side){
        const beg=(pet.stretchPaw+.51*bunt)*weight*max(0,side*pet.reachSide);
        const push=side===sign?(pet.push||0)*weight:0;
        pad.x+=.044*beg+.055*push;pad.y+=.034*beg+.019*push;pad.z+=side*.096*push;pitchPad+=.31*beg+.077*push;
      }
      // Fold the forepaws and alternate the rear legs as the cat rolls.
      if(down>0){
        const rhythm=sin(t*(front?3.72:4.38)+side*1.81)*(1.-.93*sleep)+sleep*side*.37;
        const hug=((pet?.bellyPress||0)+.13*(pet?.rollVariant||0))*down;
        pad.x+=down*(front?-.047+.026*rhythm:-.011+.034*rhythm);
        pad.y+=down*(front?-.063+.024*rhythm:-.048+.028*rhythm);
        pad.z+=side*(front?.012*down-.026*hug:.018*down);
        pitchPad+=down*(front?.41-.34*rhythm:.28+.16*rhythm);
      }
      if(i===(v.washSide===1?1:0)&&wash>0){
        // Resolve the tip of the moving tongue in body space. Hold the
        // dorsal side of the paw just under it, including head tilt and
        // breathing. A cheek wipe happens on alternate return strokes.
        muzzle.set(.322+.021*gesture.w,.315-.009*gesture.w,0).applyMatrix4(bones[2]);
        const wipe=smooth((-cycle-.26)*1.39)*smooth(.5+.67*cos(since*2.65));
        pawTarget.copy(muzzle);
        pawTarget.x-=.016+.026*(1-groom);
        pawTarget.y-=.011+.027*(1-groom)-.065*wipe;
        pawTarget.z+=side*(.014*(1-groom)+.026*wipe);
        // A raised paw folds at the carpus. Keep its long axis partly
        // aligned to the forearm; a horizontal paw pinches the inner wrist.
        pawTarget.x-=.007*wipe;
        pawTarget.y-=.012+.007*wipe;
        pad.lerp(pawTarget,wash);
        pitchPad+=wash*(.57+.23*wipe+.079*groom);
      }
      const silkPaw=i===1&&pawLift>.001;
      if(silkPaw){
        const end=e.garden.fringe;
        if(v.ribbon&&end){
          pawTarget.set(end.x,end.y+ground,end.z).applyMatrix4(inverse);
          // Freeze the reach when the claw releases the tassel.
          const hold=v.ribbon.swats;
          if(!hold){
            const arc=sin(PI*pawLift);
            o.reachPoint??=new T.Vector3();
            o.reachPoint.set(min(.293,pawTarget.x-.029)-.025*arc,
              min(.247,pawTarget.y-.010)+.044*arc,max(.047,min(.224,pawTarget.z))-.031*arc);
          }
        }
        if(o.reachPoint){pad.lerp(o.reachPoint,pawLift);pitchPad+=.87*pawLift}
      }
      const huntPaw=front&&pounce>.001&&side===dsc.side;
      if(huntPaw){
        // Pad centre in the rest rig is 18 mm ahead of the wrist. Aim the
        // skin contact, preserving lateral separation from the other leg.
        const h=dsc.lift,shake=dsc.flick;
        const y=dsc.object?.kind==='Pearl'?.002:.005;
        pawTarget.set(dsc.x-.018-.043*h/.116+shake*.51,
          .030+y+h, dsc.z+side*dsc.twist+shake);
        pad.lerp(pawTarget,pounce);
        pitchPad=pitchPad*(1.-pounce)+h*2.43;
      }
      // Signed excursion from reach and load, independent on every side.
      // Compute after planting so the kinetic chain terminates at the same
      // world contact. A slow recovery damps the reversal at toe-off.
      const strideShift=(pad.x-base[id+2].x-(front?.038:-.058)*f)*7.34;
      const lift=max(0,pad.y-.034)*9.2;
      const pull=min(1,max(-1,strideShift+lift+(front?.21:-.12)*stretch-.16*loaf));
      const tension=ease(flex.getComponent(i),pull,12.6);
      flex.setComponent(i,tension);
      leg.copy(base[id]).applyMatrix4(bones[0]);
      leg.x+=.006*tension+.037*joint[26+i*3];
      leg.z+=.06*joint[24+i*3]+(front?-.009:.012)*preTurn;
      leg.y+=(front?.007:-.003)*tension;
      // Solve two rigid segments. Excess reach is taken up by translation
      // at the shoulder girdle / pelvis, never by scaling the forearm.
      const grooming=i===(v.washSide===1?1:0)?wash:0;
      const wave=activePad?pet.wave*weight*(1.-pet.toyReach):0;
      const bend=front?max(grooming,down,wave,silkPaw?pawLift:0,huntPaw?pounce:0):down;
      leg.z+=side*(.008*bend+.004*tension);
      leg.x+=(front?1:-1)*(.009*bend+.011*stretch);
      leg.y+=.009*bend;
      // A raised paw cannot cross the sternum or kneel inside its partner.
      if(front&&!huntPaw&&down<.01){
        const walking=v.mode==='enter'||v.pivoting;
        if(!walking||!o.support)pad.z=side*max(walking?.011:.044-.027*grooming,pad.z*side);
        if(pad.y>.089){
          const guard=smooth((pad.y-.089)/.067);
          pad.x+=max(0,.19+.025*grooming-pad.x)*guard*(1.-.9*loaf);
        }
      }
      const U=base[id+1].distanceTo(base[id]),R=base[id+2].distanceTo(base[id+1]);
      const span=offset.subVectors(pad,leg).length();
      offset.multiplyScalar(1/max(.00001,span));
      if(span<.00001)offset.set(0,-1,0);
      const length=min(U+R-.0019,max(.064,span));
      leg.copy(pad).addScaledVector(offset,-length);
      const along=(U*U-R*R+length*length)/(2*length);
      const elbow=Math.sqrt(max(0,U*U-along*along));
      const signPole=front?1:-1;
      tmp.set(offset.y*signPole,-offset.x*signPole,side*(.135+.195*bend));
      tmp.addScaledVector(offset,-tmp.dot(offset));
      if(tmp.lengthSq()<.00001)tmp.set(-signPole,0,0);
      knee.copy(leg).addScaledVector(offset,along).addScaledVector(tmp.normalize(),elbow);
      align(id,leg,knee);align(id+1,knee,pad);
      const digit=bones[id+2];
      if(pitchPad>.001){
        digit.makeRotationZ(pitchPad);
        digit.multiply(A.makeRotationX(side*min(1,pitchPad)*(.114-.281*(pet?.squeeze||0))));
        digit.setPosition(a.copy(base[id+2]).applyMatrix4(digit).negate().add(pad));
      }else digit.makeTranslation(a.subVectors(pad,base[id+2]));
      if(front)wristPose(bones,base,side,i,id,pad,pitchPad,huntPaw?digits:grooming>.01?.32*grooming:activePad?pet.curl:down*.42,
        huntPaw?digits*.62:activePad?pet.squeeze:0,t*.91);
      if(front){
        const scapula=bones[37+i];
        // Slide along the rib cage instead of rotating the shoulder in place.
        const lift=(i?stance.y:stance.x)-.4;
        const shift=.185*walk*sin((v.beat||0)-.6)*(i?-1:1)+.128*lift;
        delta.makeRotationZ(shift);
        tmp.copy(base[37+i]).applyMatrix4(scapula);
        delta.setPosition(a.copy(tmp).applyMatrix4(delta).negate().add(tmp));
        scapula.premultiply(delta);
        scapula.elements[12]+=.013*shift+.027*joint[38+3*i];
        scapula.elements[13]+=.015*lift;
        scapula.elements[14]+=side*.006*lift;
        scapula.elements[13]+=.043*joint[36+3*i];
      }
      if(silkPaw&&v.ribbon)pawCatch(e,v,a.set(.18,.018,.074).applyMatrix4(digit).applyMatrix4(world));
      if(activePad){
        a.set(.171,.003,side*.074).applyMatrix4(digit);
        // Keep a short trajectory of the offered palm in cat space. Repeated
        // passes of the same pose (reflections, diagnostics) add no samples.
        if(pet.palm&&pet.wave>.52){
          const samples=pet.padTrail??=new Float64Array(48);
          if(!pet.padCount||samples[(pet.padCount-1)%12*4]!==t){
            const k=pet.padCount++%12*4;
            samples[k]=t;samples[k+1]=a.x;samples[k+2]=a.y;samples[k+3]=a.z;
          }
        }
        if(down<.02)contact(v,e,side,a);
      }
    }
    if(v.micro){
      const n=v.micro.muzzle??={};
      a.set(.348,.338,0).applyMatrix4(bones[2]).applyMatrix4(world);
      n.x=a.x;n.y=a.y;n.z=a.z;n.at=t;
      if(v.ribbon)noseCatch(e,v,n);
      const back=v.micro.spine??={};
      a.set(-.065,.336,0).applyMatrix4(bones[0]).applyMatrix4(world);
      back.x=a.x;back.y=a.y;back.z=a.z;
    }
    if(down>.00001)turnOver(bones,roll>0?v.rollSide:sign,down,swirl,pet?.softness||.19,roll>0?down:pet.fold,v.tracks);
    const trail=smooth(max(sleep,down*2.06))*(1.-mat.uniforms.denLocal.value.z);
    if(trail>.001)settleTail(trail,v.rollSide||sign,.38+.57*curled+.19*pillow-.36*long,
      smooth(down*1.8),max(v.dream||0,v.tailBeat||0),t);
    for(let i=0;i<4;i++){
      const front=i<2,side=i%2?1:-1;
      a.set((front?.153:-.153)+.018,.004,side*.074).applyMatrix4(bones[15+3*i]).applyMatrix4(world);
      if(front&&pounce>.91)land(v,e,side,a);
      if(front&&dsc?.lastContact?.kind==='Pearl'&&side===dsc.lastContact.side&&t-dsc.lastContact.t<.86){
        const pad=dsc.wetPad??={};
        pad.x=a.x;pad.y=a.y;pad.z=a.z;pad.at=t;
      }
      if(v.speed>.08)e.leaves?.brush(v,a,side);
      u.paw.value[i].set(a.x,a.z,max(0,min(1,(.055+ground-a.y)*21)));
    }
    // Project a single target into the current head frame AFTER shoulder,
    // roll and gaze animation. Limit convergence for a finger on the nose.
    const quarry=attentionToField>.35&&dsc?.fixation&&!pet?.touch?dsc.fixation:
      attention&&v.target?.x!=null?v.target:null;
    let fixBlend=0;
    if(quarry){
      fixation.set(quarry.x,quarry.y??.21,quarry.z);
      fixBlend=attentionToField>.35?attentionToField:.69;
    }else if(weight>.001||v.ackAt&&t-v.ackAt<1.3){
      fixation.copy(camera.position);fixBlend=weight>.001?weight:smooth((1.3-t+v.ackAt)*2);
    }
    if(fixBlend>0){
      fixation.applyMatrix4(inverse).applyMatrix4(headInverse.copy(bones[2]).invert());
      if(pet?.touch||pet?.offer){
        fixation.z+=fixX*1.5*max(.24,fixation.x-.302);
        fixation.y+=fixY*1.45*max(.24,fixation.x-.302);
      }
    }
    const runEyes=newCat?1:-Math.expm1(-26*dt);
    for(let j=0;j<2;j++){
      const s=2*j-1,dist=max(.26,fixation.x-.302);
      const dx=s*.49*Math.atan2(fixation.z-.042*s,dist);
      const dy=.43*Math.atan2(fixation.y-.355,dist);
      const u=max(-.238,min(.238,-s*gesture.x*(1-fixBlend)+dx*fixBlend));
      const h=max(-.207,min(.217,gesture.y*(1-fixBlend)+dy*fixBlend));
      ocular.setComponent(j*2,ocular.getComponent(j*2)*(1-runEyes)+u*runEyes);
      ocular.setComponent(j*2+1,ocular.getComponent(j*2+1)*(1-runEyes)+h*runEyes);
    }
    v.optics=ocular;
    u.stray.value.set(v.x,v.z,1+down-min(.71,5.81*(hop?.arc||0)));
    if(u.catCast){
      a.set(.229,.34,0).applyMatrix4(bones[2]).applyMatrix4(world);
      u.catCast.value.set(cos(v.yaw),-sin(v.yaw),a.x,a.z);
      a.copy(base[11]).applyMatrix4(bones[11]).applyMatrix4(world);
      u.tailCast.value.set(a.x,a.z,max(0,1.-a.y*4.75));
    }
    v.rig=bones;
    v.guard=detail;v.pupil=pupil;v.pitch=pitch;
    v.lod=near?1:0;v.blink=face.x;v.sleep=sleep;v.y=ground;
    v.paws=paws;v.loaf=loaf;v.knead=knead;v.look=look;v.gaze=gesture.x;v.tongue=gesture.w;
  }
  const dummy=new T.Object3D(),ink=new T.Color();
  
  function put(m,x,y,z,yaw,pitch,bank,size,phase,wave,dip){
    dummy.position.set(x,y,z);dummy.scale.setScalar(size);
    dummy.rotation.set(bank,yaw,pitch,'YXZ');dummy.updateMatrix();
    m.setColorAt(m.count,ink.setRGB(phase,wave,dip));
    m.setMatrixAt(m.count++,dummy.matrix);
  }
  function waders(e,air,c,t){
    const bird=meshes.Reed,duck=meshes.Teal,school=u.brood.value;
    bird.count=duck.count=0;
    for(const v of school)v.w=0;
    if(!e.quiet){
      const d=e.ducks;
      if(d){
        // Cross the open water once. Slow down to feed behind the reeds.
        // Approach and departure follow separate curves, outside the three lenses.
        const f=smooth(d.age/7),end=smooth(1-d.left/7);
        const leg=d.age/d.length;
        const dir=d.variant<.5?1:-1;
        const a=1.48+dir*((leg-.5)*2.37-1.49*(1-f)+1.49*end+.17*sin(leg*PI*2));
        const peek=.14+.86*abs(cos(leg*PI));
        const brood=d.brood;
        const count=c.eco?2:brood?4+Math.floor(d.bias*2):1+Math.floor(3*d.bias);
        for(let i=0;i<count;i++){
          const k=i*2.91+1.87*d.hue;
          // Young birds spread out to forage, then close ranks. Keep
          // longitudinal separation even when the party turns downwind.
          const loose=1.-peek, small=brood&&i>0;
          const drift=.061+.23*loose;
          const radius=15.19+.53*sin(a*4)+drift*sin(t*.48+k)+
            (i?((i%2)*2-1)*(.11+.27*loose):0);
          const angle=a-dir*((brood?.049:.061)*i+.005*sin(.69*t+k)+.006*loose*i);
          const x=-radius*sin(angle),z=-radius*cos(angle);
          const y=GROUND+.019*sin(.38*x+.74*z+1.25*t)+.011*sin(-.81*x+.34*z-1.8*t);
          const size=small?.43+.086*d.bias+.043*cos(k):.9+.13*d.hue;
          const reach=sin(t*(.739+.043*i)+k+.23*sin(.39*t));
          const dip=Math.pow(max(0,reach),9)*loose;
          const rate=dir*((2.37+1.068*cos(leg*PI*2))/d.length+.00345*cos(.69*t+k));
          const lateral=2.12*cos(a*4)*rate+drift*.48*cos(t*.48+k);
          const yaw=angle+(dir>0?PI:0)-Math.atan2(dir*lateral,max(.24,abs(rate)*radius))+.044*sin(t*.77+k);
          if(!i)observe(e,'duck',x,y,z);
          put(duck,x,y-.038*dip,z,yaw,.041*sin(t*2.3+k)-.32*dip,.073*sin(1.4*t+k),size,t*3.6+k,i&&brood?-.91:-.05,-1.07*dip);
          school[i].set(x,z,yaw+PI,size*peek*(1-.63*dip));
          if(!i&&dip>.54&&!d.called){d.called=true;e.emit('water',x,y,z)}

        }
      }
      const h=e.heron;
      if(h){
        const count=c.eco?1:h.variant>.59?2:1;
        for(let i=0;i<count;i++){
          const r=24+3*h.hue+1.56*i;
          const dir=h.bias<.49?-1:1;
          const angle=1.39+dir*(5.81*(h.phase-.5)-.061*i);
          const x=-r*sin(angle),z=-r*cos(angle);
          const hull=u.actorPose?.river?.trip;
          const near=hull?max(0,1-Math.hypot(x-hull.x,z-hull.z)/11):0;
          const glide=sin(h.age*.91+i+h.hue*3.14)+.39*cos(h.age*1.81+h.bias*6.28);
          const flap=.059+.84*smooth(.27+glide)+.17*air.gust;
          const beat=13.26*h.age+i*2.9+.44*sin(h.age*1.64+i);
          const y=3.1+.52*sin(angle*2.91)+h.hue+.55*i+.11*flap*cos(beat)+2.75*near*near+.4*air.gust;
          if(!i)observe(e,'heron',x,y,z);
          put(bird,x,y,z,angle+(dir>0?PI:0)+.15*air.wind,.039*sin(h.age),.13*dir,.92,beat,flap,-.1);
          if(h.phase>.34&&!h.called){e.emit('wing',x,y,z,.83);h.called=true}
        }
      }
    }
    for(const m of [bird,duck]){
      m.visible=m.count>0;
      if(m.count)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
    }
  }
  // The stone apron is between the lens and the shore. A reflection
  // ray to a paw on that apron intersects the floor before the water.
  // Wet stones sample the bank pass too, but their roughness filters out
  // flyaways. Reuse the same bone palette without advancing behaviour.
  let saved=0;
  function mirror(begin,wet){
    const hi=meshes.Birch,lo=meshes.BirchLow;
    if(begin){
      saved=(+hi.visible)|(+lo.visible<<1)|(fine?.visible?4:0);
      if(!saved)return;
      if(hi.visible&&wet){
        lo.position.copy(hi.position);lo.quaternion.copy(hi.quaternion);
        lo.scale.copy(hi.scale);
      }
      hi.visible=false;lo.visible=wet;
      if(fine)fine.visible=false;
    }else if(saved){
      hi.visible=!!(saved&1);lo.visible=!!(saved&2);
      if(fine)fine.visible=!!(saved&4);
      saved=0;
    }
  }
  function place(e,a,c,view,t){
    cat(e,a,view,c,u.snowBed.value.x);
    waders(e,a,c,t);
    e.duckCount=meshes.Teal.count;e.heronCount=meshes.Reed.count;
  }
  // Link the separate transparent program behind the loading curtain.
  // Keep lazy allocation for economy devices and late data arrivals.
  function prepareCoat(){
    return fine??=guardCoat(dict.Birch,mat,root,dispose);
  }
  return {place,mirror,prepareCoat};
}

// Four pads and the metacarpal pad share a single instanced draw. A
// fresh track slowly fills under snowfall, wet tracks evaporate faster.
function trail(root,dispose,u){
  const g=new T.PlaneGeometry(.067,.055).rotateX(-PI/2);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`varying vec3 tint;varying vec2 q;
      void main(){tint=instanceColor;q=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 tint;varying vec2 q;
      void main(){
        float d=length((q+vec2(.083,0.))*vec2(1.2,.96))-.181;
        for(int i=0;i<4;i++){
          float x=float(i)-1.5;
          d=min(d,length((q-vec2(.206-.039*x*x,x*.172))*vec2(.857,1.))-.073);
        }
        float a=1.-smoothstep(-.032,.034,d);
        gl_FragColor=vec4(mix(vec3(.019,.028,.039),vec3(.093,.153,.245),tint.g),a*tint.r);
      }`});
  const print=new T.InstancedMesh(g,m,32);
  print.frustumCulled=false;print.name='Dissolving tracks';
  print.visible=false;root.add(print);const stamp=new T.Object3D(),color=new T.Color();
  dispose.push(g,m,print);
  return e=>{
    print.count=0;
    if(!e.quiet)for(const p of e.prints){
      stamp.position.set(p.x,GROUND+.0035,p.z);stamp.rotation.y=p.yaw;
      stamp.updateMatrix();print.setMatrixAt(print.count,stamp.matrix);
      print.setColorAt(print.count++,color.setRGB((1-p.age/p.ttl)*(p.ice?.59:.28),p.ice?1:0,0));
    }
    print.visible=print.count>0;
    if(print.count)print.instanceMatrix.needsUpdate=print.instanceColor.needsUpdate=true;
  };
}
export function estuary(root,u,dispose){
  let dead=false,update,task;const tracks=trail(root,dispose,u);
  dispose.push({dispose:()=>dead=true});
  function prepare(){
    if(task)return task;
    library??=rawSurvey('garden/marmalade-150.dat').then(decode).catch(err=>{library=null;throw err});
    return task=library.then(d=>{if(!dead)update=puppet(u,d,root,dispose)}).catch(err=>{
      task=null;console.warn('Animal detail deferred',err);
    });
  }
  return {prepare,prime:()=>!dead&&update?.prepareCoat(),mirror(begin,wet){update?.mirror(begin,wet)},place(c,view){
    const a=u.airState.value,e=a.ecology;
    if(!e)return;
    if(update)update.place(e,a,c,view,u.uTime.value);
    tracks(e);
  }};
}


