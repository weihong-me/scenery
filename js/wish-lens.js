// One dolly from the plaza, then lock the lens through the dedication and portrait.
function ease(t,a,b){
  const x=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return x*x*x*(10+x*(6*x-15));
}
export function wishLens(out,time,city,reduce){
  const move=reduce?1:ease(time,.12,5.64);
  const travel=4*move*(1-move);
  out.radius=-6.6+(1-move)*12.9;
  // Settle before the lettering begins. No second camera reversal.
  out.pan=(city?-1:1)*(travel*(city?2.14:1.62));
  out.height=1.78+(city?.56:-.42)*(1-move)+travel*(city?.66:-.48);
  out.zoom=1-(city?.087:.059)*(1-move)+.014*travel;
  out.tilt=(city?-1.8:-1.29)*(1-move);
  return out;
}
