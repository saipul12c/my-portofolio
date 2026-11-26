import { memo, useMemo } from "react";
import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";

function Pagination({ currentPage, totalPages, onPageChange, onPrefetchPage }) {
  const visiblePages = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages = [];
    if (currentPage <= 3) {
      pages.push(1, 2, 3, 4, "ellipsis", totalPages);
    } else if (currentPage >= totalPages - 2) {
      pages.push(1, "ellipsis");
      for (let i = totalPages - 3; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      pages.push(1, "ellipsis", currentPage - 1, currentPage, currentPage + 1, "ellipsis", totalPages);
    }
    return pages;
  }, [currentPage, totalPages]);

  const prefetch = (page) => {
    if (onPrefetchPage && page >= 1 && page <= totalPages) {
      onPrefetchPage(page);
    }
  };

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-8 mb-12 px-2">
      <div className="text-xs md:text-sm text-gray-400 order-2 sm:order-1">
        Menampilkan halaman {currentPage} dari {totalPages}
      </div>

      <div className="flex items-center gap-1 sm:gap-2 order-1 sm:order-2">
        <button
          type="button"
          onClick={() => currentPage > 1 && onPageChange(currentPage - 1)}
          onMouseEnter={() => prefetch(currentPage - 1)}
          disabled={currentPage === 1}
          aria-label="Halaman sebelumnya"
          className={`p-2 rounded-lg border text-sm transition-colors duration-150 active:scale-95 ${
            currentPage === 1
              ? "border-gray-700 text-gray-600 cursor-not-allowed"
              : "border-cyan-400/30 text-cyan-300 hover:bg-cyan-500/10 hover:border-cyan-400/50 cursor-pointer"
          }`}
        >
          <ChevronLeft size={16} />
        </button>

        <div className="flex items-center gap-1">
          {visiblePages.map((page, index) => {
            if (page === "ellipsis") {
              return (
                <div key={`ellipsis-${index}`} className="px-2 py-1 text-gray-500">
                  <MoreHorizontal size={14} />
                </div>
              );
            }

            const isActive = currentPage === page;
            return (
              <button
                key={page}
                type="button"
                onClick={() => onPageChange(page)}
                onMouseEnter={() => prefetch(page)}
                onFocus={() => prefetch(page)}
                aria-current={isActive ? "page" : undefined}
                className={`px-3 py-2 rounded-lg border text-xs sm:text-sm font-medium transition-colors duration-150 active:scale-95 min-w-[40px] cursor-pointer ${
                  isActive
                    ? "bg-cyan-500/20 border-cyan-400/60 text-cyan-300 shadow-lg shadow-cyan-500/10"
                    : "border-gray-600 text-gray-400 hover:border-cyan-400/30 hover:text-cyan-300"
                }`}
              >
                {page}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => currentPage < totalPages && onPageChange(currentPage + 1)}
          onMouseEnter={() => prefetch(currentPage + 1)}
          disabled={currentPage === totalPages}
          aria-label="Halaman berikutnya"
          className={`p-2 rounded-lg border text-sm transition-colors duration-150 active:scale-95 ${
            currentPage === totalPages
              ? "border-gray-700 text-gray-600 cursor-not-allowed"
              : "border-cyan-400/30 text-cyan-300 hover:bg-cyan-500/10 hover:border-cyan-400/50 cursor-pointer"
          }`}
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

export default memo(Pagination);
