"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { PMREMGenerator } from "three";
import { HORIZON, sky } from "./textures";
import { useDisposable } from "./use-disposable";

/** Kunduzgi osmon: orqa fon, uzoqdagi tuman va metall hamda oynadagi aks */
export function Surroundings({ size }: { size: number }) {
  const { gl, scene, invalidate } = useThree();
  const background = useDisposable(sky, []);
  useEffect(() => {
    const generator = new PMREMGenerator(gl);
    const target = generator.fromEquirectangular(background);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.75;
    invalidate();
    return () => {
      scene.environment = null;
      target.dispose();
      generator.dispose();
    };
  }, [gl, scene, invalidate, background]);
  return (
    <>
      <primitive object={background} attach="background" />
      <fog attach="fog" args={[HORIZON, size * 4, size * 14]} />
    </>
  );
}

/** Quyosh va osmondan tushgan yumshoq yorug'lik */
export function Lights({ size }: { size: number }) {
  // Telefon xotirasi kam: u yerda soya xaritasi kichikroq
  const shadow = window.innerWidth < 768 ? 2048 : 4096;
  return (
    <>
      <hemisphereLight args={["#dbe8f5", "#6f6a58", 0.7]} />
      <directionalLight
        key={size}
        position={[size * 0.9, size * 1.05, size * 0.85]}
        intensity={3.5}
        color="#fff0d8"
        castShadow
        shadow-mapSize={[shadow, shadow]}
        shadow-normalBias={0.03}
        shadow-bias={-0.0003}
        shadow-camera-left={-size}
        shadow-camera-right={size}
        shadow-camera-top={size}
        shadow-camera-bottom={-size}
        shadow-camera-far={size * 4}
      />
    </>
  );
}
