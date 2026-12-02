import { z } from "zod";

const assetPath = z.string().regex(/^\/(photos|logos|brand)\/[\w./-]+\.(png|jpe?g|webp|svg)$/);

const kbliEntry = z.object({
  kbli: z.string().regex(/^\d{5}$/),
  title: z.string().min(1),
});

export const officeSchema = z.object({
  id: z.string().min(1),
  city: z.string().min(1),
  type: z.enum(["Head Office", "Branch Office"]),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  address: z.string().min(1),
  phone: z.string().min(1),
  contactPerson: z.string().min(1).optional(),
  zoomWidth: z.number().positive(),
  x: z.number(),
  y: z.number(),
  coordinatePrecision: z.enum(["approximate-area", "verified"]),
});

export const companyContentSchema = z.object({
  source: z.string(),
  company: z.object({
    brand: z.string().min(1),
    legalName: z.string().min(1),
    tagline: z.string().min(1),
    established: z.number().int(),
    about: z.array(z.string().min(1)).min(1),
    closing: z.object({
      headline: z.string().min(1),
      subline: z.string().min(1),
    }),
    contact: z.object({
      phone: z.string().min(1),
      email: z.email(),
    }),
  }),
  offices: z.array(officeSchema).min(1),
  capabilities: z.array(z.string().min(1)),
  services: z.array(
    z.object({
      slug: z.string().min(1),
      name: z.string().min(1),
      image: assetPath,
      // null = belum ada deskripsi dari perusahaan; jangan diisi karangan.
      description: z.string().min(1).nullable(),
    }),
  ),
  clients: z.array(
    z.object({
      name: z.string().min(1),
      logo: assetPath,
      sites: z.array(z.string().min(1)).optional(),
    }),
  ),
  technologyPartners: z.array(
    z.object({
      name: z.string().min(1),
      logo: assetPath,
    }),
  ),
  legal: z.object({
    beforeJobCreationLaw: z.array(kbliEntry),
    riskBased: z.array(kbliEntry),
  }),
});

export type CompanyContent = z.infer<typeof companyContentSchema>;
export type Office = z.infer<typeof officeSchema>;
