'use client';
/**
 * FILE: src/components/landing/NetworkScene.tsx
 * PURPOSE: The single 3D hero — VERIFIED core with ALUMNI/FACULTY/INDUSTRY/STUDENT nodes, dashed connectors, soft glow.
 * TYPE: component
 * CALLED BY: components/landing/Hero.tsx via next/dynamic (ssr:false)
 * CALLS: @react-three/fiber (Canvas, useFrame), @react-three/drei (Line, Float)
 * EXPORTS: default NetworkScene
 * CONTROL FLOW: mount canvas → group slowly rotates each frame → unmount disposes WebGL context
 * SIZE: small
 */
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Line } from '@react-three/drei';
import { useRef } from 'react';
import type { Group } from 'three';

const NODES: [number, number, number][] = [[-2.2, 1.2, 0.3], [2.2, 1.1, -0.2], [-2.0, -1.3, -0.3], [2.1, -1.2, 0.4]];
const SATELLITES: [number, number, number][] = [[-1, 2.1, -0.8], [1.2, -2.1, -0.6], [3, 0, -1], [-3.1, 0.1, -0.9], [0.2, 2.4, 0.5], [-0.4, -2.4, 0.7]];

function Network() {
  const group = useRef<Group>(null);
  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.12;
  });
  return (
    <group ref={group}>
      <Float speed={1.4} floatIntensity={0.6}>
        <mesh>
          <icosahedronGeometry args={[0.75, 2]} />
          <meshStandardMaterial color="#3cddc7" emissive="#006b5f" emissiveIntensity={0.7} roughness={0.25} metalness={0.2} />
        </mesh>
        <mesh scale={1.5}>
          <sphereGeometry args={[0.75, 32, 32]} />
          <meshBasicMaterial color="#62fae3" transparent opacity={0.08} />
        </mesh>
      </Float>
      {NODES.map((p, i) => (
        <group key={i}>
          <Line points={[[0, 0, 0], p]} color="#b9c6ea" lineWidth={1.2} dashed dashSize={0.12} gapSize={0.08} />
          <Float speed={2 + i * 0.3} floatIntensity={0.4}>
            <mesh position={p}>
              <sphereGeometry args={[0.28, 32, 32]} />
              <meshStandardMaterial color="#d9e2ff" emissive="#3a4664" emissiveIntensity={0.4} roughness={0.4} />
            </mesh>
          </Float>
        </group>
      ))}
      {SATELLITES.map((p, i) => (
        <group key={`s${i}`}>
          <Line points={[NODES[i % 4], p]} color="#525e7d" lineWidth={0.8} dashed dashSize={0.06} gapSize={0.08} transparent opacity={0.6} />
          <mesh position={p}>
            <sphereGeometry args={[0.1, 16, 16]} />
            <meshBasicMaterial color="#80d5cb" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export default function NetworkScene() {
  return (
    <Canvas camera={{ position: [0, 0, 7], fov: 50 }} dpr={[1, 1.75]} gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}>
      <ambientLight intensity={0.6} />
      <pointLight position={[4, 4, 6]} intensity={40} color="#ffffff" />
      <pointLight position={[-4, -3, 2]} intensity={20} color="#62fae3" />
      <Network />
    </Canvas>
  );
}
