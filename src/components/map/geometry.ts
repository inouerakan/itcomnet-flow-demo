/**
 * Geometri peta dari assets/map/offices.json (Mercator, fitExtent([[40,40],[1960,760]])).
 * x/y kantor ada di company.json.
 */
export const MAP_SIZE = { width: 2000, height: 800 } as const;

/** SVG daratan hasil scripts/simplify-map.mjs (path ber-id "land"). */
export const MAP_SRC = "/map/indonesia.svg";

/** Kamera level Jawa: pusat kluster tiga kantor (dinaikkan sedikit agar popup Cirebon lega di atas). */
export const JAVA_CLUSTER = { cx: 622.81, cy: 582, width: 220 } as const;

/** Rasio tampilan statis level Jawa (16:9) agar pin HTML bisa diposisikan dengan persen. */
export const JAVA_ASPECT = 16 / 9;

export type ViewBox = { x: number; y: number; width: number; height: number };

export function javaViewBox(aspect = JAVA_ASPECT): ViewBox {
  const height = JAVA_CLUSTER.width / aspect;
  return {
    x: JAVA_CLUSTER.cx - JAVA_CLUSTER.width / 2,
    y: JAVA_CLUSTER.cy - height / 2,
    width: JAVA_CLUSTER.width,
    height,
  };
}

export const fullViewBox: ViewBox = { x: 0, y: 0, ...MAP_SIZE };

/** Posisi titik peta dalam persen terhadap viewBox. */
export function toPercent(point: { x: number; y: number }, box: ViewBox) {
  return {
    left: ((point.x - box.x) / box.width) * 100,
    top: ((point.y - box.y) / box.height) * 100,
  };
}

export const viewBoxAttr = (box: ViewBox) =>
  `${box.x.toFixed(2)} ${box.y.toFixed(2)} ${box.width.toFixed(2)} ${box.height.toFixed(2)}`;
