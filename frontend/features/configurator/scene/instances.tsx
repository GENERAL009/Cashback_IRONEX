"use client";

import { type ReactNode, useLayoutEffect, useMemo, useRef } from "react";
import { type BufferGeometry, CylinderGeometry, type InstancedMesh, Matrix4, Vector3 } from "three";
import type { Vector } from "../calc/roof";

/** Bir xil shakldagi ko'p narsa bitta chaqiruvda chiziladi */
export function Instances({ matrices, children }: { matrices: Matrix4[]; children: ReactNode }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices]);

  if (matrices.length === 0) return null;
  return (
    <instancedMesh key={matrices.length} ref={ref} args={[undefined, undefined, matrices.length]} castShadow receiveShadow>
      {children}
    </instancedMesh>
  );
}

/** `up`: brusning qaysi tomoni tepaga qaragani */
export type Beam = { a: Vector; b: Vector; up?: Vector };

function beamMatrix({ a, b, up = [0, 1, 0] }: Beam, width: number, height: number) {
  const along = new Vector3(...b).sub(new Vector3(...a));
  const length = along.length();
  along.divideScalar(length);
  const side = along.clone().cross(new Vector3(...up));
  // Tik ustun: "tepa" uning o'zi bo'ylab ketadi, istalgan yon tomon olinadi
  if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
  side.normalize();
  return new Matrix4()
    .makeBasis(along, side.clone().cross(along), side)
    .scale(new Vector3(length, height, width))
    .setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

/** Yotiq silindr. Bir marta buriladi: JSX ichida burilsa, har qayta chizishda yana buriladi. */
const ROUND: BufferGeometry = new CylinderGeometry(0.5, 0.5, 1, 20).rotateZ(Math.PI / 2);

/** Bir xil kesimli brus yoki trubalar */
export function Beams({ beams, width, height = width, round, children }: {
  beams: Beam[]; width: number; height?: number; round?: boolean; children: ReactNode;
}) {
  const matrices = useMemo(() => beams.map((beam) => beamMatrix(beam, width, height)), [beams, width, height]);
  return (
    <Instances matrices={matrices}>
      {round ? <primitive object={ROUND} attach="geometry" /> : <boxGeometry />}
      {children}
    </Instances>
  );
}
