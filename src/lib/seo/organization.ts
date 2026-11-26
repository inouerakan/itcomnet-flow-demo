import type { CompanyContent, Office } from "@/lib/content";

/**
 * JSON-LD Organization + alamat tiga kantor (BUILD_PLAN §5).
 * Alamat ditulis apa adanya dari company.json; hanya kode pos yang diambil dari teks alamat.
 * Koordinat sengaja tidak dicantumkan karena masih perkiraan area.
 */
function postalAddress(office: Office) {
  const postalCode = office.address.match(/\b(\d{5})\b(?!.*\b\d{5}\b)/)?.[1];
  return {
    "@type": "PostalAddress",
    streetAddress: office.address,
    addressLocality: office.city,
    ...(postalCode ? { postalCode } : {}),
    addressCountry: "ID",
  };
}

export function organizationJsonLd(content: CompanyContent, url: string) {
  const { company, offices } = content;
  const head = offices.find((office) => office.type === "Head Office") ?? offices[0];
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${url}#organization`,
    name: company.legalName,
    alternateName: company.brand,
    description: company.about[0],
    slogan: company.tagline,
    url,
    foundingDate: String(company.established),
    email: company.contact.email,
    telephone: company.contact.phone,
    ...(head ? { address: postalAddress(head) } : {}),
    location: offices.map((office) => ({
      "@type": "Place",
      name: `${company.brand} ${office.city} — ${office.type}`,
      telephone: office.phone,
      address: postalAddress(office),
    })),
  };
}

/** Serialisasi aman untuk <script type="application/ld+json"> (mencegah penutupan tag). */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
