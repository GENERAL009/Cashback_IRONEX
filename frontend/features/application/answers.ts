import type { components } from "@/lib/api/schema";
import { isPhone, PHONE_ERROR } from "@/lib/use-form";

export const OTHER_ROOF = "Boshqa";
export const ROOF_TYPES = ["Profnastil", "Metallocherepitsa", "Shifer", OTHER_ROOF];

export const EMPTY = {
  firstName: "", lastName: "", age: null as number | null, phone: "",
  experience: "", region: "", roofs: [] as string[], otherRoof: "", files: [] as File[],
  teamSize: null as number | null, monthlyObjects: null as number | null, workAreas: "",
  price: null as number | null, warranty: "", reference1: "", reference2: "",
  consent: false, website: "",
};
export type Answers = typeof EMPTY;

const isBetween = (value: number | null, min: number, max: number) => value !== null && value >= min && value <= max;

export function validate(values: Answers) {
  const errors: Partial<Record<keyof Answers, string>> = {};
  if (values.firstName.trim().length < 2) errors.firstName = "Ismingizni kiriting";
  if (values.lastName.trim().length < 2) errors.lastName = "Familiyangizni kiriting";
  if (!isBetween(values.age, 16, 80)) errors.age = "Yoshingizni kiriting, 16 dan 80 gacha";
  if (!isPhone(values.phone)) errors.phone = PHONE_ERROR;
  if (values.experience === "" || Number(values.experience) > 60) errors.experience = "Tajribani yilda kiriting, 0 dan 60 gacha";
  if (!values.region) errors.region = "Viloyatni tanlang";
  if (values.roofs.length === 0) errors.roofs = "Kamida bittasini tanlang";
  if (values.roofs.includes(OTHER_ROOF) && !values.otherRoof.trim()) errors.otherRoof = "Tom turini yozing";
  if (!isBetween(values.teamSize, 1, 500)) errors.teamSize = "Odamlar sonini kiriting, o'zingiz bilan birga";
  if (!isBetween(values.monthlyObjects, 1, 100)) errors.monthlyObjects = "Obyektlar sonini kiriting, 1 dan 100 gacha";
  if (!values.workAreas.trim()) errors.workAreas = "Tuman yoki viloyatlarni yozing";
  if (!isBetween(values.price, 1, 100_000_000)) errors.price = "Narxni so'mda kiriting";
  if (!values.warranty.trim()) errors.warranty = "Kafolat muddatini yoki \"yo'q\" deb yozing";
  if (values.reference1 && !isPhone(values.reference1)) errors.reference1 = PHONE_ERROR;
  if (values.reference2 && !isPhone(values.reference2)) errors.reference2 = PHONE_ERROR;
  if (!values.consent) errors.consent = "Davom etish uchun rozilik kerak";
  return errors;
}

export const toBody = (values: Answers): components["schemas"]["ApplicationIn"] => ({
  first_name: values.firstName.trim(),
  last_name: values.lastName.trim(),
  age: values.age,
  phone: values.phone,
  experience_years: Number(values.experience),
  region: values.region,
  specialties: values.roofs.map((roof) => (roof === OTHER_ROOF ? values.otherRoof.trim() : roof)),
  team_size: values.teamSize,
  monthly_objects: values.monthlyObjects,
  work_areas: values.workAreas.trim(),
  price_per_m2: values.price,
  warranty: values.warranty.trim(),
  reference_phones: [values.reference1, values.reference2].filter(Boolean),
  consent: values.consent,
  website: values.website,
});
