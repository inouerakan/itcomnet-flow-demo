/**
 * Mengontrol apakah halaman /login dan /portal serta tautan Login di UI publik aktif.
 * Default: false, sehingga rilis publik (mis. domain itcomnet.id) hanya melayani landing page.
 * Aktifkan dengan menyetel environment variable ENABLE_PORTAL=true di server.
 */
export function isPortalEnabled(): boolean {
  return process.env.ENABLE_PORTAL?.trim().toLowerCase() === "true";
}
