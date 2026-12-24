const MAX_SIDE = 960;
const MAX_BYTES = 10 * 1024 * 1024;

/** Tanlangan rasmni kichraytirib, WebP data manziliga aylantiradi. Xatoda foydalanuvchiga tushunarli matn tashlaydi. */
export async function readImage(file: File) {
  if (file.size > MAX_BYTES) throw new Error("Rasm 10 MB dan kichik bo'lsin");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Rasm ochilmadi. JPG, PNG yoki WebP tanlang");
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/webp", 0.82);
}
