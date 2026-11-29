import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { uploadWhatsAppImage } from "@/services/meta";

const maxImageBytes = 4 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const session = await createClient();
  const { data: { user }, error } = await session.auth.getUser();
  if (error || !user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  if (Number(req.headers.get("content-length")) > maxImageBytes + 8192) {
    return NextResponse.json({ error: "Choose an image under 4 MB." }, { status: 413 });
  }

  let file: FormDataEntryValue | null;
  try { file = (await req.formData()).get("file"); }
  catch { return NextResponse.json({ error: "Choose a PNG or JPEG file." }, { status: 400 }); }

  if (!(file instanceof File) || !file.size || file.size > maxImageBytes) {
    return NextResponse.json({ error: "Choose a PNG or JPEG file under 4 MB." }, { status: 400 });
  }
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const png = file.type === "image/png" && [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte);
  const jpeg = file.type === "image/jpeg" && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (!png && !jpeg) return NextResponse.json({ error: "Choose a valid PNG or JPEG file." }, { status: 400 });

  try {
    return NextResponse.json({ id: await uploadWhatsAppImage(file) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "WhatsApp could not upload the image. Try another PNG or JPEG, or use an HTTPS image URL." }, { status: 502 });
  }
}
