import hubLogos from "../assets/company-logos/hub/hubLogos.json";
import { getDefaultLogoSrc } from "../utils/companyLogoSrc.js";

/**
 * Logos on the /general Company Prep Hub category cards ship with the app, so the cards
 * paint immediately without waiting for the company list or /api/logo.
 * Edit hubLogos.json, then run `node scripts/buildHubCategoryLogos.js` in the backend.
 */
const files = import.meta.glob("../assets/company-logos/hub/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

const srcByFile = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1), url])
);

/**
 * @param {string} categoryId
 * @returns {Array<{ name: string, src: string }>}
 */
export function getHubCategoryLogos(categoryId) {
  const list = Array.isArray(hubLogos[categoryId]) ? hubLogos[categoryId] : [];
  return list.map((entry) => ({
    name: entry.name,
    src: srcByFile[entry.file] || getDefaultLogoSrc(entry.name),
  }));
}
