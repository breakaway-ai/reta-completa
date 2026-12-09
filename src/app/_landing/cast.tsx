/** Loop con transparencia. El PNG quieto queda para quien pide menos movimiento. */
export function CastLoop({
  webp,
  png,
  width,
  height,
  alt = "",
  className = "",
  priority = false,
  sharp = false,
}: {
  webp: string;
  png: string;
  width: number;
  height: number;
  alt?: string;
  className?: string;
  priority?: boolean;
  /** Muestra el PNG nítido (retina) en lugar del WebP chico. */
  sharp?: boolean;
}) {
  const loading = priority ? "eager" : "lazy";
  return (
    <div className={`cast-frame ${sharp ? "cast-sharp" : ""} ${className}`}>
      {/* El WebP animado con alfa no debe pasar por el optimizador: perdería el loop. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={webp}
        alt={alt}
        width={width}
        height={height}
        className="cast-loop"
        loading={loading}
        decoding="async"
        fetchPriority={priority ? "high" : "low"}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={png} alt="" width={width} height={height} className="cast-still" loading={loading} decoding="async" />
    </div>
  );
}