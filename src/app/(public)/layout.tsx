import { Footer } from "@/components/layout/Footer";
import { GridLines } from "@/components/layout/GridLines";
import { Header } from "@/components/layout/Header";
import { SkipLink } from "@/components/layout/SkipLink";

export default function PublicLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="grain flex min-h-svh flex-col">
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
