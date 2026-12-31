// Blade coordinates are local to the folded surface. Woody stems, insects
// and other opaque meshes use (0,0). Fade details before they alias.
export const leafSurface=`
varying vec2 bladeCoord;
vec3 tissue(vec3 baseColor,vec3 V,vec3 N,float back,float rain){
  float petal=step(.5,bladeCoord.x);
  float x=(bladeCoord.x-.2465-.508*petal)*4.30108;
  float h=bladeCoord.y, d=abs(x);
  float span=max(fwidth(x),.003);
  float scale=1.-smoothstep(.09,.84,span);
  float rib=1.-smoothstep(.019,.051+span,d);
  float f=8.*h-2.4*d+.57*d*d;
  float lines=(1.-smoothstep(.02,.19,abs(fract(f)-.5)))*(1.-smoothstep(.21,.66,fwidth(f)));
  float satin=.5+.5*cos(25.*x+3.*h);
  float skin=mix(.17*rib+.092*lines-.05*d,.145*satin+.21*h-.084,rain*.042+petal*(1.-rain*.042));
  float rim=pow(clamp(1.-dot(N,V),0.,1.),3.)*max(0.,-back);
  vec3 warm=vec3(1.17,1.046,.84);
  vec3 tint=baseColor*(.79+.23*h+.09*d+skin*scale)*mix(vec3(1.),warm,.44*h+.47*rim);
  return mix(baseColor,tint*(1.+.31*rim),step(.006,bladeCoord.x));
}`;

// Same bend as habitat's vertex stage, including gust, precipitation
// and yaw. No scene traversal or per-frame raycasts for nectar stops.
export function nectarPoint(p,tip,t,flow,gust,snow,out){
  const [x,h,z]=tip,c=Math.cos(p.angle),s=Math.sin(p.angle);
  const bend=flow.z*(.13+.24*gust+.071*Math.sin(2.12*t-p.x*flow.x-p.z*flow.y+h+p.angle));
  const d=h*h*bend;
  out.x=p.x+p.size*(c*x+s*z+flow.x*d);
  out.z=p.z+p.size*(c*z-s*x+flow.y*d);
  out.y=p.y+p.size*(h-h*h*(.08*flow.w+.16*snow));
  return out;
}
