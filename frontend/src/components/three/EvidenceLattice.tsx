import { Html, RoundedBox } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";

const VERTEX_SHADER = `
  attribute vec3 aGridPos;
  attribute vec3 aClusterPos;
  attribute vec3 aCardPos;
  attribute float aSeed;
  uniform float uProgress;
  uniform float uTime;
  varying float vSeed;
  varying float vAlpha;

  void main() {
    vSeed = aSeed;
    vec3 noisePos = position + vec3(
      sin(uTime * 0.45 + aSeed * 12.0) * 0.16,
      cos(uTime * 0.35 + aSeed * 9.0) * 0.16,
      sin(uTime * 0.30 + aSeed * 7.0) * 0.12
    );

    vec3 pos;
    float alpha = 0.36;
    if (uProgress < 0.25) {
      float t = smoothstep(0.0, 0.25, uProgress);
      pos = mix(noisePos, aGridPos, t);
      alpha = mix(0.32, 0.48, t);
    } else if (uProgress < 0.65) {
      float t = smoothstep(0.25, 0.65, uProgress);
      pos = mix(aGridPos, aClusterPos, t);
      alpha = mix(0.48, 0.65, t);
    } else {
      float t = smoothstep(0.65, 1.0, uProgress);
      pos = mix(aClusterPos, aCardPos, t);
      alpha = mix(0.65, 0.18, t);
    }

    // Dissolve ~15% duplicate postings as lattice forms
    if (aSeed > 0.85 && uProgress > 0.20) {
      alpha *= max(0.0, 1.0 - (uProgress - 0.20) * 4.5);
    }

    vAlpha = alpha;
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = mix(3.2, 5.0, step(0.82, aSeed)) * (4.0 / max(1.0, -mvPos.z));
  }
`;

const FRAGMENT_SHADER = `
  varying float vSeed;
  varying float vAlpha;

  void main() {
    vec2 d = gl_PointCoord - vec2(0.5);
    if (dot(d, d) > 0.25) discard;
    vec3 ink = vec3(0.055, 0.055, 0.071);
    vec3 indigo = vec3(0.263, 0.220, 0.792);
    vec3 col = vSeed > 0.78 ? indigo : ink;
    gl_FragColor = vec4(col, vAlpha);
  }
`;

const CLUSTERS = [
  { label: "SQL 68%", pos: [-1.5, 0.9, 0.2] as [number, number, number] },
  { label: "Python 54%", pos: [1.4, 0.85, -0.2] as [number, number, number] },
  { label: "Power BI 41%", pos: [-1.2, -0.85, 0.1] as [number, number, number] },
  { label: "AWS 36%", pos: [1.35, -0.75, 0.3] as [number, number, number] },
  { label: "Docker 29%", pos: [0.0, 1.35, -0.1] as [number, number, number] },
];

function LatticeScene({ progressRef }: { progressRef: MutableRefObject<number> }) {
  const { camera, invalidate } = useThree();
  const pointsMatRef = useRef<THREE.ShaderMaterial>(null);
  const cardGroupRef = useRef<THREE.Group>(null);
  const [showLabels, setShowLabels] = useState(false);
  const [showCard, setShowCard] = useState(false);

  const count = typeof navigator !== "undefined" && navigator.hardwareConcurrency <= 4 ? 2200 : 4800;

  const geometry = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const grid = new Float32Array(count * 3);
    const cluster = new Float32Array(count * 3);
    const card = new Float32Array(count * 3);
    const seed = new Float32Array(count);

    const cols = Math.ceil(Math.cbrt(count));
    for (let i = 0; i < count; i++) {
      const s = ((i * 9301 + 49297) % 233280) / 233280;
      seed[i] = s;

      // Noise cloud
      const angle = s * Math.PI * 2 * 7.0;
      const rad = 1.2 + ((i % 97) / 97) * 2.2;
      pos[i * 3] = Math.cos(angle) * rad;
      pos[i * 3 + 1] = (((i * 31) % 100) / 100 - 0.5) * 3.2;
      pos[i * 3 + 2] = Math.sin(angle) * rad * 0.7;

      // Clean 3D lattice grid
      const gx = (i % cols) / cols - 0.5;
      const gy = (Math.floor(i / cols) % cols) / cols - 0.5;
      const gz = Math.floor(i / (cols * cols)) / cols - 0.5;
      grid[i * 3] = gx * 3.6;
      grid[i * 3 + 1] = gy * 2.6;
      grid[i * 3 + 2] = gz * 1.8;

      // Clusters
      const c = CLUSTERS[i % CLUSTERS.length];
      const theta = s * Math.PI * 2 * 13.0;
      const phi = ((i % 41) / 41) * Math.PI;
      const r = 0.25 + ((i % 19) / 19) * 0.35;
      cluster[i * 3] = c.pos[0] + Math.sin(phi) * Math.cos(theta) * r;
      cluster[i * 3 + 1] = c.pos[1] + Math.cos(phi) * r;
      cluster[i * 3 + 2] = c.pos[2] + Math.sin(phi) * Math.sin(theta) * r;

      // Condensed brief card perimeter
      card[i * 3] = (gx * 1.7);
      card[i * 3 + 1] = (gy * 1.15);
      card[i * 3 + 2] = 0.05;
    }

    geom.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geom.setAttribute("aGridPos", new THREE.BufferAttribute(grid, 3));
    geom.setAttribute("aClusterPos", new THREE.BufferAttribute(cluster, 3));
    geom.setAttribute("aCardPos", new THREE.BufferAttribute(card, 3));
    geom.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    return geom;
  }, [count]);

  const uniforms = useMemo(
    () => ({
      uProgress: { value: 0 },
      uTime: { value: 0 },
    }),
    [],
  );

  useFrame((state) => {
    const p = progressRef.current;
    if (pointsMatRef.current) {
      pointsMatRef.current.uniforms.uProgress.value = THREE.MathUtils.lerp(
        pointsMatRef.current.uniforms.uProgress.value,
        p,
        0.12,
      );
      pointsMatRef.current.uniforms.uTime.value = state.clock.elapsedTime;
    }
    // Gentle pointer parallax <= 4 deg
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, state.pointer.x * 0.28, 0.06);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, state.pointer.y * 0.2, 0.06);
    camera.lookAt(0, 0, 0);

    if (cardGroupRef.current) {
      const cardScale = p > 0.72 ? Math.min(1, (p - 0.72) / 0.2) : 0.001;
      cardGroupRef.current.scale.setScalar(cardScale);
      cardGroupRef.current.rotation.y = state.pointer.x * 0.08;
    }

    const wantLabels = p >= 0.42 && p <= 0.74;
    if (wantLabels !== showLabels) setShowLabels(wantLabels);
    const wantCard = p > 0.74;
    if (wantCard !== showCard) setShowCard(wantCard);
    invalidate();
  });

  return (
    <>
      <ambientLight intensity={0.9} />
      <directionalLight position={[4, 5, 6]} intensity={1.2} />
      <points geometry={geometry}>
        <shaderMaterial
          ref={pointsMatRef}
          vertexShader={VERTEX_SHADER}
          fragmentShader={FRAGMENT_SHADER}
          uniforms={uniforms}
          transparent
          depthWrite={false}
        />
      </points>

      {showLabels &&
        CLUSTERS.map((c) => (
          <Html key={c.label} position={c.pos} center distanceFactor={6}>
            <div className="pointer-events-none whitespace-nowrap rounded-pill border border-line bg-surface/90 px-2.5 py-1 font-mono text-[11px] text-accent shadow-1">
              {c.label}
            </div>
          </Html>
        ))}

      <group ref={cardGroupRef} scale={0.001}>
        <RoundedBox args={[2.3, 1.45, 0.08]} radius={0.12} smoothness={4}>
          <meshPhysicalMaterial
            color="#FFFFFF"
            transmission={0.65}
            roughness={0.18}
            thickness={0.3}
            clearcoat={0.6}
          />
        </RoundedBox>
        {showCard && (
          <Html position={[0, 0, 0.06]} center transform distanceFactor={3.5}>
            <div className="w-[220px] rounded-md border border-line bg-surface/95 p-3 shadow-2 text-left pointer-events-none">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-mono text-[10px] text-accent bg-accent-tint px-1.5 py-0.5 rounded">
                  VERIFIED BRIEF
                </span>
                <span className="text-[10px] font-mono text-verified">✓ 100%</span>
              </div>
              <p className="text-xs font-semibold text-ink">Data Analyst · Bangalore</p>
              <p className="text-[11px] text-ink-2 mt-1">Median ₹12.8L · Outlook Competitive</p>
            </div>
          </Html>
        )}
      </group>
    </>
  );
}

export default function EvidenceLattice({ progressRef }: { progressRef: MutableRefObject<number> }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => setVisible(entries[0].isIntersecting),
      { threshold: 0.01 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="w-full h-full" aria-hidden="true">
      <Canvas
        dpr={[1, 1.75]}
        frameloop={visible ? "always" : "never"}
        camera={{ position: [0, 0, 5.2], fov: 42 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <LatticeScene progressRef={progressRef} />
      </Canvas>
    </div>
  );
}
