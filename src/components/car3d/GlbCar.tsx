/**
 * Loads a downloaded .glb car model and fits it to the scene: scaled to a
 * real car's length, centred, and sitting on the ground. Models from the
 * internet come in random sizes and positions, so we normalise them here.
 */
import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { Box3, Vector3 } from 'three';
import { CAR_LENGTH_M } from './parts';

interface GlbCarProps {
  url: string;
  /** Turn the model if its front doesn't face +x (degrees around the vertical axis). */
  rotationYDeg?: number;
}

export function GlbCar({ url, rotationYDeg = 0 }: GlbCarProps) {
  const { scene } = useGLTF(url);

  const { model, scale, offset } = useMemo(() => {
    const model = scene.clone(true);
    model.rotation.y = (rotationYDeg * Math.PI) / 180;
    model.updateMatrixWorld(true);
    const box = new Box3().setFromObject(model);
    const size = box.getSize(new Vector3());
    const center = box.getCenter(new Vector3());
    return {
      model,
      scale: CAR_LENGTH_M / Math.max(size.x, size.z),
      offset: [-center.x, -box.min.y, -center.z] as const,
    };
  }, [scene, rotationYDeg]);

  return (
    <group scale={scale}>
      <primitive object={model} position={offset} />
    </group>
  );
}
