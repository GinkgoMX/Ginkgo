import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/requireApiRole";
import { ROLES } from "@/lib/auth/roles";
import { sanityWriteClient } from "@/lib/sanity/writeClient";

// One image per request, so every request stays under Vercel's 4.5 MB body
// limit. The CRM forms (lib/client/imageUpload.js) compress each photo in the
// browser, upload it here, then save the form with the returned asset id.
const MAX_FILE_BYTES = 4 * 1024 * 1024;

export async function POST(request) {
  const auth = await requireApiRole([ROLES.ADMIN, ROLES.ASSISTANT]);
  if (auth.error) return auth.error;

  let file;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return NextResponse.json({ error: "No se recibió la imagen completa." }, { status: 400 });
  }
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "Falta el archivo." }, { status: 400 });
  }
  // The CRM converts iPhone photos to JPEG before uploading; a raw HEIC that
  // slips through would be unviewable in most browsers, so refuse it.
  if (/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name)) {
    return NextResponse.json(
      { error: `"${file.name}" está en formato HEIC. Conviértela a JPEG antes de subirla.` },
      { status: 400 }
    );
  }
  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: `"${file.name}" no es una imagen.` }, { status: 400 });
  }
  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: `"${file.name}" pesa más de 4 MB.` }, { status: 413 });
  }

  try {
    const asset = await sanityWriteClient.assets.upload("image", file, { filename: file.name });
    return NextResponse.json({ assetId: asset._id });
  } catch (error) {
    console.error("Image upload to Sanity failed:", error);
    return NextResponse.json({ error: `No se pudo subir "${file.name}".` }, { status: 502 });
  }
}
