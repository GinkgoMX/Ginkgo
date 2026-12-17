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

// Returns the file unchanged when it's already small, or a downscaled WebP/JPEG
// copy otherwise. Formats the canvas can't faithfully re-encode (GIF, SVG) are
// left alone.
export async function compressImage(file) {
  if (!(file instanceof File) || !file.type.startsWith("image/")) return file;
  if (/image\/(gif|svg)/.test(file.type)) return file;

  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file; // e.g. HEIC on a browser that can't decode it — let the server decide
  }

  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= SKIP_BELOW_BYTES) {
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

  // WebP keeps PNG transparency; browsers that can't encode it hand back a PNG,
  // in which case fall back to JPEG on a white background.
  ctx.drawImage(bitmap, 0, 0, width, height);
  let blob = await encode("image/webp");
  let ext = "webp";
  if (!blob || blob.type !== "image/webp") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    blob = await encode("image/jpeg");
    ext = "jpg";
  }
  bitmap.close?.();

  if (!blob || blob.size >= file.size) return file;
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
