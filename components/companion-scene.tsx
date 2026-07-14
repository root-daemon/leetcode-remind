"use client";

import { useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, RoundedBox } from "@react-three/drei";
import type { Group, Mesh } from "three";

const COATS = {
  cream: { body: "#d7a96f", dark: "#70482d", accent: "#f2d3a7" },
  "black-tan": { body: "#292522", dark: "#151313", accent: "#b57945" },
  charcoal: { body: "#55565b", dark: "#24252a", accent: "#9a9ca3" },
} as const;

function Dog({ coat, mood, celebrate }: { coat: keyof typeof COATS; mood: string; celebrate: number }) {
  const group = useRef<Group>(null);
  const head = useRef<Group>(null);
  const tail = useRef<Mesh>(null);
  const colors = COATS[coat] ?? COATS.cream;
  const [reducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (reducedMotion) return;
    if (group.current) {
      const celebrateBounce = celebrate ? Math.max(0, Math.sin(t * 5)) * 0.08 : 0;
      group.current.position.y = -0.15 + Math.sin(t * 2) * (mood === "happy" ? 0.035 : 0.012) + celebrateBounce;
      group.current.rotation.z = mood === "disappointed" ? -0.035 : 0;
    }
    if (head.current) {
      head.current.rotation.z =
        (mood === "disappointed" ? -0.16 : 0.05) +
        Math.sin(t * 1.6) * (mood === "happy" ? 0.035 : 0.012);
    }
    if (tail.current) {
      tail.current.rotation.z =
        -0.8 + Math.sin(t * (mood === "happy" ? 8 : 2)) * (mood === "happy" ? 0.45 : 0.08);
    }
  });

  return (
    <group ref={group} rotation={[0, -0.3, 0]}>
      <RoundedBox args={[1.22, 0.76, 0.74]} radius={0.34} smoothness={4} position={[-0.03, 0.52, 0]}>
        <meshStandardMaterial color={colors.body} roughness={0.9} />
      </RoundedBox>
      <mesh position={[-0.22, 0.7, 0]} scale={[0.48, 0.3, 0.48]}>
        <sphereGeometry args={[0.5, 16, 16]} />
        <meshStandardMaterial color={colors.accent} roughness={0.95} />
      </mesh>
      <group ref={head} position={[0.63, 1.02, 0]}>
        <RoundedBox args={[0.94, 0.88, 0.8]} radius={0.4} smoothness={5}>
          <meshStandardMaterial color={colors.body} roughness={0.9} />
        </RoundedBox>
        <mesh position={[0.5, -0.08, 0]} scale={[0.42, 0.31, 0.4]}>
          <sphereGeometry args={[0.5, 16, 16]} />
          <meshStandardMaterial color={colors.accent} />
        </mesh>
        <mesh position={[0.7, -0.03, 0]} scale={[0.11, 0.09, 0.12]}>
          <sphereGeometry args={[1, 14, 14]} />
          <meshStandardMaterial color="#171719" />
        </mesh>
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh position={[0.31, 0.17, side * 0.34]} scale={[0.09, 0.105, 0.075]}>
              <sphereGeometry args={[1, 16, 16]} />
              <meshStandardMaterial color="#0b0b0d" />
            </mesh>
            <mesh position={[0.35, 0.205, side * 0.395]} scale={0.025}>
              <sphereGeometry args={[1, 10, 10]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <RoundedBox
              args={[0.23, 0.5, 0.18]}
              radius={0.1}
              smoothness={3}
              position={[-0.12, 0.08, side * 0.42]}
              rotation={[side * 0.18, 0, side * -0.18]}
            >
              <meshStandardMaterial color={colors.dark} />
            </RoundedBox>
            <mesh position={[0.32, -0.1, side * 0.39]} scale={[0.075, 0.045, 0.03]}>
              <sphereGeometry args={[1, 12, 12]} />
              <meshStandardMaterial color="#f7a8a8" transparent opacity={0.75} />
            </mesh>
          </group>
        ))}
        {mood === "happy" && (
          <RoundedBox args={[0.12, 0.2, 0.1]} radius={0.05} smoothness={3} position={[0.53, -0.3, 0]}>
            <meshStandardMaterial color="#f58b9d" roughness={0.8} />
          </RoundedBox>
        )}
      </group>
      {[-0.48, 0.48].flatMap((x) =>
        [-0.22, 0.22].map((z) => (
          <group key={`${x}-${z}`} position={[x, 0.04, z]}>
          <RoundedBox args={[0.25, 0.5, 0.25]} radius={0.12} smoothness={3}>
            <meshStandardMaterial color={colors.dark} />
          </RoundedBox>
          <mesh position={[0.03, -0.25, 0]} scale={[0.17, 0.1, 0.17]}>
            <sphereGeometry args={[1, 12, 12]} />
            <meshStandardMaterial color={colors.accent} />
          </mesh>
          </group>
        )),
      )}
      <mesh ref={tail} position={[-0.7, 0.68, 0]} rotation={[0, 0, -0.8]}>
        <capsuleGeometry args={[0.12, 0.55, 6, 10]} />
        <meshStandardMaterial color={colors.dark} />
      </mesh>
      <mesh position={[0.46, 0.7, 0]} rotation={[0, 0, -0.05]}>
        <torusGeometry args={[0.3, 0.05, 10, 24]} />
        <meshStandardMaterial color="#67e8b4" metalness={0.12} />
      </mesh>
      <mesh position={[0.7, 0.55, 0]} scale={0.075}>
        <sphereGeometry args={[1, 14, 14]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.35} roughness={0.45} />
      </mesh>
    </group>
  );
}

export default function CompanionScene({
  coat,
  mood,
  celebrate = 0,
}: {
  coat: "cream" | "black-tan" | "charcoal";
  mood: string;
  celebrate?: number;
}) {
  return (
    <div className="h-56 w-full overflow-hidden rounded-xl bg-gradient-to-b from-rose-950/25 via-emerald-950/35 to-amber-950/25">
      <Canvas camera={{ position: [3.35, 2.15, 4.65], fov: 36 }} dpr={[1, 1.5]}>
        <ambientLight intensity={1.75} />
        <directionalLight position={[3, 5, 4]} intensity={2.35} castShadow />
        <Dog coat={coat} mood={mood} celebrate={celebrate} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.55, 0]}>
          <circleGeometry args={[3.2, 48]} />
          <meshStandardMaterial color="#231f27" roughness={1} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.1, -0.535, 0]}>
          <circleGeometry args={[1.35, 48]} />
          <meshStandardMaterial color="#36534b" roughness={1} />
        </mesh>
        <mesh position={[-1.05, -0.25, 0.65]}>
          <sphereGeometry args={[0.2, 16, 16]} />
          <meshStandardMaterial color="#f59e9e" roughness={0.8} />
        </mesh>
        <ContactShadows position={[0, -0.53, 0]} opacity={0.5} scale={5} blur={2.5} />
      </Canvas>
    </div>
  );
}
