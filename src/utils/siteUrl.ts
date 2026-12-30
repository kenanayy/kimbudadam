/** Netlify derlerken sitenin güncel adresini URL ile verir; site adı değişince yeniden yayınlamak yeter */
export const SITE_URL = (process.env.URL || "https://kimbuadam.netlify.app").replace(/\/$/, "");
