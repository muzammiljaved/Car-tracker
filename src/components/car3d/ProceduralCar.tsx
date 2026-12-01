/**
 * A simple, original sedan built from basic shapes. No model file needed.
 *
 * How it's made:
 *  - The body is a 2D side silhouette (with wheel arches) "extruded" across the
 *    car's width, like pushing dough through a cookie-cutter.
 *  - The cabin is a second, narrower silhouette in tinted glass.
 *  - Hood, trunk lid and each door are separate panels inside a "hinge" group
 *    whose origin sits on the real hinge line, so opening one is just rotating
 *    that group (used by the interactive garage in step 10).
 *
 * Units are metres. +x points to the front, +y up, +z to the car's right side.
 */
import { useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { ExtrudeGeometry, MathUtils, Shape, type Group } from 'three';
import type { OpenablePartId, OpenState } from './parts';

// ---- Dimensions -----------------------------------------------------------
const BODY_DEPTH = 1.7; // extrusion width before bevel; total width ~1.82 m
const BEVEL = { thickness: 0.06, size: 0.05 };
const SIDE_Z = BODY_DEPTH / 2 + BEVEL.thickness; // outer surface of the body sides
const WHEEL = { x: 1.36, radius: 0.33, width: 0.24, z: 0.8 };
const ARCH_RADIUS = 0.42;
const SILL_Y = 0.35;

function bodyShape(): Shape {
  const s = new Shape();
  s.moveTo(2.28, SILL_Y);
  s.quadraticCurveTo(2.38, 0.5, 2.3, 0.72); // front bumper
  s.lineTo(2.18, 0.8); // nose
  s.lineTo(0.78, 0.96); // hood up to the windshield
  s.lineTo(-1.5, 0.98); // under the cabin
  s.lineTo(-2.2, 0.95); // trunk deck
  s.quadraticCurveTo(-2.36, 0.9, -2.34, 0.6); // rear
  s.lineTo(-2.25, SILL_Y);
  // Underside, back to front, with an arch over each wheel.
  s.lineTo(-WHEEL.x - ARCH_RADIUS, SILL_Y);
  s.absarc(-WHEEL.x, SILL_Y, ARCH_RADIUS, Math.PI, 0, true);
  s.lineTo(WHEEL.x - ARCH_RADIUS, SILL_Y);
  s.absarc(WHEEL.x, SILL_Y, ARCH_RADIUS, Math.PI, 0, true);
  s.lineTo(2.28, SILL_Y);
  return s;
}

function cabinShape(): Shape {
  const s = new Shape();
  s.moveTo(0.82, 0.94); // windshield base
  s.lineTo(0.05, 1.36);
  s.quadraticCurveTo(-0.05, 1.42, -0.2, 1.42); // roof front edge
  s.lineTo(-0.75, 1.42);
  s.quadraticCurveTo(-0.92, 1.42, -1.02, 1.33); // roof rear edge
  s.lineTo(-1.58, 0.97); // fastback rear window
  s.lineTo(0.82, 0.94);
  return s;
}

function useExtruded(
  makeShape: () => Shape,
  depth: number,
  bevelSize: number,
  bevelThickness: number,
) {
  return useMemo(() => {
    const geometry = new ExtrudeGeometry(makeShape(), {
      depth,
      bevelEnabled: true,
      bevelSize,
      bevelThickness,
      bevelSegments: 4,
      curveSegments: 24,
    });
    geometry.translate(0, 0, -depth / 2); // centre across the width
    return geometry;
  }, [makeShape, depth, bevelSize, bevelThickness]);
}

// ---- Hinged parts -----------------------------------------------------------

interface HingeProps {
  part: OpenablePartId;
  /** Where the hinge line is. Children are positioned relative to it. */
  position: [number, number, number];
  axis: 'y' | 'z';
  /** Rotation in radians when fully open. */
  openAngle: number;
  open: OpenState;
  children: ReactNode;
}

/** Rotates its children around the hinge, easing smoothly between closed and open. */
function Hinge({ part, position, axis, openAngle, open, children }: HingeProps) {
  const ref = useRef<Group>(null);
  useFrame((_, delta) => {
    const group = ref.current;
    if (!group) return;
    const target = open[part] ? openAngle : 0;
    group.rotation[axis] = MathUtils.damp(group.rotation[axis], target, 6, delta);
  });
  return (
    <group ref={ref} name={part} position={position}>
      {children}
    </group>
  );
}

// ---- Materials ---------------------------------------------------------------

function Paint({ color }: { color: string }) {
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={0.85}
      roughness={0.3}
      clearcoat={1}
      clearcoatRoughness={0.08}
    />
  );
}

const glass = (
  <meshPhysicalMaterial color="#1c2838" metalness={0.5} roughness={0.08} clearcoat={1} />
);
const trim = <meshStandardMaterial color="#111318" roughness={0.6} />;

// ---- The car -------------------------------------------------------------------

function Wheel({ x, z }: { x: number; z: number }) {
  const outward = Math.sign(z);
  return (
    <group position={[x, WHEEL.radius, z]} rotation={[Math.PI / 2, 0, 0]}>
      <mesh>
        <cylinderGeometry args={[WHEEL.radius, WHEEL.radius, WHEEL.width, 40]} />
        <meshStandardMaterial color="#16181c" roughness={0.9} />
      </mesh>
      {/* Dark rim face on the outer side */}
      <mesh position={[0, (outward * WHEEL.width) / 2 + outward * 0.002, 0]} rotation={[0, 0, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.01, 40]} />
        <meshStandardMaterial color="#3a3f47" metalness={0.8} roughness={0.35} />
      </mesh>
    </group>
  );
}

function Door({
  part,
  hingeX,
  length,
  side,
  color,
  open,
}: {
  part: OpenablePartId;
  hingeX: number;
  length: number;
  side: 1 | -1;
  color: string;
  open: OpenState;
}) {
  return (
    // Hinge on the door's front edge; the back edge swings outward.
    <Hinge
      part={part}
      position={[hingeX, 0.7, side * (SIDE_Z + 0.006)]}
      axis="y"
      openAngle={side * 1.05}
      open={open}
    >
      <mesh position={[-length / 2, 0, 0]}>
        <boxGeometry args={[length, 0.52, 0.012]} />
        <Paint color={color} />
      </mesh>
      <mesh position={[-length + 0.18, 0.17, side * 0.012]}>
        <boxGeometry args={[0.14, 0.025, 0.015]} />
        {trim}
      </mesh>
    </Hinge>
  );
}

interface ProceduralCarProps {
  color: string;
  open?: OpenState;
}

export function ProceduralCar({ color, open = {} }: ProceduralCarProps) {
  const body = useExtruded(bodyShape, BODY_DEPTH, BEVEL.size, BEVEL.thickness);
  const cabin = useExtruded(cabinShape, 1.36, 0.03, 0.06);

  return (
    <group name="procedural-car">
      <mesh name="body" geometry={body}>
        <Paint color={color} />
      </mesh>
      <mesh name="cabin-glass" geometry={cabin}>
        {glass}
      </mesh>
      <mesh name="roof" position={[-0.47, 1.458, 0]}>
        <boxGeometry args={[0.78, 0.02, 1.36]} />
        <Paint color={color} />
      </mesh>

      {/* Hood: hinged at the windshield, the front edge lifts up. */}
      <Hinge part="hood" position={[0.78, 1.015, 0]} axis="z" openAngle={0.85} open={open}>
        <mesh position={[0.71, -0.08, 0]} rotation={[0, 0, -Math.atan2(0.16, 1.42)]}>
          <boxGeometry args={[1.43, 0.025, 1.56]} />
          <Paint color={color} />
        </mesh>
      </Hinge>

      {/* Trunk lid: hinged at the rear window, the back edge lifts up. */}
      <Hinge part="trunk" position={[-1.52, 1.035, 0]} axis="z" openAngle={-1.0} open={open}>
        <mesh position={[-0.34, -0.017, 0]} rotation={[0, 0, Math.atan2(0.035, 0.68)]}>
          <boxGeometry args={[0.68, 0.025, 1.56]} />
          <Paint color={color} />
        </mesh>
      </Hinge>

      <Door part="door-fr" hingeX={0.92} length={1.1} side={1} color={color} open={open} />
      <Door part="door-rr" hingeX={-0.2} length={1.02} side={1} color={color} open={open} />
      <Door part="door-fl" hingeX={0.92} length={1.1} side={-1} color={color} open={open} />
      <Door part="door-rl" hingeX={-0.2} length={1.02} side={-1} color={color} open={open} />

      {/* Mirrors */}
      {[1, -1].map((side) => (
        <mesh key={side} position={[0.66, 1.03, side * 0.99]}>
          <boxGeometry args={[0.16, 0.1, 0.12]} />
          <Paint color={color} />
        </mesh>
      ))}

      {/* Lights and grille */}
      {[1, -1].map((side) => (
        <mesh key={side} position={[2.385, 0.67, side * 0.56]} rotation={[0, 0, 0.25]}>
          <boxGeometry args={[0.025, 0.07, 0.5]} />
          <meshStandardMaterial color="#e8f0ff" emissive="#dfe9ff" emissiveIntensity={2} />
        </mesh>
      ))}
      <mesh position={[2.39, 0.52, 0]}>
        <boxGeometry args={[0.03, 0.2, 1.15]} />
        {trim}
      </mesh>
      <mesh position={[-2.38, 0.84, 0]}>
        <boxGeometry args={[0.03, 0.05, 1.6]} />
        <meshStandardMaterial color="#ff1e3c" emissive="#ff1e3c" emissiveIntensity={1.4} />
      </mesh>

      {[WHEEL.x, -WHEEL.x].flatMap((x) =>
        [WHEEL.z, -WHEEL.z].map((z) => <Wheel key={`${x}${z}`} x={x} z={z} />),
      )}
    </group>
  );
}
