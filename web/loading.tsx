import { useState, type CSSProperties } from "react";
import { ImageOff } from "lucide-react";
export function Scan({
  src,
  alt = "",
  style,
  full = false,
}: {
  src: string;
  alt?: string;
  style?: CSSProperties;
  full?: boolean;
}) {
  const [loaded, show] = useState(""),
    [failed, fail] = useState("");
  if (failed === src)
    return (
      <span className="failedScan">
        <ImageOff /> Preview unavailable
      </span>
    );
  return (
    <img
      className={loaded === src ? "loadedScan" : "loadingScan pulse"}
      style={style}
      loading={full ? "eager" : "lazy"}
      decoding="async"
      alt={alt}
      src={src}
      onLoad={() => show(src)}
      onError={() => fail(src)}
    />
  );
}
export function Loading({
  view,
  header = false,
}: {
  view: string;
  header?: boolean;
}) {
  return (
    <div
      className="loadingPage"
      role="status"
      aria-label="Loading archive"
      aria-busy="true"
    >
      {header && (
        <div className="loadHead">
          <i className="pulse" />
          <i className="pulse" />
          <i className="pulse" />
        </div>
      )}
      <div className={"skeleton skeleton" + view} aria-hidden="true">
        {view === "Globe" ? (
          <i className="pulse" />
        ) : view === "Tree" ? (
          [4, 2, 1].map((n) => (
            <div key={n}>
              {Array.from({ length: n }, (_, i) => (
                <i key={i} className="pulse" />
              ))}
            </div>
          ))
        ) : (
          <>
            <i className="pulse" />
            <div>
              {Array.from({ length: 8 }, (_, i) => (
                <i key={i} className="pulse" />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
