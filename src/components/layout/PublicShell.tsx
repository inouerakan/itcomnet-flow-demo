import { MotionRoot } from "@/components/motion/MotionRoot";
import { Footer } from "./Footer";
import { GridLines } from "./GridLines";
import { Header } from "./Header";
import { SkipLink } from "./SkipLink";

/** Kerangka halaman publik: dipakai (public)/layout dan halaman 404. */
export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grain flex min-h-svh flex-col">
      <MotionRoot />
      <SkipLink />
      <GridLines />
      <Header />
      <main id="main" tabIndex={-1} className="relative z-[1] flex-1 focus:outline-none">
        {children}
      </main>
      <Footer />
    </div>
  );
}
