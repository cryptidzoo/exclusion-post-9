/* The sky over Sector 9: a clear blue dome, a glowing yellow sun that crosses it through the shift, and slow
   white clouds. Days 1 and 2 are clear and you can see to the mountains. From day 3 the fog comes in and thickens
   a little more every day, until on day 11 you can barely see halfway across the base; the sky then fades into the
   fog. On the Humvee expeditions the air is clear again.
   The sky, sun and clouds are drawn first, behind everything, so they never cut into the world.
   Everything here is worked out from the day, the clock and the phase, so every player sees the same sky. */
(function (EP) {
  'use strict';
  const K = {};
  const R = 380; // inside the camera's far plane: drawn first, depth test off
  let dome = null, sun = null, sunCore = null, clouds = [], built = false, cloudGroup = null;
  const sunDir = new THREE.Vector3(0.3, 0.6, -0.7).normalize();
  const cTop = new THREE.Color(), cHor = new THREE.Color(), cFog = new THREE.Color(), tmp = new THREE.Color();

  /* how thick the fog is on each day, once it is fully in (FogExp2 density). Days 1-2: clear. Day 3 starts it;
     it closes in a little more every day until day 11, when you can see about 25 m, and it stays there */
  const CLEAR = 0.0014;
  K.dayFog = (day) => {
    if (day <= 2) return CLEAR;
    const t = EP.clamp((day - 3) / 8, 0, 1);
    return 0.011 * Math.pow(0.066 / 0.011, Math.pow(t, 0.9));
  };
  K.CLEAR = CLEAR;

  function radial(size, stops) {
    const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
    const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, size, size);
    const t = new THREE.CanvasTexture(c); return t;
  }
  // a cloud: many soft puffs, lit white on top and a little grey underneath
  function cloudTex(seed) {
    const r = EP.RNG(EP.hash(7, 'cloud', seed)), W = 256, H = 128;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const n = 26 + r.int(0, 14);
    for (let k = 0; k < n; k++) {
      const x = W * (0.18 + r.range(0, 0.64)), y = H * (0.4 + r.range(-0.16, 0.2)), rad = r.range(14, 40) * (1 - Math.abs(x / W - 0.5) * 0.9);
      const shade = 230 + Math.round((0.5 - (y / H - 0.4)) * 40);
      const gr = g.createRadialGradient(x, y - rad * 0.25, 0, x, y, rad);
      const s = EP.clamp(shade, 196, 255);
      gr.addColorStop(0, 'rgba(' + s + ',' + s + ',' + Math.min(255, s + 4) + ',0.55)'); gr.addColorStop(0.55, 'rgba(' + (s - 12) + ',' + (s - 10) + ',' + (s - 4) + ',0.28)'); gr.addColorStop(1, 'rgba(200,206,215,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }
    // wisps
    for (let k = 0; k < 40; k++) { const x = r.range(10, W - 10), y = r.range(H * 0.3, H * 0.7), rad = r.range(4, 10); const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    return new THREE.CanvasTexture(c);
  }

  function build() {
    built = true; const scene = EP.world.scene;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uFogMix: { value: 0 }, uSun: { value: sunDir.clone() }, uSunCol: { value: new THREE.Color(1.0, 0.86, 0.55) }, uSunAmt: { value: 1 } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: [
        'uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uFog; uniform float uFogMix; uniform vec3 uSun; uniform vec3 uSunCol; uniform float uSunAmt; varying vec3 vDir;',
        'void main(){ vec3 d = normalize(vDir); float h = d.y;',
        ' vec3 col = mix(uHor, uTop, pow(clamp(h, 0.0, 1.0), 0.5));',
        ' float s = max(dot(d, normalize(uSun)), 0.0);',
        ' col += uSunCol * (pow(s, 6.0) * 0.18 + pow(s, 48.0) * 0.45) * uSunAmt;',
        ' float haze = 1.0 - smoothstep(-0.05, 0.22, h);',
        ' float f = clamp(uFogMix + (1.0 - uFogMix) * haze * 0.85, 0.0, 1.0);',
        ' if (h < 0.0) f = 1.0;',
        ' col = mix(col, uFog, f);',
        ' gl_FragColor = vec4(col, 1.0);',
        ' #include <tonemapping_fragment>',
        ' #include <encodings_fragment>',
        '}'].join('\n'),
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false
    });
    dome = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 20), mat); dome.renderOrder = -1000; dome.frustumCulled = false; scene.add(dome);
    // the sun: a hot yellow ball with a soft glow round it
    const glowT = radial(256, [[0, 'rgba(255,214,90,0.75)'], [0.14, 'rgba(255,200,70,0.5)'], [0.32, 'rgba(255,190,70,0.2)'], [0.6, 'rgba(255,190,90,0.06)'], [1, 'rgba(255,190,100,0)']]);
    const coreT = radial(128, [[0, 'rgba(255,248,170,1)'], [0.45, 'rgba(255,232,90,1)'], [0.74, 'rgba(255,205,40,1)'], [0.84, 'rgba(255,190,30,0.6)'], [1, 'rgba(255,180,30,0)']]);
    const mk = (t, sz, add) => { const m = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }); m.toneMapped = false; const s = new THREE.Sprite(m); s.scale.set(sz, sz, 1); s.renderOrder = -998; s.frustumCulled = false; scene.add(s); return s; };
    sun = mk(glowT, 130, true); sunCore = mk(coreT, 30, false); sunCore.renderOrder = -997;
    // clouds: flat banks high up, drifting slowly with the wind
    cloudGroup = new THREE.Group(); scene.add(cloudGroup);
    const r = EP.RNG(EP.hash(3, 'clouds')), texs = [0, 1, 2, 3, 4, 5].map(cloudTex);
    for (let k = 0; k < 34; k++) {
      const m = new THREE.MeshBasicMaterial({ map: texs[k % texs.length], transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, opacity: 0 });
      const w = r.range(90, 210), mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.5), m);
      mesh.rotation.x = Math.PI / 2; mesh.rotation.z = r.range(-0.4, 0.4); mesh.renderOrder = -999; mesh.frustumCulled = false; cloudGroup.add(mesh);
      clouds.push({ mesh, m, x: r.range(-340, 340), z: r.range(-340, 340), y: r.range(95, 150), op: r.range(0.7, 1) });
    }
  }

  // the sun's path through the shift: up in the east in the morning, across the south, down in the west
  function sunPath(clock) {
    const t = EP.clamp(((clock || 780) - 420) / 720, 0, 1), az = EP.lerp(-1.9, 1.9, t), el = 0.24 + Math.sin(t * Math.PI) * 0.7;
    sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
  }
  K.sunDir = sunDir;

  /* per frame, after the world has set its fog. fogMix: how much of the sky the fog hides (0 clear .. 1 all) */
  K.update = (dt, camPos, env, under, zone) => {
    if (!EP.world || !EP.world.scene) return;
    if (!built) build();
    const W = EP.world, scene = W.scene, L = W.lights;
    const show = !under && !zone; dome.visible = sun.visible = sunCore.visible = cloudGroup.visible = show;
    if (!show) return;
    const n = EP.clamp(env.night, 0, 1), dens = scene.fog.density;
    sunPath(env.clock);
    const fogMix = EP.clamp(1 - Math.exp(-(dens - CLEAR) * 70), 0, 1);
    // colours: deep blue up top, pale at the horizon; at night a dark navy
    cTop.setRGB(0.10, 0.28, 0.72).lerp(tmp.setRGB(0.004, 0.007, 0.018), n);
    cHor.setRGB(0.55, 0.70, 0.88).lerp(tmp.setRGB(0.02, 0.03, 0.05), n);
    cFog.copy(scene.fog.color);
    const u = dome.material.uniforms; u.uTop.value.copy(cTop); u.uHor.value.copy(cHor); u.uFog.value.copy(cFog); u.uFogMix.value = fogMix; u.uSun.value.copy(sunDir); u.uSunAmt.value = (1 - n) * (1 - fogMix * 0.8);
    dome.position.copy(camPos);
    const sunVis = (1 - n) * Math.max(0, 1 - fogMix * 1.15);
    sun.position.copy(camPos).addScaledVector(sunDir, R * 0.92); sunCore.position.copy(sun.position);
    sun.material.opacity = sunVis * 0.95; sunCore.material.opacity = Math.min(1, sunVis * 1.2);
    sun.visible = sunCore.visible = sunVis > 0.01;
    // the clouds drift; they wrap round the player so the sky never empties
    const wind = 2.2 * dt, cop = (1 - fogMix) * (1 - n * 0.75);
    const lit = tmp.setRGB(1, 1, 1).lerp(new THREE.Color(0.06, 0.07, 0.1), n);
    cloudGroup.position.set(camPos.x, 0, camPos.z);
    clouds.forEach((c) => {
      c.x += wind; c.z += wind * 0.35; if (c.x > 360) c.x -= 720; if (c.z > 360) c.z -= 720;
      c.mesh.position.set(c.x, c.y, c.z);
      const d = Math.hypot(c.x, c.z), edge = EP.clamp((360 - d) / 80, 0, 1);
      c.m.opacity = c.op * cop * edge; c.m.color.copy(lit); c.mesh.visible = c.m.opacity > 0.01;
    });
    void L;
  };
  EP.sky = K;
})(window.EP);
