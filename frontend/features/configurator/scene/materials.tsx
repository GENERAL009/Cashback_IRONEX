import { DoubleSide, FrontSide, type Side } from "three";

const METAL = { metalness: 0.42, roughness: 0.42 };
export const Metal = ({ color }: { color: string }) => <meshStandardMaterial color={color} {...METAL} side={DoubleSide} />;
/**
 * Profil listi. Orqasi faqat `isOpen` da chiziladi: aks holda pastdan ostidagi qoplama ko'rinadi.
 * Qirrasi bilan turgan to'lqinlar o'sha qoplama ustiga nuqta bo'lib chiqmasligi uchun chuqurligi sal orqaga suriladi.
 * Ochiq listda qoplama yo'q, surilsa tagidagi reyka ustiga chiqib qoladi.
 */
export const SheetMetal = ({ color, isOpen }: { color: string; isOpen: boolean }) =>
  <meshStandardMaterial color={color} {...METAL} side={isOpen ? DoubleSide : FrontSide} shadowSide={DoubleSide} polygonOffset={!isOpen} polygonOffsetFactor={1} polygonOffsetUnits={1} />;
export const Matte = ({ color, side = DoubleSide }: { color: string; side?: Side }) => <meshStandardMaterial color={color} roughness={0.9} side={side} />;

export const TRIM = "#1b1d21";
export const STONE = "#5b5853";
export const PLASTER = "#d3cab8";
export const WOOD = "#b98a50";
export const DOOR = "#38231a";
export const GOLD = "#d4af37";
