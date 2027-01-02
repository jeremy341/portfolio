// The town's shadows without drawing the town again each time. What never moves casts its shadow
// once, into a map of its own; each update copies that and adds only what does move on top.
// The result is the same map three.js would have drawn, so it looks the same.
import * as THREE from "three";

const STILL = 2; // layers, only used to tell the two apart while drawing shadows
const MOVING = 3;

export function cachedShadows(renderer: THREE.WebGLRenderer, scene: THREE.Scene, sun: THREE.DirectionalLight) {
  // As three.js casts them: a still brick by its far faces, a figure by all of its faces.
  const depth = (side: THREE.Side) => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side });
  const solid = depth(THREE.BackSide);
  const moving = depth(THREE.DoubleSide);
  const copy = new THREE.ShaderMaterial({
    uniforms: { map: { value: null as THREE.Texture | null } },
    vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "#include <packing>\nuniform sampler2D map; varying vec2 at; void main() { gl_FragColor = texture2D(map, at); gl_FragDepth = unpackRGBAToDepth(gl_FragColor); }",
    depthFunc: THREE.AlwaysDepth,
  });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copy);
  sheet.frustumCulled = false;
  const flat = new THREE.Camera();
  const clear = new THREE.Color();
  let kept: THREE.WebGLRenderTarget | null = null;
  let drawn = NaN; // what the moving things looked like when the map was last made

  const seen = new THREE.Frustum();
  const through = new THREE.Matrix4();
  // How far from its own middle a caster's shadow can reach. A figure's falls about 4 studs.
  const around = new THREE.Sphere(new THREE.Vector3(), 12);
  /** One number for where every moving caster in sight is: the same number, the same shadows on
   *  screen. Whole numbers, so that the order the meshes are met in makes no difference. */
  const pose = (view: THREE.Camera) => {
    view.updateMatrixWorld();
    seen.setFromProjectionMatrix(through.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse));
    let sum = 0;
    const add = (id: number, values: ArrayLike<number>) => {
      let n = id % 1009;
      for (let i = 0; i < values.length; i++) sum += Math.round(values[i] * 1e4) * (n = (n * 31 + 7) % 1009);
    };
    scene.traverseVisible((o) => {
      if (!(o instanceof THREE.Mesh) || !o.castShadow || o.userData.still) return;
      around.center.setFromMatrixPosition(o.matrixWorld);
      if (!(o instanceof THREE.InstancedMesh) && !seen.intersectsSphere(around)) return;
      add(o.id, o.matrixWorld.elements);
      add(o.id + 1, [o.geometry.id, o instanceof THREE.InstancedMesh ? o.instanceMatrix.version : 0]);
    });
    add(0, sun.shadow.camera.matrixWorld.elements);
    return sum;
  };
  sun.shadow.autoUpdate = false;
  renderer.domElement.addEventListener("webglcontextrestored", () => (scene.userData.stale = true));
  const target = (size: number) => new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });

  return function update(view: THREE.Camera) {
    const size = sun.shadow.mapSize.x;
    if (!kept || !sun.shadow.map || kept.width !== size) {
      kept?.dispose();
      sun.shadow.map?.dispose();
      kept = target(size);
      sun.shadow.map = target(size);
      sun.shadow.camera.updateProjectionMatrix(); // three.js only does this for a map it made
      scene.userData.stale = true;
    }
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.layers.disable(STILL);
      o.layers.disable(MOVING);
      if (o.castShadow) o.layers.enable(o.userData.still ? STILL : MOVING);
    });
    scene.updateMatrixWorld();
    sun.target.updateMatrixWorld();
    sun.shadow.updateMatrices(sun);
    // Nothing in sight that casts has moved since last time: the map already says the same.
    const now = pose(view);
    if (now === drawn && !scene.userData.stale) return;
    drawn = now;

    const { background } = scene;
    const { autoClear } = renderer;
    renderer.getClearColor(clear);
    const alpha = renderer.getClearAlpha();
    scene.background = null;
    scene.matrixWorldAutoUpdate = false;
    renderer.setClearColor(0xffffff, 1); // as far off as can be
    const draw = (into: THREE.WebGLRenderTarget, layer: number, material: THREE.Material) => {
      sun.shadow.camera.layers.set(layer);
      scene.overrideMaterial = material;
      renderer.setRenderTarget(into);
      renderer.render(scene, sun.shadow.camera);
    };
    if (scene.userData.stale) {
      scene.userData.stale = false;
      renderer.autoClear = true;
      draw(kept, STILL, solid);
    }
    renderer.autoClear = false;
    renderer.setRenderTarget(sun.shadow.map);
    renderer.clear();
    copy.uniforms.map.value = kept.texture;
    renderer.render(sheet, flat);
    draw(sun.shadow.map!, MOVING, moving);

    renderer.setRenderTarget(null);
    renderer.autoClear = autoClear;
    renderer.setClearColor(clear, alpha);
    scene.background = background;
    scene.overrideMaterial = null;
    scene.matrixWorldAutoUpdate = true;
  };
}
