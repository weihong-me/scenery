import * as THREE from 'three';

// Keep the original baked seams and shading, with a higher-resolution map
// sampled only inside the display rectangle of the dashboard UV atlas.
function navigationMap() {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#122136';
  ctx.fillRect(0, 0, 960, 640);
  const line = (points, color, width) => {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  ctx.save();
  ctx.translate(490, 300);
  ctx.rotate(-0.32);
  for (let i = -10; i <= 10; i++) {
    line([[i * 82, -700], [i * 82, 700]], '#30455b', i % 4 ? 3 : 9);
    line([[-800, i * 55], [800, i * 55]], '#30455b', i % 3 ? 3 : 9);
  }
  line([[170,-500],[120,-120],[200,200],[550,400]], '#15618a', 52);
  line([[0,100],[0,-55],[246,-55],[246,-320]], '#49d8ff', 14);
  ctx.fillStyle = 'white';
  ctx.fill(new Path2D('M0 65 L22 120 L0 110 L-22 120 Z'));
  ctx.restore();
  ctx.fillStyle = '#0b1525';
  ctx.fillRect(0, 0, 960, 59);
  ctx.fillRect(0, 550, 960, 90);
  ctx.beginPath();
  ctx.roundRect(28, 86, 320, 132, 20);
  ctx.fill();
  ctx.fillStyle = '#deedff';
  ctx.font = '26px sans-serif';
  ctx.fillText('YU7', 38, 39);
  ctx.fillText('12:08', 825, 39);
  ctx.fillText('22°           AUTO             ♫              A/C             22°', 97, 607);
  ctx.font = 'bold 50px sans-serif';
  ctx.fillText('↱   800 m', 62, 170);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  return tex;
}

export function tuneCabin(mat, name) {
  if (!mat.map) return;
  const dash = name === 'int_dash';
  const seat = name.includes('seat');
  mat.metalness = 0;
  mat.roughness = seat ? 0.57 : 0.68;
  mat.customProgramCacheKey = () => name;
  mat.onBeforeCompile = shader => {
    if (dash) {
      shader.uniforms.navigation = { value: navigationMap() };
      shader.fragmentShader = 'uniform sampler2D navigation;\n' + shader.fragmentShader;
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec3 base = diffuseColor.rgb;
      float blue = smoothstep(0.025, 0.22, base.b - base.r);
      vec3 leather = vec3(0.105, 0.155, 0.237) * base.b;
      vec2 cell = floor(vMapUv * 3400.0);
      float grain = fract(52.982 * fract(dot(cell, vec2(.06711,.00584))));
      leather *= 0.92 + 0.16 * grain;
      diffuseColor.rgb = mix(base, leather, blue);
      ${seat ? 'diffuseColor.rgb *= 1.24;' : ''}
    `);
    if (dash) shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      vec2 screen = (vMapUv * 460.0 - vec2(367.,154.)) / vec2(80.,54.);
      if (all(greaterThanEqual(screen, vec2(0.))) && all(lessThanEqual(screen, vec2(1.)))) {
        totalEmissiveRadiance = texture2D(navigation, screen).rgb * 0.84;
        diffuseColor.rgb = vec3(0.003);
      }
    `);
  };
}
