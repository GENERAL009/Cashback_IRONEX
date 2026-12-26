/** A4, 1/72 dyuymda */
const A4 = { width: 595, height: 842 };
const encoder = new TextEncoder();

const toJpeg = (canvas: HTMLCanvasElement) => new Promise<Blob>((resolve, reject) =>
  canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Sahifa rasmga aylanmadi"))), "image/jpeg", 0.92));

/**
 * Chizilgan sahifalardan A4 PDF yig'adi. Har sahifa bitta rasm: harflar hamma qurilmada bir xil chiqadi,
 * PDF kutubxonasi va shrift fayli kerak bo'lmaydi.
 */
export async function pdfFromPages(pages: HTMLCanvasElement[]) {
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  const offsets: number[] = [];
  let size = 0;
  const write = (data: string | Uint8Array<ArrayBuffer>) => {
    const bytes = typeof data === "string" ? encoder.encode(data) : data;
    chunks.push(bytes);
    size += bytes.length;
  };
  /** Obyektlar ketma-ket raqamlanadi: 1 katalog, 2 sahifalar ro'yxati, keyin har sahifaga uchtadan */
  const object = (dictionary: string, stream?: Uint8Array<ArrayBuffer>) => {
    offsets.push(size);
    write(`${offsets.length} 0 obj\n<<${dictionary}${stream ? `/Length ${stream.length}` : ""}>>`);
    if (stream) {
      write("\nstream\n");
      write(stream);
      write("\nendstream");
    }
    write("\nendobj\n");
  };

  write("%PDF-1.4\n");
  object("/Type/Catalog/Pages 2 0 R");
  object(`/Type/Pages/Count ${pages.length}/Kids[${pages.map((_, index) => `${3 + index * 3} 0 R`).join(" ")}]`);
  for (const page of pages) {
    const own = offsets.length + 1;
    const image = new Uint8Array(await (await toJpeg(page)).arrayBuffer());
    object(`/Type/Page/Parent 2 0 R/MediaBox[0 0 ${A4.width} ${A4.height}]/Resources<</XObject<</Page ${own + 2} 0 R>>>>/Contents ${own + 1} 0 R`);
    object("", encoder.encode(`${A4.width} 0 0 ${A4.height} 0 0 cm /Page Do`));
    object(`/Type/XObject/Subtype/Image/Width ${page.width}/Height ${page.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode`, image);
  }

  const table = size;
  write(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`);
  for (const offset of offsets) write(`${String(offset).padStart(10, "0")} 00000 n \n`);
  write(`trailer\n<</Size ${offsets.length + 1}/Root 1 0 R>>\nstartxref\n${table}\n%%EOF`);
  return new Blob(chunks, { type: "application/pdf" });
}

export function download(file: Blob, name: string) {
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  link.click();
  // Brauzer faylni o'qib ulgursin
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
