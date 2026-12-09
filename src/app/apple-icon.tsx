import { ImageResponse } from "next/og";
import { tokens } from "@/design/tokens";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: tokens.cancha,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: 96,
            height: 96,
            borderRadius: 96,
            background: tokens.papel,
            border: `14px solid ${tokens.papel}`,
            display: "flex",
          }}
        />
      </div>
    ),
    { ...size },
  );
}
