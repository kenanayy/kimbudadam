/**
 * Wikimedia görsel adresinden dosya sayfasını bulur. O sayfada görselin
 * sahibi ve lisansı yazar. Commons dışındaki adreslerde null döner.
 */
export function getCommonsPage(url: string): string | null {
  const match = url
    .split("?")[0]
    .match(/\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/]+)/);
  return match ? `https://commons.wikimedia.org/wiki/File:${match[1]}` : null;
}
