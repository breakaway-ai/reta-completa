import QRCode from "qrcode";

/** Draws the payload ourselves when the provider PNG is missing. */
export async function renderQr(payload: string): Promise<Buffer | null> {
  const text = payload.trim();
  if (text.length < 20) return null;
  try {
    return await QRCode.toBuffer(text, {
      type: "png",
      errorCorrectionLevel: "L",
      margin: 2,
      width: 640,
    });
  } catch (error) {
    console.error("[pey] no se pudo dibujar el QR", error);
    return null;
  }
}

export function decodeQrPng(base64: string | null): Buffer | null {
  if (!base64) return null;
  try {
    return Buffer.from(base64, "base64");
  } catch {
    return null;
  }
}
