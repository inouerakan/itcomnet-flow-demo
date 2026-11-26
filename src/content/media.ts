/**
 * Ukuran asli dan teks alt foto di public/photos.
 * Alt menggambarkan isi gambar saja — belum dikonfirmasi foto ini milik kantor mana
 * (docs/OPEN_ITEMS.md), jadi tidak menyebut lokasi.
 * Foto beresolusi rendah: jangan tampilkan lebih besar dari ±1× lebar asli (DESIGN.md §10).
 */
export type Media = {
  src: string;
  width: number;
  height: number;
  alt: string;
  /** Foto layanan dari PDF membawa sudut membulat; dipotong sedikit saat tampil. */
  roundedCorners?: boolean;
};

const media = {
  "/photos/office-interior.jpg": {
    width: 960,
    height: 1647,
    alt: "Office reception area with a green plant wall",
  },
  "/photos/office-workspace-1.jpg": {
    width: 624,
    height: 442,
    alt: "Laptop on a desk in an open-plan office",
  },
  "/photos/office-workspace-2.jpg": {
    width: 818,
    height: 442,
    alt: "Office workroom with desks, computers and shelves",
  },
  "/photos/office-workspace-3.jpg": {
    width: 624,
    height: 442,
    alt: "Top view of a person working at a wooden desk",
  },
  "/photos/service-perimeter-protection.jpg": {
    width: 796,
    height: 448,
    alt: "Security fence around a modern building",
  },
  "/photos/service-solar-power.jpg": {
    width: 622,
    height: 220,
    alt: "Technician inspecting solar panels",
    roundedCorners: true,
  },
  "/photos/service-technical-survey.jpg": {
    width: 622,
    height: 220,
    alt: "Two engineers reviewing data on a laptop on site",
    roundedCorners: true,
  },
  "/photos/service-procurement-materials.jpg": {
    width: 622,
    height: 220,
    alt: "Warehouse with a forklift and stocked shelves",
    roundedCorners: true,
  },
  "/photos/service-fiber-optic.jpg": {
    width: 622,
    height: 218,
    alt: "Technician connecting fiber optic patch cables",
    roundedCorners: true,
  },
  "/photos/service-it-infrastructure.jpg": {
    width: 622,
    height: 218,
    alt: "Team members joining hands",
    roundedCorners: true,
  },
  "/photos/service-telecom-infrastructure.jpg": {
    width: 622,
    height: 218,
    alt: "Technician working on a telecommunication tower",
    roundedCorners: true,
  },
  "/photos/service-network-security.jpg": {
    width: 622,
    height: 218,
    alt: "Hand pointing at network equipment in a server rack",
    roundedCorners: true,
  },
} satisfies Record<string, Omit<Media, "src">>;

export type MediaPath = keyof typeof media;

export function getMedia(src: string): Media {
  const entry = (media as Record<string, Omit<Media, "src">>)[src];
  if (!entry) throw new Error(`media.ts: tidak ada metadata untuk ${src}`);
  return { src, ...entry };
}

export const officePhotos = {
  interior: getMedia("/photos/office-interior.jpg"),
  workspaces: [
    getMedia("/photos/office-workspace-1.jpg"),
    getMedia("/photos/office-workspace-2.jpg"),
    getMedia("/photos/office-workspace-3.jpg"),
  ],
} as const;

export const allMediaPaths = Object.keys(media);
