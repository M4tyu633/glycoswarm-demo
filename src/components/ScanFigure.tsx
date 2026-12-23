"use client";

import { useMemo } from "react";
import * as THREE from "three";

// A schematic body in the original map's coordinates. Each cross-section
// contains its height, center, width and depth radii and optional Z offset.
type Slice = [number, number, number, number, number?];
const head: Slice[] = [
  [1.17, 0, 0.008, 0.015],
  [1.164, 0, 0.037, 0.055],
  [1.14, 0, 0.075, 0.086],
  [1.106, 0, 0.089, 0.104],
  [1.07, 0, 0.091, 0.107],
  [1.04, 0, 0.087, 0.103, 0.006],
  [1.01, 0, 0.076, 0.091, 0.013],
  [0.974, 0, 0.052, 0.07, 0.03],
  [0.965, 0, 0.03, 0.034, 0.06],
];
const body: Slice[] = [
  [1.012, 0, 0.049, 0.052],
  [0.925, 0, 0.056, 0.053],
  [0.895, 0, 0.093, 0.069],
  [0.869, 0, 0.174, 0.092],
  [0.848, 0, 0.213, 0.1],
  [0.81, 0, 0.219, 0.105],
  [0.751, 0, 0.187, 0.134],
  [0.689, 0, 0.173, 0.128],
  [0.579, 0, 0.143, 0.114],
  [0.515, 0, 0.137, 0.113],
  [0.458, 0, 0.158, 0.119],
  [0.391, 0, 0.169, 0.123],
  [0.337, 0, 0.16, 0.11],
  [0.308, 0, 0.11, 0.082],
  [0.299, 0, 0.049, 0.048],
];
const arm: Slice[] = [
  [0.852, 0.185, 0.03, 0.041],
  [0.827, 0.204, 0.055, 0.073],
  [0.785, 0.215, 0.061, 0.071],
  [0.728, 0.225, 0.05, 0.057],
  [0.68, 0.242, 0.051, 0.054],
  [0.585, 0.267, 0.036, 0.04, -0.012],
  [0.54, 0.28, 0.044, 0.046],
  [0.415, 0.317, 0.024, 0.029, 0.025],
  [0.367, 0.33, 0.021, 0.022, 0.039],
  [0.316, 0.341, 0.032, 0.02, 0.048],
  [0.273, 0.352, 0.028, 0.018, 0.049],
  [0.231, 0.362, 0.021, 0.01, 0.045],
  [0.22, 0.365, 0.006, 0.004, 0.045],
];
const leg: Slice[] = [
  [0.41, 0.08, 0.077, 0.085],
  [0.363, 0.081, 0.087, 0.102],
  [0.29, 0.088, 0.083, 0.099],
  [0.208, 0.096, 0.074, 0.087],
  [0.099, 0.104, 0.052, 0.061, 0.016],
  [0.052, 0.107, 0.049, 0.056, 0.013],
  [0.019, 0.107, 0.043, 0.047, 0.004],
  [-0.049, 0.107, 0.054, 0.068, -0.008],
  [-0.116, 0.11, 0.046, 0.053, -0.014],
  [-0.21, 0.114, 0.029, 0.036, -0.01],
  [-0.253, 0.117, 0.031, 0.036],
  [-0.272, 0.118, 0.036, 0.069, 0.021],
  [-0.299, 0.122, 0.049, 0.103, 0.055],
  [-0.32, 0.124, 0.048, 0.096, 0.054],
];
const parts: Slice[][] = [
  head,
  body,
  arm,
  leg,
  ...[arm, leg].map((rows) =>
    rows.map(([y, x, a, b, z]): Slice => [y, -x, a, b, z]),
  ),
];

function skin() {
  const positions: number[] = [],
    indices: number[] = [];
  const edges = 32;
  for (const part of parts) {
    const start = positions.length / 3;
    for (let row = 0; row < part.length; row++) {
      const [y, x, rx, rz, z = 0] = part[row];
      for (let i = 0; i < edges; i++) {
        const t = (Math.PI * 2 * i) / edges;
        positions.push(x + rx * Math.cos(t), y, z + rz * Math.sin(t));
        if (!row) continue;
        const lo = start + row * edges,
          a = lo + i,
          b = lo + ((i + 1) % edges);
        indices.push(a - edges, b - edges, a, b - edges, b, a);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const vertex = `
 varying vec3 vNormalView, vEye;
 varying float y;
 void main() {
   vec4 point=modelViewMatrix*vec4(position,1.);
   vEye=-point.xyz;
   vNormalView=normalMatrix*normal;
   y=position.y;
   gl_Position=projectionMatrix*point;
 }`;
const fragment = `
 varying vec3 vNormalView, vEye;
 varying float y;
 void main() {
   float edge=pow(1.-abs(dot(normalize(vNormalView),normalize(vEye))),1.9);
   float latitude=abs(fract(y*38.)-.5);
   float ink=1.-smoothstep(.01,.07+fwidth(y)*18.,latitude);
   gl_FragColor=vec4(mix(vec3(.06,.48,.57),vec3(.60,1.,.91),edge),.19+.53*edge+.13*ink);
 }`;

// All contours render in one line set. Updating a sample only changes markers.
function contours() {
  const v: number[] = [];
  type Pt = [number, number, number];
  const curve = (...points: Pt[]) => {
    const chain = new THREE.CatmullRomCurve3(
      points.map((p) => new THREE.Vector3(...p)),
    ).getPoints(24);
    for (let i = 1; i < chain.length; i++)
      v.push(...chain[i - 1].toArray(), ...chain[i].toArray());
  };
  for (const side of [-1, 1]) {
    const x = (a: number) => side * a;
    curve(
      [0, 1.055, -0.04],
      [x(0.015), 0.84, -0.047],
      [x(0.012), 0.61, -0.069],
      [x(0.011), 0.351, -0.072],
    );
    curve(
      [0, 0.798, 0.04],
      [x(0.1), 0.846, 0.057],
      [x(0.2), 0.815, 0.03],
      [x(0.264), 0.592, -0.005],
      [x(0.328), 0.368, 0.042],
      [x(0.35), 0.26, 0.043],
    );
    curve(
      [0, 0.45, -0.03],
      [x(0.086), 0.357, -0.02],
      [x(0.11), 0.073, 0.02],
      [x(0.116), -0.226, 0],
      [x(0.12), -0.292, 0.118],
    );
    curve(
      [0, 0.468, -0.035],
      [x(0.03), 0.478, -0.043],
      [x(0.075), 0.454, -0.068],
    );
    curve(
      [x(0.061), 0.694, 0.05],
      [0, 0.74, 0.071],
      [x(0.019), 0.859, 0.015],
      [x(0.017), 0.98, 0.043],
      [x(0.04), 1.055, 0.079],
    );
    for (let i = 0; i < 7; i++) {
      const y = 0.818 - i * 0.035,
        rx = 0.135 + 0.032 * Math.sin((Math.PI * i) / 6);
      curve(
        [x(0.009), y, -0.079],
        [x(rx * 0.77), y - 0.007, -0.059],
        [x(rx), y - 0.036, 0.008],
        [x(rx * 0.76), y - 0.048, 0.074],
        [x(0.014 + 0.009 * i), y - 0.046, 0.091],
      );
    }
    for (let i = 0; i < 5; i++) {
      const q = (i - 2) * 0.011;
      curve(
        [x(0.31), 0.445, 0.032],
        [x(0.341 + q), 0.314, 0.049],
        [x(0.358 + q), 0.259 + Math.abs(q) * 0.64, 0.046],
      );
    }
  }
  const lines = new THREE.BufferGeometry();
  lines.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  return lines;
}

export function ScanFigure({ offset }: { offset: number }) {
  const geo = useMemo(skin, []),
    lines = useMemo(contours, []);
  return (
    <group position={[0, offset, 0]}>
      <mesh geometry={geo} renderOrder={1}>
        <shaderMaterial
          transparent
          depthWrite={false}
          vertexShader={vertex}
          fragmentShader={fragment}
        />
      </mesh>
      <lineSegments geometry={lines} renderOrder={2}>
        <lineBasicMaterial
          color="#81e5f9"
          opacity={0.44}
          transparent
          depthWrite={false}
        />
      </lineSegments>
    </group>
  );
}

// Use the same silhouette and hit points for the 2D map.
export function AtlasOutline() {
  return (
    <g stroke="#7edccd" strokeWidth=".003" fill="#358fa0" fillOpacity=".48">
      {parts.map((part, i) => (
        <polygon
          key={i}
          points={[
            ...part.map(([y, x, rx]) => [x - rx, y]),
            ...part.map(([y, x, rx]) => [x + rx, y]).reverse(),
          ]
            .map((p) => p.join(","))
            .join(" ")}
        />
      ))}
      <path
        d="M0 1.02V.345 M-.35 .27L-.21 .82H.21L.35 .27M-.12 -.26L-.09 .32L0 .42L.09 .32L.12 -.26"
        fill="none"
        strokeOpacity=".7"
      />
    </g>
  );
}
