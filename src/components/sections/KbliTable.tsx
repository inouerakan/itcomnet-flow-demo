import { aboutCopy } from "@/content/pages";

type Entry = { kbli: string; title: string };

/**
 * Tabel KBLI (DESIGN.md §6): kode mono, baris dipisah garis; di mobile menjadi daftar.
 * Dua markup terpisah (tabel ≥ md, daftar < md) karena mengubah display tabel
 * menghilangkan semantik tabel di sebagian pembaca layar.
 */
export function KbliTable({ caption, entries }: { caption: string; entries: Entry[] }) {
  const { codeHeader, titleHeader } = aboutCopy.legal;
  return (
    <div>
      <h4 className="text-h3">{caption}</h4>

      <table className="mt-6 hidden w-full border-collapse text-left md:table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-ink">
            <th scope="col" className="label-mono w-40 py-3 pr-6 font-medium text-charcoal">
              {codeHeader}
            </th>
            <th scope="col" className="label-mono py-3 font-medium text-charcoal">
              {titleHeader}
            </th>
          </tr>
        </thead>
        <tbody data-reveal="batch">
          {entries.map((entry) => (
            <tr key={entry.kbli} data-kbli-row="" className="border-b border-line">
              <td className="py-4 pr-6 font-mono">{entry.kbli}</td>
              <td lang="id" className="py-4">
                {entry.title}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="mt-4 md:hidden" data-reveal="batch">
        {entries.map((entry) => (
          <li key={entry.kbli} data-kbli-row="" className="border-b border-line py-4">
            <span className="label-mono block text-charcoal">
              {codeHeader} {entry.kbli}
            </span>
            <span lang="id" className="mt-1 block">
              {entry.title}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
