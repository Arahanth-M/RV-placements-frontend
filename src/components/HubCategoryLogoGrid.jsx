import { getHubCategoryLogos } from "../constants/hubCategoryLogos.js";

/** 2×2 grid of the bundled logos for one /general hub category card. */
export default function HubCategoryLogoGrid({ categoryId }) {
  const logos = getHubCategoryLogos(categoryId);
  if (logos.length === 0) return null;
  return (
    <div className="grid grid-cols-2 place-items-center gap-2 p-2 sm:gap-3">
      {logos.map((logo) => (
        <div
          key={logo.name}
          className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border-2 border-theme bg-theme-input shadow-sm transition-transform duration-200 hover:scale-105 sm:h-20 sm:w-20"
          title={logo.name}
        >
          <img
            src={logo.src}
            alt={`${logo.name} logo`}
            width={64}
            height={64}
            loading="eager"
            decoding="async"
            draggable={false}
            className="h-12 w-12 rounded-md object-contain p-1 sm:h-16 sm:w-16"
          />
        </div>
      ))}
    </div>
  );
}
