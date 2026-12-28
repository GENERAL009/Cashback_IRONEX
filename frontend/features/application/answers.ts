import type { components } from "@/lib/api/schema";
import { isPhone, PHONE_ERROR } from "@/lib/use-form";

export const OTHER_ROOF = "Boshqa";
export const ROOF_TYPES = ["Profnastil", "Metallocherepitsa", "Shifer", OTHER_ROOF];

export const WARRANTY = [{ value: "Ha", label: "Ha" }, { value: "Yo'q", label: "Yo'q" }] as const;
type Warranty = (typeof WARRANTY)[number]["value"];

export const EMPTY = {
  firstName: "", lastName: "", age: null as number | null, phone: "",
  experience: "", roofs: [] as string[], otherRoof: "", files: [] as File[],
  teamSize: null as number | null, monthlyObjects: null as number | null,
  warranty: null as Warranty | null, reference1: "", reference2: "",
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
  if (values.roofs.length === 0) errors.roofs = "Kamida bittasini tanlang";
  if (values.roofs.includes(OTHER_ROOF) && !values.otherRoof.trim()) errors.otherRoof = "Tom turini yozing";
  if (!isBetween(values.teamSize, 1, 500)) errors.teamSize = "Odamlar sonini kiriting, o'zingiz bilan birga";
  if (!isBetween(values.monthlyObjects, 1, 100)) errors.monthlyObjects = "Obyektlar sonini kiriting, 1 dan 100 gacha";
  if (!values.warranty) errors.warranty = "Ha yoki yo'q ni tanlang";
  if (values.warranty === "Ha") {
    if (!isPhone(values.reference1)) errors.reference1 = PHONE_ERROR;
    if (!isPhone(values.reference2)) errors.reference2 = PHONE_ERROR;
    else if (values.reference2 === values.reference1) errors.reference2 = "Boshqa buyurtmachining raqamini kiriting";
  }
  if (!values.consent) errors.consent = "Davom etish uchun rozilik kerak";
  return errors;
}

export const toBody = (values: Answers): components["schemas"]["ApplicationIn"] => ({
  first_name: values.firstName.trim(),
  last_name: values.lastName.trim(),
  age: values.age,
  phone: values.phone,
  experience_years: Number(values.experience),
  specialties: values.roofs.map((roof) => (roof === OTHER_ROOF ? values.otherRoof.trim() : roof)),
  team_size: values.teamSize,
  monthly_objects: values.monthlyObjects,
  warranty: values.warranty ?? "",
  reference_phones: values.warranty === "Ha" ? [values.reference1, values.reference2] : [],
  consent: values.consent,
  website: values.website,
});
