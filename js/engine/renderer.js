// ============================================================
// RENDERER — WebGL2 pipeline: PBR, ACES HDR tonemapping,
// PMREM environment lighting from a procedural dusk sky,
// optimized single-cascade sun shadows, distance fog.
// ============================================================
import * as THREE from 'three';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x2a2f28, 0.0075);

    this.camera = new THREE.PerspectiveCamera(90, window.innerWidth / window.innerHeight, 0.05, 900);
    this.camera.rotation.order = 'YXZ';

    this._buildSky();
    this._buildLights();
    this._buildEnvironmentIBL();

    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  // Dusk gradient sky dome + stars + sun glow, rendered into PMREM for IBL
  _buildSky() {
    const geo = new THREE.SphereGeometry(760, 32, 20);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x1b2a3c) },
        midColor: { value: new THREE.Color(0x6a5a48) },
        botColor: { value: new THREE.Color(0x2c2f26) },
        sunDir: { value: new THREE.Vector3(-0.55, 0.16, -0.35).normalize() },
        sunColor: { value: new THREE.Color(0xffb46a) },
      },
      vertexShader: `
        varying vec3 vWorld;
        void main() {
          vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 topColor, midColor, botColor, sunDir, sunColor;
        varying vec3 vWorld;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          vec3 d = normalize(vWorld);
          float h = d.y * 0.5 + 0.5;
          vec3 col = mix(botColor, midColor, smoothstep(0.42, 0.55, h));
          col = mix(col, topColor, smoothstep(0.55, 0.95, h));
          float sunAmt = max(dot(d, normalize(sunDir)), 0.0);
          col += sunColor * pow(sunAmt, 18.0) * 1.6;
          col += sunColor * pow(sunAmt, 3.5) * 0.22;
          // stars in upper dome
          if (d.y > 0.08) {
            vec2 uv = vec2(atan(d.z, d.x), acos(d.y)) * 34.0;
            float s = hash(floor(uv));
            if (s > 0.985) col += vec3(0.7) * (s - 0.985) * 60.0 * smoothstep(0.08, 0.5, d.y);
          }
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.sky = new THREE.Mesh(geo, mat);
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);
  }

  _buildLights() {
    // Sun — main shadow caster, tight frustum follows the player
    this.sun = new THREE.DirectionalLight(0xffc48c, 2.6);
    this.sun.position.set(-55, 18, -38);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 160;
    const s = 46;
    this.sun.shadow.camera.left = -s;
    this.sun.shadow.camera.right = s;
    this.sun.shadow.camera.top = s;
    this.sun.shadow.camera.bottom = -s;
    this.sun.shadow.bias = -0.00035;
    this.sun.shadow.normalBias = 0.025;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    // Sky/ground bounce
    this.hemi = new THREE.HemisphereLight(0x8fa4c4, 0x3a3628, 0.85);
    this.scene.add(this.hemi);

    // Cool fill so interiors aren't pure black
    this.fill = new THREE.DirectionalLight(0x6c7c96, 0.35);
    this.fill.position.set(40, 25, 45);
    this.scene.add(this.fill);
  }

  // PMREM irradiance from the sky dome — gives metals/env reflections real HDR response
  _buildEnvironmentIBL() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    envScene.add(this.sky.clone());
    this.scene.environment = pmrem.fromScene(envScene, 0.02).texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();
  }

  setShadowQuality(size) {
    this.sun.shadow.mapSize.set(size, size);
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
  }

  setRenderScale(scale) {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio * scale, 2.2));
    this.resize();
  }

  setExposure(v) { this.renderer.toneMappingExposure = v; }

  // Keep the shadow frustum centered ahead of the player (avoids peter-panning off-grid)
  followShadow(focusPos, forward) {
    const target = focusPos.clone().addScaledVector(forward, 14);
    target.y = 0;
    this.sun.position.copy(target).add(new THREE.Vector3(-55, 48, -38));
    this.sun.target.position.copy(target);
    this.sun.target.updateMatrixWorld();
    this.sky.position.copy(this.camera.position);
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  render() { this.renderer.render(this.scene, this.camera); }
}
