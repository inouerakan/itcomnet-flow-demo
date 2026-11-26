import { ui } from "@/content/navigation";

export function SkipLink() {
  return (
    <a
      href="#main"
      className="label-mono fixed top-2 left-2 z-[70] -translate-y-[200%] rounded-control bg-ink px-4 py-3 text-paper focus:translate-y-0"
      data-surface="dark"
    >
      {ui.skipToContent}
    </a>
  );
}
