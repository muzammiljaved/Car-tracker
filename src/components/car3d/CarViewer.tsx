/**
 * The interactive 3D view on the Home page: drag to spin, pinch/scroll to zoom.
 * Uses react-three-fiber, which lets us describe a three.js scene as React
 * components. This file is lazy-loaded so the large 3D library doesn't slow
 * down the first page load.
 */
import { Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { GlbCar } from './GlbCar';
import { ProceduralCar } from './ProceduralCar';
import type { OpenState } from './parts';

export interface CarViewerProps {
  color: string;
  /** Path to a .glb in /public (e.g. "/models/my-car.glb"), or null for the built-in shape. */
  glbUrl: string | null;
  glbRotationYDeg?: number;
  open?: OpenState;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Studio lighting made from glowing panels, so no image file has to be downloaded. */
function StudioLights() {
  return (
    <>
      <hemisphereLight args={['#ffffff', '#3b4252', 1.2]} />
      <directionalLight position={[5, 8, 5]} intensity={2.4} />
      <directionalLight position={[-6, 4, -3]} intensity={0.8} />
      {/* Reflections: metallic paint only looks silver if it has something bright to reflect. */}
      <Environment resolution={256} environmentIntensity={1.3}>
        <color attach="background" args={['#5b6473']} />
        <Lightformer
          form="rect"
          intensity={6}
          position={[0, 6, 0]}
          rotation-x={Math.PI / 2}
          scale={[12, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={3}
          position={[-6, 2, 0]}
          rotation-y={Math.PI / 2}
          scale={[10, 3, 1]}
        />
        <Lightformer
          form="rect"
          intensity={3}
          position={[6, 2, 0]}
          rotation-y={-Math.PI / 2}
          scale={[10, 3, 1]}
        />
        <Lightformer form="rect" intensity={2} position={[0, 2, 8]} scale={[10, 3, 1]} />
        <Lightformer form="ring" intensity={2} position={[0, 3, -8]} scale={4} />
      </Environment>
    </>
  );
}

export default function CarViewer({ color, glbUrl, glbRotationYDeg, open }: CarViewerProps) {
  const [autoRotate, setAutoRotate] = useState(() => !prefersReducedMotion());
  const builtIn = <ProceduralCar color={color} open={open} />;
  // Narrow (phone) screens: start further back so the whole car fits.
  const narrow = typeof window !== 'undefined' && window.innerWidth < 640;

  return (
    <ErrorBoundary
      fallback={
        <div className="grid h-full place-items-center p-6 text-center text-sm text-slate-400">
          3D view isn't available on this device.
        </div>
      }
    >
      <Canvas
        dpr={[1, 2]}
        camera={{ position: narrow ? [5.5, 2.1, 6.1] : [4.4, 1.8, 4.9], fov: 35 }}
        aria-label="3D model of the car. Drag to rotate, pinch or scroll to zoom."
        role="img"
      >
        <StudioLights />
        <Suspense fallback={null}>
          {glbUrl ? (
            // If the .glb fails to load, fall back to the built-in car.
            <ErrorBoundary fallback={builtIn}>
              <GlbCar url={glbUrl} rotationYDeg={glbRotationYDeg} />
            </ErrorBoundary>
          ) : (
            builtIn
          )}
        </Suspense>
        <ContactShadows position={[0, 0, 0]} scale={10} blur={2.4} opacity={0.65} far={2} />
        <OrbitControls
          target={[0, 0.65, 0]}
          enablePan={false}
          minDistance={3.5}
          maxDistance={12}
          maxPolarAngle={Math.PI / 2 - 0.05} // never look from under the floor
          autoRotate={autoRotate}
          autoRotateSpeed={0.7}
          onStart={() => setAutoRotate(false)} // stop spinning once the user takes over
        />
      </Canvas>
    </ErrorBoundary>
  );
}
