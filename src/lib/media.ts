"use client";
import { createClient } from "@/lib/supabase/client";

/** Reduz a imagem no navegador antes de enviar (máx. `max` px, JPEG). GIF vai como está. */
export async function compressImage(file: File, max = 1600, quality = 0.85): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Escolha uma imagem.");
  if (file.type === "image/gif") {
    if (file.size > 4e6) throw new Error("GIF muito grande (máx. 4 MB).");
    return file;
  }
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Falha ao processar a imagem."))), "image/jpeg", quality));
}

/** Envia para media/<userId>/<kind>-<timestamp>.<ext> e devolve a URL pública. */
export async function uploadMedia(userId: string, kind: string, blob: Blob): Promise<string> {
  const ext = blob.type === "image/gif" ? "gif" : blob.type.startsWith("audio/") ? (blob.type.split("/")[1] === "mpeg" ? "mp3" : blob.type.split("/")[1]) : "jpg";
  const path = `${userId}/${kind}-${Date.now()}.${ext}`;
  const supabase = createClient();
  const { error } = await supabase.storage.from("media").upload(path, blob, { contentType: blob.type, upsert: false, cacheControl: "31536000" });
  if (error) throw new Error(error.message.includes("exceeded") ? "Arquivo grande demais (máx. 8 MB)." : "Não foi possível enviar o arquivo.");
  return supabase.storage.from("media").getPublicUrl(path).data.publicUrl;
}
