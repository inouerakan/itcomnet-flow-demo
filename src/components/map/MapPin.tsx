/** Pin peta: merah --pin berlingkar putih, ukuran tetap di layar (DESIGN.md §9). */
export function MapPin({ left, top }: { left: number; top: number }) {
  return (
    <span
      data-map-pin=""
      className="absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-pin"
      style={{ left: `${left}%`, top: `${top}%` }}
    />
  );
}
