// Metres, Y up. The vehicle origin is the centre of the display plaza.
export const GROUND=.017, SHORE=12, FAR_BANK=68;

// Both reflection passes must invert the same off-axis projection, including
// the vertical framing offset used on wide displays.
export function mirrorView(mirror,camera,direction){
  mirror.copy(camera,false);
  if(mirror.view?.enabled){
    const v=mirror.view;
    v.offsetY=v.fullHeight-v.height-v.offsetY;
    mirror.updateProjectionMatrix();
  }
  mirror.position.y=2*GROUND-camera.position.y;
  camera.getWorldDirection(direction);
  direction.y*=-1;
  mirror.lookAt(direction.add(mirror.position));
}
