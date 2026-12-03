import Image from "next/image";
import { getProportionalLogoStyle, PROPORTIONAL_LOGO_BOX_CLASS } from "./logo-sizing";

/**
 * Petak logo: latar transparan tanpa border di atas permukaan utama, rasio 3:2, object-contain,
 * warna asli. Logo tidak diwarnai ulang, didistorsi, atau dipotong.
 */
export function LogoTile({
  name,
  logo,
  sizes,
  width,
  height,
  className = "",
}: {
  name: string;
  logo: string;
  sizes: string;
  width?: number;
  height?: number;
  className?: string;
}) {
  const proportionalStyle = getProportionalLogoStyle(width, height);
  return (
    <div
      className={`aspect-[3/2] flex items-center justify-center bg-transparent ${
        proportionalStyle ? "p-2 md:p-3" : "p-[16%]"
      } ${className}`}
    >
      <div
        className={proportionalStyle ? PROPORTIONAL_LOGO_BOX_CLASS : "relative h-full w-full"}
        style={proportionalStyle}
      >
        <Image src={logo} alt={name} fill sizes={sizes} className="object-contain" />
      </div>
    </div>
  );
}
