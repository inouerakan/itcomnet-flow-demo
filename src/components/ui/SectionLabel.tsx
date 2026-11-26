/** Label seksi bernomor: "01  ABOUT" (DESIGN.md §5.3). */
export function SectionLabel({
  number,
  children,
  as: Tag = "p",
  id,
  className = "",
}: {
  number?: string;
  children: React.ReactNode;
  as?: "p" | "h2" | "span";
  id?: string;
  className?: string;
}) {
  return (
    <Tag id={id} className={`label-mono flex gap-4 text-charcoal ${className}`}>
      {number ? <span className="text-orange-ink">{number}</span> : null}
      <span>{children}</span>
    </Tag>
  );
}
