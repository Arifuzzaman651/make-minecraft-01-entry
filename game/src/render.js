// Rendering: sky, sunlight, the two islands, glows, block highlight, the held
// block and the camera roll that turns the picture over when gravity flips.

import * as THREE from '../vendor/three.module.min.js';
import { BLOCKS, UPPER, LOWER } from './config.js';

function radialTexture(inner = 'rgba(255,240,200,0.95)', outer = 'rgba(255,180,90,0)') {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(0.4, 'rgba(255,214,150,0.35)');
  gradient.addColorStop(1, outer);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const SKY_VERT = `
varying vec3 vPos;
void main() {
  vPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_FRAG = `
varying vec3 vPos;
uniform vec3 topColor;
uniform vec3 horizonColor;
uniform vec3 lowColor;
uniform vec3 sunDir;
void main() {
  vec3 dir = normalize(vPos);
  float h = dir.y;
  vec3 sky = mix(horizonColor, topColor, smoothstep(0.0, 0.85, h));
  sky = mix(sky, lowColor, smoothstep(0.0, -0.8, h));
  float sun = pow(max(dot(dir, normalize(sunDir)), 0.0), 12.0);
  sky += vec3(0.55, 0.34, 0.12) * sun;
  gl_FragColor = vec4(sky, 1.0);
}`;

export class View {
  constructor(canvas, world) {
    this.world = world;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#1d3350', 0.0052);
    this.camera = new THREE.PerspectiveCamera(74, 1, 0.05, 520);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.roll = 0;
    this.shake = 0;
    this.stage = null;
    this.glow = null;
    this.time = 0;

    this.buildSky();
    this.buildLights();
    this.buildHighlights();
    this.buildHeldBlock();
    this.buildParticles();
    this.resize();
  }

  buildSky() {
    const sunDir = new THREE.Vector3(-0.55, 0.32, -0.77).normalize();
    this.sunDir = sunDir;

    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(300, 32, 24),
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          topColor: { value: new THREE.Color('#0a1b38') },
          horizonColor: { value: new THREE.Color('#3d5c7c') },
          lowColor: { value: new THREE.Color('#101b2c') },
          sunDir: { value: sunDir },
        },
      }),
    );
    sky.name = 'sky';
    sky.frustumCulled = false;
    this.scene.add(sky);

    // a low sun sitting on the haze, with a flare
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(9, 24, 16),
      new THREE.MeshBasicMaterial({ color: '#ffe4b0', fog: false }),
    );
    sun.position.copy(sunDir).multiplyScalar(250);
    this.scene.add(sun);

    const flare = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: radialTexture('rgba(255,232,180,1)', 'rgba(255,150,60,0)'), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    );
    flare.position.copy(sun.position);
    flare.scale.setScalar(120);
    this.scene.add(flare);

    // stars in the upper dark
    const starPositions = [];
    for (let i = 0; i < 550; i += 1) {
      const v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 1.1 - 0.05, Math.random() * 2 - 1).normalize().multiplyScalar(280);
      starPositions.push(v.x, v.y, v.z);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
    this.scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#cfe2ff', size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0.75, fog: false })));

    // a few far-away islets for parallax, low and away from the sun's disc
    const isletMaterial = new THREE.MeshLambertMaterial({ color: '#2c4257' });
    for (let i = 0; i < 5; i += 1) {
      const group = new THREE.Group();
      const blocks = 3 + Math.floor(Math.random() * 4);
      for (let b = 0; b < blocks; b += 1) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(4 + Math.random() * 8, 3 + Math.random() * 4, 4 + Math.random() * 8), isletMaterial);
        mesh.position.set((Math.random() - 0.5) * 8, -b * 2.4, (Math.random() - 0.5) * 8);
        group.add(mesh);
      }
      const angle = 2.2 + i * 0.9;
      const radius = 130 + Math.random() * 70;
      group.position.set(Math.cos(angle) * radius, -6 + Math.random() * 16, Math.sin(angle) * radius);
      group.scale.setScalar(1.8 + Math.random() * 1.4);
      this.scene.add(group);
    }
  }

  buildLights() {
    const hemi = new THREE.HemisphereLight('#a9c8ff', '#5d4c39', 1.25);
    this.scene.add(hemi);

    // The undersides of both islands face away from the sun; ambient and a cool
    // light from below keep the ceiling world readable when gravity flips.
    this.scene.add(new THREE.AmbientLight('#8fb0d4', 0.72));
    const underLight = new THREE.DirectionalLight('#a8d8e8', 1.5);
    underLight.position.set(14, -90, 30);
    this.scene.add(underLight);

    const sun = new THREE.DirectionalLight('#ffd8a8', 2.0);
    sun.position.set(-70, 96, -95);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -46;
    sun.shadow.camera.right = 46;
    sun.shadow.camera.top = 54;
    sun.shadow.camera.bottom = -54;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 240;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.035;
    this.scene.add(sun);
    this.scene.add(sun.target);
    sun.target.position.set(0, 30, 0);

    const fill = new THREE.DirectionalLight('#6f9dff', 0.85);
    fill.position.set(60, -40, 70);
    this.scene.add(fill);
  }

  buildGlows() {
    if (this.glow) {
      this.scene.remove(this.glow);
      this.glow.geometry.dispose();
    }
    const positions = [];
    const colors = [];
    const color = new THREE.Color();
    for (const [key, id] of this.world.blocks) {
      if (id !== 6 && id !== 7) continue;
      const [x, y, z] = key.split(',').map(Number);
      positions.push(x + 0.5, y + 0.5, z + 0.5);
      color.setStyle(id === 6 ? '#5ff2e4' : '#ffb45c');
      colors.push(color.r, color.g, color.b);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 3.1,
      map: radialTexture('rgba(255,255,255,0.9)', 'rgba(120,200,255,0)'),
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.glow = new THREE.Points(geo, mat);
    this.glow.frustumCulled = false;
    this.scene.add(this.glow);

    // beacon beam and light
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.72, 26, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: '#ffb056', transparent: true, opacity: 0.055, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    beam.position.set(this.world.beacon.x, this.world.beacon.y + 12, this.world.beacon.z);
    beam.name = 'beacon-beam';
    this.scene.add(beam);
    this.beam = beam;

    const lamp = new THREE.PointLight('#ffb45c', 42, 26, 1.8);
    lamp.position.set(this.world.beacon.x, this.world.beacon.y + 2, this.world.beacon.z);
    this.scene.add(lamp);
    this.beaconLamp = lamp;

    if (this.beaconSprite) this.scene.remove(this.beaconSprite);
    this.beaconSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: radialTexture('rgba(255,214,140,1)', 'rgba(255,140,40,0)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
    );
    this.beaconSprite.position.set(this.world.beacon.x, this.world.beacon.y + 1.4, this.world.beacon.z);
    this.beaconSprite.scale.setScalar(12);
    this.scene.add(this.beaconSprite);
  }

  buildHighlights() {
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004));
    this.highlight = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: '#ffeab0', transparent: true, opacity: 0.95 }));
    this.highlight.visible = false;
    this.scene.add(this.highlight);

    const ghost = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ color: '#ffe9b3', transparent: true, opacity: 0.14, depthWrite: false }),
    );
    ghost.visible = false;
    this.ghost = ghost;
    this.scene.add(ghost);
  }

  buildHeldBlock() {
    this.held = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.34, 0.34),
      new THREE.MeshLambertMaterial({ color: '#6d4d30' }),
    );
    this.held.position.set(0.42, -0.36, -0.7);
    this.held.rotation.set(0.22, 0.72, 0.14);
    this.held.frustumCulled = false;
    this.camera.add(this.held);
    this.punchTime = 0;
  }

  buildParticles() {
    this.maxParticles = 480;
    this.particles = [];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(this.maxParticles * 3), 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(this.maxParticles * 3), 3));
    const mat = new THREE.PointsMaterial({ size: 0.19, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
    this.particlePoints = new THREE.Points(geo, mat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);
  }

  spawnBurst(x, y, z, colorStyle, count = 16, gSign = 1) {
    const color = new THREE.Color(colorStyle);
    for (let i = 0; i < count; i += 1) {
      if (this.particles.length >= this.maxParticles) break;
      this.particles.push({
        x, y, z,
        vx: (Math.random() - 0.5) * 3.4,
        vy: (Math.random() - 0.2) * 3.4 * gSign,
        vz: (Math.random() - 0.5) * 3.4,
        life: 0.55 + Math.random() * 0.5,
        maxLife: 1,
        r: color.r, g: color.g, b: color.b,
        gSign,
      });
    }
  }

  updateParticles(dt) {
    const positions = this.particlePoints.geometry.attributes.position.array;
    const colors = this.particlePoints.geometry.attributes.color.array;
    let live = 0;
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 16 * p.gSign * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      positions[live * 3] = p.x;
      positions[live * 3 + 1] = p.y;
      positions[live * 3 + 2] = p.z;
      const fade = Math.max(0, Math.min(1, p.life * 2));
      colors[live * 3] = p.r * fade;
      colors[live * 3 + 1] = p.g * fade;
      colors[live * 3 + 2] = p.b * fade;
      live += 1;
    }
    this.particlePoints.geometry.setDrawRange(0, live);
    this.particlePoints.geometry.attributes.position.needsUpdate = true;
    this.particlePoints.geometry.attributes.color.needsUpdate = true;
  }

  setHighlight(hit) {
    if (!hit) {
      this.highlight.visible = false;
      this.ghost.visible = false;
      return;
    }
    this.highlight.visible = true;
    this.highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    if (hit.place) {
      this.ghost.visible = true;
      this.ghost.position.set(hit.place.x + 0.5, hit.place.y + 0.5, hit.place.z + 0.5);
    } else {
      this.ghost.visible = false;
    }
  }

  setHeldBlock(id) {
    const block = BLOCKS[id];
    if (!block) return;
    this.held.material.color.setStyle(block.side ?? block.top ?? '#888888');
    this.held.material.emissive.setStyle(id === 6 ? '#1d6a66' : id === 7 ? '#7a4a12' : '#000000');
  }

  punch() {
    this.punchTime = 0.24;
  }

  shakeCamera(amount = 0.5) {
    this.shake = Math.max(this.shake, amount);
  }

  setStage(stage) {
    this.stage = stage;
  }

  clearStage() {
    this.stage = null;
  }

  update(dt, player) {
    this.time += dt;
    const targetRoll = player.flipped ? Math.PI : 0;
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 8.5);
    if (Math.abs(targetRoll - this.roll) < 0.001) this.roll = targetRoll;

    this.shake = Math.max(0, this.shake - dt * 2.4);
    const shakeX = (Math.random() - 0.5) * this.shake * 0.06;
    const shakeY = (Math.random() - 0.5) * this.shake * 0.06;

    if (this.stage) {
      const s = this.stage;
      this.camera.position.set(...s.position);
      this.camera.lookAt(new THREE.Vector3(...s.target));
      this.camera.rotation.z = s.roll ?? 0;
      this.roll = s.roll ?? 0;
      this.camera.fov = s.fov ?? 68;
      this.camera.updateProjectionMatrix();
      this.held.visible = false;
    } else {
      this.held.visible = true;
      const eye = player.eye;
      const bobY = player.onGround ? Math.sin(player.bob * 2.2) * 0.035 : 0;
      const bobX = player.onGround ? Math.cos(player.bob * 1.1) * 0.025 : 0;
      this.camera.position.set(eye.x + bobX + shakeX, eye.y + bobY + shakeY, eye.z);
      this.camera.rotation.set(player.pitch, player.yaw, this.roll);
      this.camera.fov = 72;
      this.camera.updateProjectionMatrix();
      this.held.position.z = -0.7 + Math.sin(this.time * 1.6) * 0.006 - (this.punchTime > 0 ? 0.09 : 0);
      this.held.rotation.z = 0.14 + (this.punchTime > 0 ? 0.2 : 0);
    }

    if (this.punchTime > 0) this.punchTime -= dt;
    if (this.beaconSprite) {
      this.beaconSprite.scale.setScalar(11.5 + Math.sin(this.time * 2.1) * 1.2);
    }
    if (this.beam) this.beam.material.opacity = 0.11 + Math.sin(this.time * 1.7) * 0.03;
    if (this.glow) this.glow.material.opacity = 0.48 + Math.sin(this.time * 2.4) * 0.09;
    if (this.highlight.visible) {
      this.highlight.material.opacity = 0.7 + Math.sin(this.time * 6) * 0.25;
    }
    this.updateParticles(dt);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  // For the loading/title screen: a slow orbit over the meadow.
  orbit(t) {
    const cx = Math.cos(t * 0.08) * 34;
    const cz = Math.sin(t * 0.08) * 34;
    this.camera.position.set(cx, 34 + Math.sin(t * 0.11) * 4, cz);
    this.camera.lookAt(new THREE.Vector3(0, 20, 0));
    this.camera.rotation.z = Math.sin(t * 0.05) * 0.05;
  }
}

export { UPPER, LOWER };
