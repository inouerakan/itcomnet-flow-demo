import raw from "@/content/company.json";
import { companyContentSchema, type CompanyContent, type Office } from "./schema";

/**
 * Satu-satunya pintu ke isi situs. Divalidasi saat modul dimuat sehingga
 * kesalahan pada company.json menggagalkan build, bukan tampil diam-diam.
 */
export const content: CompanyContent = companyContentSchema.parse(raw);

export const { company, offices, services, capabilities, clients, technologyPartners, legal } =
  content;

export function getHeadOffice(): Office {
  const head = offices.find((office) => office.type === "Head Office");
  if (!head) throw new Error("company.json: tidak ada kantor bertipe Head Office");
  return head;
}

/** "+62 821 200 222 42" -> "tel:+6282120022242" */
export function toTelHref(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  if (!/^\+?\d{6,15}$/.test(digits)) {
    throw new Error(`Nomor telepon tidak valid: ${phone}`);
  }
  return `tel:${digits}`;
}

export function toMailHref(email: string): string {
  return `mailto:${email}`;
}

export type { CompanyContent, Office };
