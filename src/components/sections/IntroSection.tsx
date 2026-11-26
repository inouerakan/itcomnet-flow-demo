import Image from "next/image";
import { BRAND_LOGO } from "@/components/layout/BrandLogo";
import { company } from "@/lib/content";
import { splitLegalName } from "@/lib/content/text";

/**
 * Layar pembuka: latar hitam, logo di tengah, nama resmi perusahaan rata tengah.
 * Saat digulir, layar ini bergeser keluar ke kiri, hero masuk dari kanan, dan logo maju ke kanan
 * menuju slot logo di hero (LogoTravel). Tanpa JS / reduced
 * motion: logo tetap di sini dan hero menampilkan logonya sendiri.
 * Bagian atas berada di bawah header (header transparan, teks terang saat di atas layar ini).
 */
export function IntroSection() {
  const [first, last] = splitLegalName(company.legalName);
  return (
    <section
      data-intro=""
      data-surface="dark"
      aria-labelledby="intro-title"
      className="relative z-10 flex min-h-svh w-full flex-col items-center justify-center bg-ink px-gutter pt-header pb-16 text-center text-paper group-data-[slide=on]/slide:w-1/2 group-data-[slide=on]/slide:shrink-0"
    >
      <div data-logo-start="" className="w-[clamp(7rem,16vw,13rem)]">
        <Image
          data-logo-travel=""
          src={BRAND_LOGO.src}
          width={BRAND_LOGO.width}
          height={BRAND_LOGO.height}
          alt=""
          sizes="(min-width: 1024px) 20rem, 13rem"
          loading="eager"
          className="block h-auto w-full will-change-transform"
        />
      </div>
      <h1 id="intro-title" className="mt-10 text-h1" data-intro-name="">
        <span className="block text-orange">{first}</span>
        <span className="block text-h3">{last}</span>
      </h1>
    </section>
  );
}
