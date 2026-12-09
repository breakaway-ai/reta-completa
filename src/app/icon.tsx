import { ImageResponse } from "next/og";
import { tokens } from "@/design/tokens";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(<Mark />, { ...size });
}

function Mark() {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: tokens.cancha,
        borderRadius: 8,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          width: 16,
          height: 16,
          borderRadius: 16,
          background: tokens.papel,
          border: `3px solid ${tokens.papel}`,
          display: "flex",
        }}
      />
    </div>
  );
}
