import { ImageResponse } from "next/og";

// The picture on the card that other apps show for a link to Hatag. Item pages
// use the Item's photo instead.

export const alt = "Hatag: share and receive freely in your community";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "0 110px",
        background: "#faf6f0",
        color: "#2b211c",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            background: "#b5472f",
          }}
        />
        <div style={{ fontSize: 150, letterSpacing: -4 }}>Hatag</div>
      </div>
      <div style={{ fontSize: 46, marginTop: 24, color: "#6f6058" }}>
        Share and receive freely in your community.
      </div>
    </div>,
    size,
  );
}
