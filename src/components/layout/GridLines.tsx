const COLUMNS = 12;

/**
 * Garis kolom dekoratif (DESIGN.md §4): 4 kolom < 768, 8 kolom 768–1023, 12 kolom ≥ 1024.
 * Tiap garis adalah elemen sendiri agar Grid intro (Fase 2) bisa menganimasikan scaleY.
 */
export function GridLines() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
      <div className="site-container grid h-full grid-cols-4 md:grid-cols-8 lg:grid-cols-12">
        {Array.from({ length: COLUMNS }, (_, index) => (
          <span
            key={index}
            data-grid-line=""
            className={[
              "h-full origin-top border-l border-line",
              index === 3 ? "max-md:border-r" : "",
              index === 7 ? "md:max-lg:border-r" : "",
              index === COLUMNS - 1 ? "border-r" : "",
              index >= 4 ? "max-md:hidden" : "",
              index >= 8 ? "max-lg:hidden" : "",
            ].join(" ")}
          />
        ))}
      </div>
    </div>
  );
}
