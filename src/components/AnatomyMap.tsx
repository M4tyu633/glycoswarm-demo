"use client";

import { Html, OrbitControls } from "@react-three/drei";
import { Canvas, type ThreeEvent } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useState } from "react";

import type { SpecialistResult } from "../types/index.ts";

import { AtlasOutline, ScanFigure } from "./ScanFigure";

// Preserve the archived rig and specialist IDs. Marker colors identify a branch.
// Muted hollow markers represent missing evidence, never a clinical severity.

type HotspotKey = "retinal" | "cardiovascular" | "renal" | "neuropathy";

const LABELS: Record<HotspotKey, string> = {
  retinal: "Retina",
  renal: "Kidneys",
  neuropathy: "Nerves",
  cardiovascular: "Heart and vessels",
};

/* --- the rig. Pelvis-centred frame, y = 0 at the hips. Carried across from
 * the original component unchanged. --------------------------------------- */
const HEAD_R = 0.115;
const HEAD_Y = 1.05;
const TORSO_Y = 0.585;
const TORSO_R = 0.156;
const TORSO_LEN = 0.4;
const SHOULDER_X = 0.21;
const SHOULDER_Y = 0.82;
const ARM_LEN = 0.55;
const ARM_ANGLE = 0.25;
const HIP_X = 0.085;
const LEG_LEN = 0.62;
const LEG_R = 0.065;
const LEG_ANGLE = 0.05;
const HIP_Y = TORSO_Y - TORSO_LEN / 2 - 0.035;

function limbEndpoint(
  pivot: [number, number, number],
  length: number,
  angle: number,
  side: number,
): [number, number, number] {
  const [px, py, pz] = pivot;
  return [
    px + length * Math.sin(side * angle),
    py - length * Math.cos(side * angle),
    pz,
  ];
}

const FIGURE_TOP_Y = HEAD_Y + HEAD_R;
const FIGURE_BOTTOM_Y = HIP_Y - LEG_LEN * Math.cos(LEG_ANGLE) - LEG_R;
const RIG_Y_OFFSET = -(FIGURE_TOP_Y + FIGURE_BOTTOM_Y) / 2;

const TORSO_EMBED = 0.065;
const HEAD_EMBED = 0.03;
const ARM_TIP_PULLBACK = 0.05;
const LEG_TIP_PULLBACK = 0.06;

const hotspots: Record<
  HotspotKey,
  { points: [number, number, number][]; labelOffset: [number, number, number] }
> = {
  retinal: {
    points: [
      [-0.04, HEAD_Y + 0.01, HEAD_R - HEAD_EMBED],
      [0.04, HEAD_Y + 0.01, HEAD_R - HEAD_EMBED],
    ],
    labelOffset: [-0.37, -0.035, 0],
  },
  cardiovascular: {
    points: [[0.057, TORSO_Y + 0.14, TORSO_R - TORSO_EMBED]],
    labelOffset: [0.4, 0.04, 0],
  },
  renal: {
    points: [
      [-0.075, TORSO_Y - 0.13, -(TORSO_R - TORSO_EMBED)],
      [0.075, TORSO_Y - 0.13, -(TORSO_R - TORSO_EMBED)],
    ],
    labelOffset: [-0.46, 0.035, 0],
  },
  neuropathy: {
    points: [
      limbEndpoint(
        [-SHOULDER_X, SHOULDER_Y, 0],
        ARM_LEN - ARM_TIP_PULLBACK,
        ARM_ANGLE,
        -1,
      ),
      limbEndpoint(
        [SHOULDER_X, SHOULDER_Y, 0],
        ARM_LEN - ARM_TIP_PULLBACK,
        ARM_ANGLE,
        1,
      ),
      limbEndpoint(
        [-HIP_X, HIP_Y, 0],
        LEG_LEN - LEG_TIP_PULLBACK,
        LEG_ANGLE,
        -1,
      ),
      limbEndpoint([HIP_X, HIP_Y, 0], LEG_LEN - LEG_TIP_PULLBACK, LEG_ANGLE, 1),
    ],
    labelOffset: [-0.095, -0.18, 0],
  },
};

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

function useWebGL() {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      const c = document.createElement("canvas");
      setOk(!!c.getContext("webgl2"));
    } catch {
      setOk(false);
    }
  }, []);
  return ok;
}

function Markers({
  results,
  colours,
  active,
  onHover,
  onSelect,
}: {
  results: SpecialistResult[];
  colours: Record<string, string>;
  active: string | null;
  onHover: (k: string | null) => void;
  onSelect: (k: string) => void;
}) {
  const byId = useMemo(
    () =>
      results.reduce<Record<string, SpecialistResult>>((acc, r) => {
        acc[r.specialist] = r;
        return acc;
      }, {}),
    [results],
  );

  return (
    <group position={[0, RIG_Y_OFFSET, 0]}>
      {(Object.keys(hotspots) as HotspotKey[]).map((key) => {
        const found = byId[key];
        if (!found) return null;
        const meta = hotspots[key];
        const isActive = active === key;
        // Colour is the SPECIALIST, never a severity band. See the file note.
        const colour = found.available ? colours[key] : "#7e929b";
        const r = isActive ? 0.027 : 0.018;

        return (
          <group key={key}>
            {meta.points.map((p, i) => (
              <group key={i} position={p}>
                {/* Oversized invisible hit target, so a 20px dot is still
                    reachable with a thumb. */}
                <mesh
                  onPointerOver={(e: ThreeEvent<PointerEvent>) => {
                    e.stopPropagation();
                    onHover(key);
                    document.body.style.cursor = "pointer";
                  }}
                  onPointerOut={(e: ThreeEvent<PointerEvent>) => {
                    e.stopPropagation();
                    onHover(null);
                    document.body.style.cursor = "auto";
                  }}
                  onClick={(e: ThreeEvent<MouseEvent>) => {
                    e.stopPropagation();
                    if (e.delta < 5) onSelect(key);
                  }}
                >
                  <sphereGeometry args={[0.1, 10, 10]} />
                  <meshBasicMaterial
                    transparent
                    opacity={0}
                    depthWrite={false}
                  />
                </mesh>

                {isActive ? (
                  <mesh renderOrder={18}>
                    <sphereGeometry args={[r + 0.036, 16, 16]} />
                    <meshBasicMaterial
                      color={colour}
                      transparent
                      opacity={0.22}
                      depthWrite={false}
                      depthTest={false}
                    />
                  </mesh>
                ) : null}

                <mesh renderOrder={19}>
                  <sphereGeometry args={[r * 1.6, 14, 14]} />
                  <meshBasicMaterial
                    color={colour}
                    transparent
                    opacity={found.available ? 0.28 : 0.14}
                    depthWrite={false}
                    depthTest={false}
                  />
                </mesh>

                <mesh renderOrder={20}>
                  <sphereGeometry args={[r, 16, 16]} />
                  {found.available ? (
                    <meshStandardMaterial
                      color={colour}
                      emissive={colour}
                      emissiveIntensity={0.9}
                      roughness={0.35}
                      transparent
                      depthTest={false}
                    />
                  ) : (
                    /* Unavailable is hollow and grey. It is never a colour on
                       a severity ramp, because there is no severity to show. */
                    <meshBasicMaterial
                      color={colour}
                      wireframe
                      transparent
                      opacity={0.85}
                      depthTest={false}
                    />
                  )}
                </mesh>
              </group>
            ))}

            {isActive ? (
              <Html
                position={[
                  meta.points[0][0] + meta.labelOffset[0],
                  meta.points[0][1] + meta.labelOffset[1],
                  meta.points[0][2] + meta.labelOffset[2],
                ]}
                center
                occlude={false}
                zIndexRange={[3, 1]}
                style={{ pointerEvents: "none" }}
              >
                <span className="map-tag" style={{ color: colour }}>
                  {LABELS[key]}
                </span>
              </Html>
            ) : null}
          </group>
        );
      })}
    </group>
  );
}

export default function AnatomyMap({
  results,
  colours,
  active,
  onSelect,
}: {
  results: SpecialistResult[];
  colours: Record<string, string>;
  active: string | null;
  onSelect: (k: string) => void;
}) {
  const reduced = useReducedMotion();
  const webgl = useWebGL();
  const [hover, setHover] = useState<string | null>(null);

  const [lost, setLost] = useState(false);
  if (!webgl || lost) {
    return (
      <div className="relative h-full w-full map-flat">
        <svg
          viewBox="-.9 -1.25 1.8 1.68"
          aria-label="Specialist map"
          role="group"
        >
          <g transform="scale(1 -1)">
            <AtlasOutline />
            {results.map((result) => {
              const id = result.specialist as HotspotKey;
              const meta = hotspots[id];
              if (!meta) return null;
              const color = result.available ? colours[id] : "#80939a";
              return (
                <g
                  key={id}
                  role="button"
                  aria-label={LABELS[id]}
                  aria-pressed={active === id}
                  tabIndex={0}
                  onClick={() => onSelect(id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelect(id);
                    }
                  }}
                >
                  {meta.points.map(([x, y], i) => (
                    <g key={i}>
                      <circle cx={x} cy={y} r={0.1} fill="transparent" />
                      <circle
                        cx={x}
                        cy={y}
                        r={active === id ? 0.066 : 0.046}
                        fill={color}
                        fillOpacity={active === id ? 0.34 : 0.18}
                      />
                      <circle
                        cx={x}
                        cy={y}
                        r={active === id ? 0.031 : 0.02}
                        stroke={color}
                        strokeWidth=".009"
                        fill={result.available ? color : "#07191f"}
                      />
                    </g>
                  ))}
                </g>
              );
            })}
          </g>
        </svg>
        <span className="map-caption">
          Select a marker or a specialist below
        </span>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full map-live">
      <Canvas
        aria-hidden="true"
        frameloop="demand"
        camera={{ position: [0, 0.05, 2.75], fov: 35.5 }}
        dpr={[1, 1.75]}
        gl={{ alpha: true, antialias: true }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0);
          gl.domElement.addEventListener(
            "webglcontextlost",
            () => setLost(true),
            { once: true },
          );
        }}
      >
        <ambientLight intensity={0.7} />
        <directionalLight
          position={[2, 3, 2]}
          intensity={0.9}
          color="#dfeef0"
        />
        <pointLight
          position={[-2, 0.6, -1.2]}
          intensity={0.5}
          color="#3ba8b6"
        />
        <pointLight position={[0.5, 1, 1.8]} intensity={0.35} color="#f2f7f5" />
        <Suspense fallback={null}>
          <ScanFigure offset={RIG_Y_OFFSET} />
          <Markers
            results={results}
            colours={colours}
            active={hover ?? active}
            onHover={setHover}
            onSelect={onSelect}
          />
        </Suspense>
        <OrbitControls
          enablePan={false}
          enableZoom={false}
          minDistance={2.1}
          maxDistance={3.4}
          minPolarAngle={Math.PI * 0.36}
          maxPolarAngle={Math.PI * 0.64}
          autoRotate={false}

          enableDamping={!reduced}
          dampingFactor={0.08}
        />
      </Canvas>
    </div>
  );
}
