import "server-only";
import { sanityWriteClient } from "./writeClient";

// Sanity image asset ids look like image-<sha1>-<w>x<h>-<ext>.
const ASSET_ID = /^image-[a-f0-9]{40}-\d+x\d+-[a-z0-9]+$/;

const toImage = (assetId) => ({ _type: "image", asset: { _type: "reference", _ref: assetId } });

// Turns one form value into a Sanity image field, or null when nothing was
// chosen. Accepts the asset id the CRM forms send after uploading through
// /api/admin/uploads, and still accepts a raw File (small uploads, scripts).
export async function imageFromFormValue(value) {
  if (typeof value === "string") {
    const id = value.trim();
    if (!id) return null;
    if (!ASSET_ID.test(id)) {
      throw Object.assign(new Error("Imagen inválida."), { status: 400 });
    }
    return toImage(id);
  }
  if (value instanceof File && value.size > 0) {
    if (!value.type.startsWith("image/") || /hei[cf]/i.test(value.type) || /\.hei[cf]$/i.test(value.name)) {
      throw Object.assign(new Error(`"${value.name}" no es una imagen compatible (usa JPEG, PNG o WebP).`), {
        status: 400,
      });
    }
    const asset = await sanityWriteClient.assets.upload("image", value, { filename: value.name });
    return toImage(asset._id);
  }
  return null;
}

export async function imagesFromFormData(formData, name) {
  const images = [];
  for (const value of formData.getAll(name)) {
    const image = await imageFromFormValue(value);
    if (image) images.push(image);
  }
  return images;
}
