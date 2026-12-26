"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { Vector3 } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Vector } from "../calc/roof";

/** `yaw` va `pitch`: kamera nuqtaga qaysi tomondan qaraydi, radian. `reach`: eng uzoq ko'rinadigan masofa, metr. */
export type Shot = { target: Vector; distance: number; yaw: number; pitch: number; reach: number };

const directionOf = (yaw: number, pitch: number) => new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
/** Kamera yerga kirib ketmasin */
const LOWEST = 0.35;

/**
 * Sichqoncha yoki barmoq bilan aylantirish. `shotKey` o'zgarsa, kamera yangi ko'rinishga silliq o'tadi.
 * Faqat uy o'lchami o'zgarsa, foydalanuvchi tanlagan burchak saqlanadi.
 */
export function CameraRig({ shot, shotKey, spinning, onTouch }: { shot: Shot; shotKey: string; spinning: boolean; onTouch: () => void }) {
  const { camera, gl, invalidate } = useThree();
  const controls = useRef<OrbitControls>(null);
  const goal = useRef<{ position: Vector3; target: Vector3 }>(null);
  const shown = useRef<{ key: string; distance: number }>(null);
  const { distance, yaw, pitch, reach } = shot;
  const [x, height, y] = shot.target;

  useEffect(() => {
    const orbit = new OrbitControls(camera, gl.domElement);
    Object.assign(orbit, { enablePan: false, enableDamping: true, autoRotateSpeed: 1.2 });
    orbit.addEventListener("change", () => invalidate());
    // Telefonda sahifani barmoq bilan pastga surish ishlayversin
    gl.domElement.style.touchAction = "pan-y";
    controls.current = orbit;
    return () => orbit.dispose();
  }, [camera, gl, invalidate]);

  useEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    const stop = () => {
      goal.current = null;
      onTouch();
    };
    orbit.addEventListener("start", stop);
    return () => orbit.removeEventListener("start", stop);
  }, [onTouch]);

  useEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    const target = new Vector3(x, height, y);
    const isNewShot = shown.current?.key !== shotKey;
    const direction = isNewShot ? directionOf(yaw, pitch) : camera.position.clone().sub(orbit.target).normalize();
    const zoom = isNewShot ? 1 : camera.position.distanceTo(orbit.target) / shown.current!.distance;
    const next = { target, position: target.clone().addScaledVector(direction, distance * zoom) };

    Object.assign(orbit, { minDistance: distance * 0.35, maxDistance: distance * 2, maxPolarAngle: pitch < 0 ? 2.1 : 1.52 });
    if (shown.current) goal.current = next;
    else {
      camera.position.copy(next.position);
      orbit.target.copy(target);
    }
    shown.current = { key: shotKey, distance };
    // Yaqin chegara masofaga qarab: juda katta uyda ham ustma-ust yuzalar bir-biriga aralashib ketmaydi
    Object.assign(camera, { near: distance * 0.01, far: reach });
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, invalidate, shotKey, x, height, y, distance, yaw, pitch, reach]);

  useEffect(() => {
    if (controls.current) controls.current.autoRotate = spinning;
    invalidate();
  }, [spinning, invalidate]);

  useFrame((_, delta) => {
    const orbit = controls.current;
    if (!orbit) return;
    if (goal.current) {
      const share = 1 - Math.exp(-5 * Math.min(delta, 0.05));
      camera.position.lerp(goal.current.position, share);
      orbit.target.lerp(goal.current.target, share);
      if (camera.position.distanceTo(goal.current.position) < 0.02) goal.current = null;
      invalidate();
    }
    orbit.update();
    if (camera.position.y < LOWEST) {
      camera.position.y = LOWEST;
      camera.lookAt(orbit.target);
    }
    if (spinning) invalidate();
  });
  return null;
}
