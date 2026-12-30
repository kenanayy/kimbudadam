/**
 * 1v1 oda API'si (/api/room).
 *
 * Dosya adı bilerek "route.server.ts": next.config.ts içindeki pageExtensions
 * sayesinde normal (Netlify) derlemede devreye girer, sunucusu olmayan itch.io
 * paketinde ise yok sayılır. itch.io paketi hazırlarken taşımaya gerek yoktur.
 */
export { GET, POST } from "@/lib/api_room_backup";
