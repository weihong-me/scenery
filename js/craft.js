import {joinery} from './craft-data.js';
import {facades} from './facade-data.js';

// Bake transforms into the existing opaque draw. Coordinates in the
// Blender catalogue are millimetres. CG and shadow pass share the faces.
export function craft(face,id,x,y,z,turn=0,w=1,h=w,d=w,gain=1){
  const [points,faces,palette]=joinery[id]||facades[id],co=Math.cos(turn)*.001,si=Math.sin(turn)*.001;
  const v=points.map(([a,b,c])=>[x+a*w*co+c*d*si,y+b*h*.001,z-a*w*si+c*d*co]);
  for(const [a,b,c,e,k] of faces)face(v[a],v[b],v[c],v[e],palette[k],gain);
}
