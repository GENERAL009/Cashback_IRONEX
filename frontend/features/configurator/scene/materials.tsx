import { DoubleSide, FrontSide, type Side } from "three";

/** Polimer bo'yoqli tunuka: yaltirashi yumshoq */
const METAL = { metalness: 0.3, roughness: 0.4 };
export const Metal = ({ color, side = DoubleSide }: { color: string; side?: Side }) => <meshStandardMaterial color={color} {...METAL} side={side} />;
/**
 * Profil listi. Orqasi faqat `isOpen` da chiziladi: aks holda pastdan ostidagi qoplama ko'rinadi.
 * Qirrasi bilan turgan to'lqinlar o'sha qoplama ustiga nuqta bo'lib chiqmasligi uchun chuqurligi sal orqaga suriladi.
 * Ochiq listda qoplama yo'q, surilsa tagidagi reyka ustiga chiqib qoladi.
 */
export const SheetMetal = ({ color, isOpen }: { color: string; isOpen: boolean }) =>
  <meshStandardMaterial color={color} {...METAL} side={isOpen ? DoubleSide : FrontSide} shadowSide={DoubleSide} vertexColors envMapIntensity={1.3} polygonOffset={!isOpen} polygonOffsetFactor={1} polygonOffsetUnits={1} />;
export const Matte = ({ color, side = DoubleSide }: { color: string; side?: Side }) => <meshStandardMaterial color={color} roughness={0.9} side={side} />;

export const TRIM = "#1b1d21";
export const STONE = "#918b81";
export const PLASTER = "#e6dcc8";
/** Deraza va eshik atrofidagi nalichnik */
export const CASING = "#f3eee4";
export const FRAME = "#f4f4f2";
export const STEEL = "#b9bcc0";
/** Tunukaning bo'yalmagan ichki tomoni */
export const PRIMER = "#a3a8a6";
export const WOOD = "#b98a50";
export const DOOR = "#4d2f20";
