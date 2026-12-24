import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxBytes = 5 * 1024 * 1024;

export async function savePhoto(file, directory) {
  if (!file || !allowedTypes.has(file.mimetype) || file.size > maxBytes) {
    throw new Error("Upload a JPG, PNG, or WebP photo no larger than 5 MB.");
  }
  try {
    const image = sharp(file.buffer, { failOn: "error", limitInputPixels: 40000000 });
    const metadata = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(metadata.format) || !metadata.width || !metadata.height) {
      throw new Error("The uploaded file is not a supported image.");
    }

    await mkdir(directory, { recursive: true });
    const filename = `${randomUUID()}.webp`;
    const destination = path.join(directory, filename);
    const data = await image.rotate().resize(2048, 2048, { fit: "inside", withoutEnlargement: true }).webp({ quality: 92 }).toBuffer();
    await writeFile(destination, data, { flag: "wx" });
    return filename;
  } catch (error) {
    if (error.message?.startsWith("The uploaded file")) throw error;
    throw new Error("The uploaded file is not a supported image.");
  }
}

export async function getCroppedPhotoDataUrl(filename, cropX, cropY, directory) {
  const source = path.join(directory, filename);
  const buffer = await readFile(source);
  const metadata = await sharp(buffer, { failOn: "error", limitInputPixels: 40000000 }).metadata();
  const side = Math.min(metadata.width, metadata.height);
  const left = Math.round((metadata.width - side) * (cropX / 100));
  const top = Math.round((metadata.height - side) * (cropY / 100));
  const image = await sharp(buffer)
    .extract({ left, top, width: side, height: side })
    .resize(296, 296, { fit: "fill" })
    .png()
    .toBuffer();
  return `data:image/png;base64,${image.toString("base64")}`;
}

export async function readPhoto(filename, directory) {
  return readFile(path.join(directory, filename));
}

export async function removePhoto(filename, directory) {
  if (!filename) return;
  await unlink(path.join(directory, filename)).catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
}

export function validCropPosition(value) {
  if (value === undefined || value === null || value === "") return 50;
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 && number <= 100 ? number : null;
}
