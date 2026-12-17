import "server-only";
import { imageFromFormValue, imagesFromFormData } from "./imageFields";

const ACCENTS = { á: "a", é: "e", í: "i", ó: "o", ú: "u", ü: "u", ñ: "n" };

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[áéíóúüñ]/g, (c) => ACCENTS[c])
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

const str = (formData, key) => formData.get(key)?.toString().trim() || "";

// Builds a Sanity `opportunity` field set from the admin property form's
// FormData. Image/gallery fields are only included when a new file was
// actually chosen — file inputs can't be pre-filled with the current asset,
// so omitting the key on an update leaves the existing asset untouched.
export async function buildOpportunityFieldsFromFormData(formData) {
  const nameEs = str(formData, "name_es");
  const nameEn = str(formData, "name_en");
  const slugInput = str(formData, "slug");

  if (!nameEs || !nameEn) {
    throw Object.assign(new Error("El nombre (ES y EN) es obligatorio."), { status: 400 });
  }

  const fields = {
    name: { es: nameEs, en: nameEn },
    slug: { _type: "slug", current: slugify(slugInput || nameEs) },
    status: str(formData, "status") || "disponible",
    featured: formData.get("featured") === "on",
    order: Number(formData.get("order")) || 0,
    surface: str(formData, "surface"),
    city: { es: str(formData, "city_es"), en: str(formData, "city_en") },
    vocation: { es: str(formData, "vocation_es"), en: str(formData, "vocation_en") },
    availability: { es: str(formData, "availability_es"), en: str(formData, "availability_en") },
    briefDescription: { es: str(formData, "briefDescription_es"), en: str(formData, "briefDescription_en") },
    developmentPotential: {
      es: str(formData, "developmentPotential_es"),
      en: str(formData, "developmentPotential_en"),
    },
  };

  const regionId = str(formData, "region");
  fields.region = regionId ? { _type: "reference", _ref: regionId } : null;

  const lat = formData.get("lat");
  const lng = formData.get("lng");
  if (lat && lng && (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng)) || Math.abs(Number(lat)) > 90 || Math.abs(Number(lng)) > 180)) {
    throw Object.assign(new Error("Coordenadas inválidas: la latitud debe estar entre -90 y 90 y la longitud entre -180 y 180."), { status: 400 });
  }
  fields.coordinates = lat && lng ? { _type: "geopoint", lat: Number(lat), lng: Number(lng) } : null;
  fields.locationPrecision = str(formData, "locationPrecision") === "exact" ? "exact" : "approximate";

  const customFieldsRaw = formData.get("customFields")?.toString();
  if (customFieldsRaw) {
    try {
      const parsed = JSON.parse(customFieldsRaw);
      if (Array.isArray(parsed)) {
        fields.customFields = parsed.filter((f) => f?.label && f?.value);
      }
    } catch {
      // Ignore malformed JSON from the client rather than fail the whole save.
    }
  }

  // The form uploads photos first (lib/client/imageUpload.js) and sends their
  // asset ids here; a raw File is still accepted.
  const image = await imageFromFormValue(formData.get("image"));
  if (image) fields.image = image;

  const gallery = await imagesFromFormData(formData, "gallery");
  if (gallery.length > 0) {
    fields.gallery = gallery.map((img, i) => ({ _key: `${Date.now().toString(36)}${i}`, ...img }));
  }

  return fields;
}
