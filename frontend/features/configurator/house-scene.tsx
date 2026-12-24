"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { PMREMGenerator, Vector3 } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { HouseConfig, PartKey } from "./catalog";
import { HouseModel } from "./house-model";

/** Bo'lim tanlanganda kamera shu nuqtaga o'tadi */
const VIEWS: Record<PartKey, Vector3> = {
  roof: new Vector3(13.5, 9, 17),
  walls: new Vector3(11.5, 4.2, 17.5),
  fence: new Vector3(-19, 6, 15.5),
};
const TARGET = new Vector3(0, 1.6, 0);
/** Shu nisbatdan tor oynada kamera uzoqlashadi, uy chetlari qirqilmaydi */
const FIT_ASPECT = 1.6;
const BACKDROP = "#15171a";

/** Metall yuzalarda yengil aks beradigan xona yorug'ligi */
function Reflections() {
  const { gl, scene, invalidate } = useThree();
  useEffect(() => {
    const generator = new PMREMGenerator(gl);
    const texture = generator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = texture;
    scene.environmentIntensity = 0.5;
    invalidate();
    return () => {
      scene.environment = null;
      texture.dispose();
      generator.dispose();
    };
  }, [gl, scene, invalidate]);
  return null;
}

/** Sichqoncha yoki barmoq bilan aylantirish va bo'lim almashganda silliq o'tish */
function CameraRig({ part }: { part: PartKey }) {
  const { camera, gl, invalidate } = useThree();
  const aspect = useThree(({ size }) => size.width / size.height);
  const controls = useRef<OrbitControls>(null);
  const goal = useRef<Vector3>(null);

  useEffect(() => {
    const orbit = new OrbitControls(camera, gl.domElement);
    Object.assign(orbit, { enablePan: false, enableDamping: true, minDistance: 10, maxDistance: 44, maxPolarAngle: Math.PI / 2 - 0.06 });
    orbit.target.copy(TARGET);
    orbit.addEventListener("change", () => invalidate());
    orbit.addEventListener("start", () => {
      goal.current = null;
    });
    // Telefonda sahifani vertikal aylantirish ishlayversin
    gl.domElement.style.touchAction = "pan-y";
    controls.current = orbit;
    return () => orbit.dispose();
  }, [camera, gl, invalidate]);

  useEffect(() => {
    goal.current = VIEWS[part].clone().multiplyScalar(Math.max(1, FIT_ASPECT / aspect));
    invalidate();
  }, [part, aspect, invalidate]);

  useFrame((_, delta) => {
    if (goal.current) {
      camera.position.lerp(goal.current, 1 - Math.exp(-4 * Math.min(delta, 0.05)));
      if (camera.position.distanceTo(goal.current) < 0.02) goal.current = null;
      invalidate();
    }
    controls.current?.update();
  });
  return null;
}

export default function HouseScene({ config, part }: { config: HouseConfig; part: PartKey }) {
  return (
    <Canvas
      shadows="percentage"
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ position: VIEWS.roof.toArray(), fov: 34, near: 0.5, far: 120 }}
      gl={{ antialias: true }}
      role="img"
      aria-label="Bir qavatli uy modeli: tom, devor va panjara tanlangan rangda"
    >
      <color attach="background" args={[BACKDROP]} />
      <fog attach="fog" args={[BACKDROP, 30, 70]} />
      <hemisphereLight args={["#b9c4d6", "#2a241c", 0.7]} />
      <directionalLight
        position={[14, 15, 9]}
        intensity={2.6}
        color="#ffe2b8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-normalBias={0.04}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
      />
      <directionalLight position={[-12, 7, -8]} intensity={0.6} color="#93a9cc" />
      <pointLight position={[-0.5, 2.6, 6.2]} intensity={14} distance={9} color="#ffb066" />
      <Reflections />
      <HouseModel config={config} />
      <CameraRig part={part} />
    </Canvas>
  );
}
