import * as THREE from 'three';

export type StudioEnvironmentHandle = {
  envMap: THREE.Texture;
  dispose: () => void;
};

/**
 * Generates an offline, zero-asset procedural athletic studio softbox PMREM
 * environment map for realistic PBR specular reflections on chrome steel,
 * knurled iron, urethane plates, leatherette upholstery, and satin skin.
 */
export function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  isDarkTheme: boolean,
): StudioEnvironmentHandle {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(isDarkTheme ? '#0D1224' : '#181E34');

  const addPanel = (
    w: number,
    h: number,
    color: string,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number] = [0, 1, 0],
  ) => {
    const col = new THREE.Color(color).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
  };

  // Overhead warm-white main studio softbox
  addPanel(5.5, 4.0, '#FFF6EB', 2.4, [0.4, 6.2, 1.4]);
  // Key front-right softbox
  addPanel(3.4, 3.8, '#FFEAD4', 2.1, [4.6, 3.6, 4.0]);
  // Cool athletic rim strip (left-rear)
  addPanel(2.4, 5.0, '#8EC5FF', 2.0, [-4.8, 3.4, -3.6]);
  // Warm side bounce fill (left-front)
  addPanel(3.0, 2.4, '#FFD0A8', 1.05, [-4.2, 1.8, 3.6]);
  // Subtle warm architectural deck floor bounce
  addPanel(8.0, 8.0, isDarkTheme ? '#202840' : '#4E463C', 0.65, [0, -2.2, 0], [0, 0, 0]);

  const target = pmrem.fromScene(envScene, 0.045);
  const envMap = target.texture;

  // Clean up temporary generator scene immediately
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      (obj.geometry as THREE.BufferGeometry).dispose();
      (obj.material as THREE.Material).dispose();
    }
  });
  pmrem.dispose();

  return {
    envMap,
    dispose: () => {
      target.dispose();
    },
  };
}
