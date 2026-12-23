/** Hatag's icon, for next/og: a white H on the brand colour, sized to fill. */
export function AppIcon({ size, rounded }: { size: number; rounded: boolean }) {
  const bar = {
    position: "absolute",
    background: "#fffaf5",
    borderRadius: size * 0.03,
  } as const;
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        position: "relative",
        background: "#b5472f",
        borderRadius: rounded ? size * 0.22 : 0,
      }}
    >
      <div style={{ ...bar, left: size * 0.25, top: size * 0.22, width: size * 0.14, height: size * 0.56 }} />
      <div style={{ ...bar, left: size * 0.61, top: size * 0.22, width: size * 0.14, height: size * 0.56 }} />
      <div style={{ ...bar, left: size * 0.3, top: size * 0.43, width: size * 0.4, height: size * 0.14 }} />
    </div>
  );
}
