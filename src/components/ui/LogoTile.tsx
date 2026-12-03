import Image from "next/image";

/**
 * Petak logo: latar transparan tanpa border di atas permukaan utama, rasio 3:2, object-contain,
 * padding 16%, warna asli. Logo tidak diwarnai ulang, didistorsi, atau dipotong.
 */
export function LogoTile({
  name,
  logo,
  sizes,
  className = "",
}: {
  name: string;
  logo: string;
  sizes: string;
  className?: string;
}) {
  return (
    <div className={`aspect-[3/2] bg-transparent p-[16%] ${className}`}>
      <div className="relative h-full w-full">
        <Image src={logo} alt={name} fill sizes={sizes} className="object-contain" />
      </div>
    </div>
  );
}
