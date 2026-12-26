import { ApiError, api, unwrap } from "./client";

const MAX_SIDE = 1280;

/** Telefon rasmi 10 MB gacha bo'ladi, server 5 MB qabul qiladi: brauzerning o'zi kichraytiradi */
async function shrink(file: File) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new ApiError(0, "invalid_image", "Rasm ochilmadi. JPG, PNG yoki WebP tanlang");
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  // Shaffof joylar JPEG da qora bo'lib qolmasin
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise<Blob>((resolve) => canvas.toBlob((blob) => resolve(blob!), "image/jpeg", 0.88));
}

export async function uploadImage(file: File) {
  const form = new FormData();
  form.append("file", await shrink(file), "image.jpg");
  return unwrap(api.POST("/api/v1/staff/media", {
    // Sxemada fayl satr deb yozilgan, serverga esa multipart forma boradi
    body: form as unknown as { file: string },
    bodySerializer: (body) => body as unknown as FormData,
  }));
}
