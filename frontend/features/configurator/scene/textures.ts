import { CanvasTexture, EquirectangularReflectionMapping, RepeatWrapping, SRGBColorSpace, type Texture } from "three";

/** Har safar bir xil "tasodifiy" sonlar: sahifa yangilansa, rasm o'zgarib qolmaydi */
export function randomFrom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function canvasOf(width: number, height = width) {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { width, height });
  return { canvas, context: canvas.getContext("2d")! };
}

/** `size`: rasm yuzada shuncha metr joyni egallaydi */
function tiled(canvas: HTMLCanvasElement, size: number, isColor = true): Texture {
  const texture = new CanvasTexture(canvas);
  if (isColor) texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(1 / size, 1 / size);
  texture.anisotropy = 8;
  return texture;
}

/** Mayda donadorlik: har nuqta yorqinligi ozgina o'zgaradi */
function addGrain(context: CanvasRenderingContext2D, amount: number, seed: number) {
  const { width, height } = context.canvas;
  const image = context.getImageData(0, 0, width, height);
  const random = randomFrom(seed);
  for (let index = 0; index < image.data.length; index += 4) {
    const change = (random() - 0.5) * amount;
    for (let channel = 0; channel < 3; channel++) image.data[index + channel] += change;
  }
  context.putImageData(image, 0, 0);
}

/** Chetlari bir-biriga ulanadigan yumshoq dog'lar */
function addSpots(context: CanvasRenderingContext2D, colors: string[], count: number, radius: [number, number], seed: number) {
  const { width, height } = context.canvas;
  const random = randomFrom(seed);
  for (let index = 0; index < count; index++) {
    const [x, y, r] = [random() * width, random() * height, radius[0] + random() * (radius[1] - radius[0])];
    context.fillStyle = colors[Math.floor(random() * colors.length)];
    for (const dx of [-width, 0, width]) {
      for (const dy of [-height, 0, height]) {
        if (x + dx < -r || x + dx > width + r || y + dy < -r || y + dy > height + r) continue;
        context.beginPath();
        context.arc(x + dx, y + dy, r, 0, 2 * Math.PI);
        context.fill();
      }
    }
  }
}

/** Suvoq g'adir-budurligi: rang emas, balandlik */
export function plasterBump() {
  const { canvas, context } = canvasOf(256);
  context.fillStyle = "#808080";
  context.fillRect(0, 0, 256, 256);
  addSpots(context, ["#8c8c8c30", "#70707030"], 900, [2, 7], 11);
  addGrain(context, 70, 12);
  return tiled(canvas, 0.9, false);
}

/** Sokolga terilgan tosh */
export function stoneWall() {
  const { canvas, context } = canvasOf(512);
  context.fillStyle = "#4c4a46";
  context.fillRect(0, 0, 512, 512);
  const random = randomFrom(21);
  const tones = ["#8b857b", "#7d7870", "#979086", "#857d70", "#726e68"];
  for (let row = 0; row < 8; row++) {
    const widths = Array.from({ length: 5 }, () => 0.6 + random());
    const scale = 512 / widths.reduce((sum, width) => sum + width, 0);
    let x = random() * 60;
    for (const width of widths) {
      const color = tones[Math.floor(random() * tones.length)];
      for (const shift of [0, -512]) {
        context.fillStyle = color;
        context.beginPath();
        context.roundRect(x + shift + 2, row * 64 + 2, width * scale - 4, 60, 5);
        context.fill();
      }
      x += width * scale;
    }
  }
  addGrain(context, 34, 22);
  return tiled(canvas, 1.2);
}

/** Hovliga yotqizilgan plitkalar */
export function paving() {
  const { canvas, context } = canvasOf(512);
  context.fillStyle = "#6f6b64";
  context.fillRect(0, 0, 512, 512);
  const random = randomFrom(31);
  const tones = ["#a39d93", "#989289", "#ada79c", "#8f8a82", "#a19a8d"];
  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 4; column++) {
      context.fillStyle = tones[Math.floor(random() * tones.length)];
      const x = column * 128 + (row % 2) * 64;
      for (const shift of [0, -512]) context.fillRect(x + shift + 2, row * 64 + 2, 124, 60);
    }
  }
  addGrain(context, 26, 32);
  return tiled(canvas, 1.6);
}

/** Karniz tagidagi va list ostidagi taxtalar */
export function planks() {
  const { canvas, context } = canvasOf(256);
  const random = randomFrom(71);
  for (let row = 0; row < 4; row++) {
    context.fillStyle = ["#b08a5c", "#a57f52", "#b99466", "#ab8558"][row];
    context.fillRect(0, row * 64, 256, 64);
    for (let line = 0; line < 14; line++) {
      context.fillStyle = `rgba(90, 58, 28, ${0.05 + random() * 0.12})`;
      context.fillRect(0, row * 64 + random() * 62, 256, 1 + random() * 2);
    }
    context.fillStyle = "#4a3420";
    context.fillRect(0, row * 64, 256, 3);
  }
  return tiled(canvas, 0.6);
}

export function grass() {
  const { canvas, context } = canvasOf(512);
  context.fillStyle = "#5c7040";
  context.fillRect(0, 0, 512, 512);
  addSpots(context, ["#6b804812", "#4b5f3412", "#77824c10"], 400, [10, 34], 41);
  const random = randomFrom(42);
  for (let index = 0; index < 9000; index++) {
    const [x, y] = [random() * 512, random() * 512];
    context.strokeStyle = ["#728a4a", "#4f6636", "#849650", "#5e7640"][index % 4];
    context.globalAlpha = 0.5;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + (random() - 0.5) * 5, y - 3 - random() * 5);
    context.stroke();
  }
  return tiled(canvas, 5);
}

/** Deraza ortidagi xona: parda va qorong'i ichkari */
export function windowView() {
  const { canvas, context } = canvasOf(128, 256);
  const room = context.createLinearGradient(0, 0, 0, 256);
  room.addColorStop(0, "#39434d");
  room.addColorStop(1, "#171b20");
  context.fillStyle = room;
  context.fillRect(0, 0, 128, 256);
  for (let x = 0; x < 128; x += 2) {
    const edge = Math.abs(x - 64) / 64;
    if (edge < 0.45) continue;
    const fold = 150 + 34 * Math.sin(x * 0.75);
    context.fillStyle = `rgba(${fold}, ${fold - 5}, ${fold - 16}, 0.8)`;
    context.fillRect(x, 0, 2, 256);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export const HORIZON = "#d3dee6";

/** Kunduzgi osmon. Metall va oynada ham shu osmon aks etadi. */
export function sky() {
  const { canvas, context } = canvasOf(2048, 1024);
  const gradient = context.createLinearGradient(0, 0, 0, 1024);
  gradient.addColorStop(0, "#4478b0");
  gradient.addColorStop(0.3, "#7fa9cf");
  gradient.addColorStop(0.47, HORIZON);
  gradient.addColorStop(0.505, HORIZON);
  gradient.addColorStop(0.54, "#8a917a");
  gradient.addColorStop(1, "#6d7360");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 2048, 1024);

  const random = randomFrom(51);
  for (let cloud = 0; cloud < 26; cloud++) {
    const [x, y] = [random() * 2048, 170 + random() * 260];
    const width = (60 + random() * 150) * (1.3 - y / 700);
    for (let puff = 0; puff < 70; puff++) {
      const [dx, dy] = [(random() + random() - 1) * width, (random() - 0.6) * width * 0.16];
      const radius = width * (0.05 + random() * 0.12) * (1 - Math.abs(dx) / width / 1.4);
      for (const shift of [-2048, 0, 2048]) {
        const [cx, cy] = [x + dx + shift, y + dy];
        const soft = context.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.5);
        soft.addColorStop(0, "rgba(255, 255, 255, 0.2)");
        soft.addColorStop(1, "rgba(255, 255, 255, 0)");
        context.fillStyle = soft;
        context.fillRect(cx - radius * 1.5, cy - radius * 1.5, radius * 3, radius * 3);
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.mapping = EquirectangularReflectionMapping;
  return texture;
}
