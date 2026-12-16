import { useEffect, useRef, useState } from 'react';
import { asset, useInView, useReducedMotion } from '../lib/hooks';

/**
 * Rotatable viewer for a GLB/GLTF model (e.g. a CAD export).
 * three.js is imported only when this component mounts, so pages
 * without a model never download it.
 *
 * Usage: set `model: { src: 'models/torev.glb', alt: '...' }` on a
 * project in data/projects.ts and put the file in public/models/.
 */
export default function ModelViewer({ src, alt }: { src: string; alt: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [wrapRef, inView] = useInView<HTMLDivElement>({ once: true, rootMargin: '200px' });
  const reduced = useReducedMotion();
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');

  useEffect(() => {
    if (!inView) return;
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};
    setState('loading');

    (async () => {
      try {
        const THREE = await import('three');
        const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
        const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
        const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
        if (disposed) return;

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        host.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        // A neutral studio environment gives metals believable reflections.
        const pmrem = new THREE.PMREMGenerator(renderer);
        scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

        const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 1000);
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.autoRotate = !reduced;
        controls.autoRotateSpeed = 0.6;

        const gltf = await new GLTFLoader().loadAsync(asset(src));
        if (disposed) return;
        const model = gltf.scene;
        // Center the model and frame the camera around its bounding box.
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3()).length();
        const center = box.getCenter(new THREE.Vector3());
        model.position.sub(center);
        scene.add(model);
        camera.near = size / 100;
        camera.far = size * 100;
        camera.position.set(size * 0.7, size * 0.45, size * 0.8);
        camera.updateProjectionMatrix();
        controls.target.set(0, 0, 0);

        const resize = () => {
          const w = host.clientWidth;
          const h = host.clientHeight;
          renderer.setSize(w, h, false);
          camera.aspect = w / Math.max(1, h);
          camera.updateProjectionMatrix();
        };
        const ro = new ResizeObserver(resize);
        ro.observe(host);
        resize();

        let raf = 0;
        const loop = () => {
          raf = requestAnimationFrame(loop);
          controls.update();
          renderer.render(scene, camera);
        };
        loop();
        setState('ready');

        cleanup = () => {
          cancelAnimationFrame(raf);
          ro.disconnect();
          controls.dispose();
          pmrem.dispose();
          renderer.dispose();
          renderer.domElement.remove();
        };
      } catch (err) {
        console.warn('Model failed to load:', err);
        if (!disposed) setState('error');
      }
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, [inView, src, reduced]);

  return (
    <div className="model-viewer" ref={wrapRef}>
      <div className="model-viewer__host" ref={hostRef} role="img" aria-label={alt} />
      {state !== 'ready' && (
        <p className="model-viewer__state label">
          {state === 'error' ? 'Model could not be loaded.' : 'Loading 3D model…'}
        </p>
      )}
      <p className="model-viewer__hint label">Drag to orbit · scroll to zoom</p>
    </div>
  );
}
