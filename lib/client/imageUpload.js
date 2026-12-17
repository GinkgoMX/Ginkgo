"use client";

// Browser-side image handling for every CRM form that takes photos.
//
// Why this exists: the site is hosted on Vercel, where a request body larger
// than 4.5 MB never reaches the route handler (and Next 16's proxy cuts bodies
// at 10 MB even in local dev). The forms used to post every photo in one
// multipart request, so a couple of phone photos (3–6 MB each) were enough to
// make the save fail. Now each photo is downscaled in the browser and sent on
// its own to /api/admin/uploads; the form itself only carries the resulting
// Sanity asset ids.

const MAX_EDGE = 2560; // px — plenty for full-bleed heroes on retina screens
const QUALITY = 0.85;
const SKIP_BELOW_BYTES = 1.5 * 1024 * 1024;
const UPLOAD_LIMIT_BYTES = 4 * 1024 * 1024; // keep in step with app/api/admin/uploads

// What the CRM's file pickers accept. ".heic,.heif" is spelled out because
// Windows often has no MIME type for them, so "image/*" alone hides iPhone
// photos in the file dialog.
export const IMAGE_ACCEPT = "image/*,.heic,.heif";

// iPhone photos (HEIC/HEIF). Checked by extension too: on Windows the browser
// usually reports an empty type for them.
export function isHeicFile(file) {
  return /image\/hei[cf](-sequence)?/i.test(file?.type || "") || /\.hei[cf]$/i.test(file?.name || "");
}

// Decodes a HEIC photo. Safari can do it natively; everywhere else the
// converter (libheif compiled to WebAssembly, ~3 MB) is downloaded the first
// time someone picks a HEIC file, never for the rest of the CRM.
async function decodeHeic(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    // not natively supported — use the converter
  }
  try {
    const { heicTo } = await import("heic-to");
    return await heicTo({ blob: file, type: "bitmap" });
  } catch (error) {
    console.error("HEIC conversion failed:", error);
    throw new Error(
      `No se pudo convertir "${file.name}" (HEIC). Expórtala como JPEG desde el teléfono o la computadora e inténtalo de nuevo.`
    );
  }
}

// Returns a file that's ready to upload:
// - HEIC/HEIF photos are always converted to JPEG (most browsers can't show
//   HEIC, so it must never be what the site stores);
// - large photos are downscaled to WebP (or JPEG where WebP can't be encoded);
// - small JPEG/PNG/WebP files, GIFs and SVGs are left untouched.
export async function compressImage(file) {
  if (!(file instanceof File)) return file;
  const heic = isHeicFile(file);
  if (!heic && !file.type.startsWith("image/")) return file;
  if (/image\/(gif|svg)/.test(file.type)) return file;

  let bitmap;
  if (heic) {
    bitmap = await decodeHeic(file);
  } else {
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      return file; // a format this browser can't read — the server decides
    }
  }

  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  if (!heic && scale === 1 && file.size <= SKIP_BELOW_BYTES) {
    bitmap.close?.();
    return file;
  }

  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  const encode = (type) => new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
  const encodeJpeg = () => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    return encode("image/jpeg");
  };

  let blob;
  let ext;
  if (heic) {
    blob = await encodeJpeg();
    ext = "jpg";
  } else {
    // WebP keeps PNG transparency; browsers that can't encode it hand back a
    // PNG, in which case fall back to JPEG on a white background.
    ctx.drawImage(bitmap, 0, 0, width, height);
    blob = await encode("image/webp");
    ext = "webp";
    if (!blob || blob.type !== "image/webp") {
      blob = await encodeJpeg();
      ext = "jpg";
    }
  }
  bitmap.close?.();

  if (!blob) {
    if (heic) throw new Error(`No se pudo convertir "${file.name}" (HEIC) a JPEG.`);
    return file;
  }
  if (!heic && blob.size >= file.size) return file;
  const base = file.name.replace(/\.[^.]+$/, "") || "imagen";
  return new File([blob], `${base}.${ext}`, { type: blob.type, lastModified: Date.now() });
}

// Reads a JSON reply without choking on the plain-text/HTML pages a platform
// limit or crash returns instead (the old forms showed "Unexpected token…").
export async function readJsonResponse(res, fallbackMessage) {
  let data = null;
  try {
    data = await res.json();
  } catch {
    // not JSON
  }
  if (res.status === 413) {
    throw new Error("El archivo es demasiado pesado para subirlo. Usa una imagen de menos de 4 MB.");
  }
  if (!res.ok) throw new Error(data?.error || fallbackMessage);
  if (!data) throw new Error(fallbackMessage);
  return data;
}

// Compresses and uploads one image; resolves to its Sanity asset id.
export async function uploadImage(file) {
  const ready = await compressImage(file);
  if (ready.size > UPLOAD_LIMIT_BYTES) {
    throw new Error(`"${file.name}" pesa demasiado incluso comprimida (máximo 4 MB).`);
  }
  const body = new FormData();
  body.set("file", ready);
  const res = await fetch("/api/admin/uploads", { method: "POST", body });
  const data = await readJsonResponse(res, `No se pudo subir "${file.name}".`);
  return data.assetId;
}

// For each named file input in `formData`: uploads the chosen images one by one
// and swaps the files for their asset ids (same field name), so the form's
// own request stays small. Untouched inputs (no file chosen) are dropped,
// which the server already reads as "keep the current image".
export async function uploadFormImages(formData, names) {
  for (const name of names) {
    const files = formData.getAll(name).filter((f) => f instanceof File && f.size > 0);
    formData.delete(name);
    for (const file of files) {
      formData.append(name, await uploadImage(file));
    }
  }
  return formData;
}
