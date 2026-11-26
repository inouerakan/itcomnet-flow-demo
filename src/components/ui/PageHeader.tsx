/** Judul halaman + garis aksen 64×3px (DESIGN.md §5.2). */
export function PageHeader({
  title,
  label,
  children,
}: {
  title: string;
  label?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="site-container pt-16 pb-12 md:pt-24 md:pb-16">
      {label ? <p className="label-mono mb-6 text-charcoal">{label}</p> : null}
      <h1 className="max-w-[16ch] text-h1">{title}</h1>
      <span aria-hidden="true" className="accent-rule mt-6" data-reveal="draw" />
      {children ? <div className="mt-8 max-w-prose text-lead text-charcoal">{children}</div> : null}
    </header>
  );
}
