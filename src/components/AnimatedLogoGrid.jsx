import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import CompanyLogo from "./CompanyLogo";
import { LIST_LOGO_PIXEL_SIZE } from "../utils/companyLogoSrc";

const MotionDiv = motion.div;

/**
 * AnimatedLogoGrid Component
 * Displays a grid of company logos that randomly swap out with others from a pool.
 * 
 * @param {Array} companies - Full pool of company objects.
 * @param {number} gridSize - Number of logos to show at once.
 * @param {number} interval - Time in ms between swaps.
 * @param {boolean} [disableRotation] - If true, no random swaps (fewer /api/logo requests).
 * @param {number} [pixelSize] - Passed to CompanyLogo for smaller/faster image fetches.
 * @param {"eager"|"lazy"} [loading] - Passed to CompanyLogo (eager for hub tiles).
 */
const AnimatedLogoGrid = ({
  companies,
  gridSize = 5,
  interval = 3000,
  disableRotation = false,
  pixelSize = LIST_LOGO_PIXEL_SIZE,
  loading = "lazy",
}) => {
  // If pool is smaller than grid, just show all static
  const isSmallPool = companies.length <= gridSize;
  
  // displayedCompanies keeps track of which companies are in which grid slot
  const [displayedCompanies, setDisplayedCompanies] = useState([]);

  // Initialize/Update displayed companies when pool data arrives.
  // Fixed tiles keep the same companies so cached logos can paint on the way back.
  useEffect(() => {
    if (companies.length === 0) {
      setDisplayedCompanies([]);
      return;
    }
    const count = Math.min(gridSize, companies.length);
    if (disableRotation) {
      setDisplayedCompanies(companies.slice(0, count));
      return;
    }
    setDisplayedCompanies((prev) => {
      if (prev.length >= count) return prev;
      const indices = Array.from({ length: companies.length }, (_, i) => i);
      const shuffled = [...indices].sort(() => Math.random() - 0.5);
      return shuffled.slice(0, count).map((idx) => companies[idx]);
    });
  }, [companies, gridSize, disableRotation]);

  useEffect(() => {
    if (disableRotation) return;
    if (isSmallPool || companies.length === 0 || displayedCompanies.length === 0) return;

    const timer = setInterval(() => {
      setDisplayedCompanies(prev => {
        if (prev.length === 0) return prev;
        
        const next = [...prev];
        // Pick a random slot to replace
        const slotToReplace = Math.floor(Math.random() * next.length);
        
        // Find companies not currently displayed
        const currentlyDisplayedIds = new Set(next.map(c => c?._id || c?.name));
        const availablePool = companies.filter(c => !currentlyDisplayedIds.has(c?._id || c?.name));
        
        if (availablePool.length > 0) {
          const newCompany = availablePool[Math.floor(Math.random() * availablePool.length)];
          next[slotToReplace] = newCompany;
        }
        
        return next;
      });
    }, interval);

    return () => clearInterval(timer);
  }, [
    companies,
    gridSize,
    interval,
    isSmallPool,
    displayedCompanies.length,
    disableRotation,
  ]);

  if (companies.length === 0) {
    return <p className="text-theme-muted text-sm italic">No logos available</p>;
  }

  const n = displayedCompanies.length;
  const gridCols =
    n >= 5
      ? "grid-cols-3 sm:grid-cols-5"
      : n === 3
        ? "grid-cols-3 sm:grid-cols-3"
        : n === 4 || n === 2
          ? "grid-cols-2 sm:grid-cols-2"
          : "grid-cols-1 sm:grid-cols-1";

  return (
    <div
      className={`grid ${gridCols} mx-auto w-fit max-w-full min-w-0 items-center justify-center justify-items-center gap-2 p-2 sm:gap-2 sm:p-2 min-h-[152px] sm:min-h-[80px] overflow-hidden place-content-center`}
    >
      {displayedCompanies.map((company, index) => (
        <div key={index} className="relative h-16 w-16 shrink-0 sm:h-20 sm:w-20">
          <AnimatePresence mode="wait">
            <MotionDiv
              key={company?._id || company?.name || index}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5 }}
              whileHover={{ 
                scale: 1.15, 
                rotate: 2,
                zIndex: 10,
                boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.2), 0 8px 10px -6px rgba(0, 0, 0, 0.2)"
              }}
              transition={{ 
                duration: 0.4,
                scale: { type: "spring", stiffness: 300, damping: 15 }
              }}
              className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border-2 border-theme bg-theme-input shadow-sm transition-all cursor-pointer sm:h-20 sm:w-20 sm:rounded-xl"
            >
              <CompanyLogo
                company={company}
                pixelSize={pixelSize}
                loading={loading}
                className="h-12 w-12 object-contain p-1 sm:h-16 sm:w-16 sm:p-1"
                alt={`${company?.name || 'Company'} logo`}
              />
            </MotionDiv>
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
};

export default AnimatedLogoGrid;
