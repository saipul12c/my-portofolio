import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { POSTS_PER_PAGE } from "../utils/constants";

export default function BlogPagination({
  filteredBlogs,
  currentPage,
  setCurrentPage,
  onPageChange,
  postsPerPage = POSTS_PER_PAGE
}) {
  const totalPages = Math.ceil(filteredBlogs.length / postsPerPage);
  const indexOfLast = currentPage * postsPerPage;
  const indexOfFirst = indexOfLast - postsPerPage;

  const changePage = (p) => {
    if (typeof onPageChange === "function") {
      onPageChange(p);
    } else {
      setCurrentPage(p);
    }
  };

  const nextPage = () => changePage(Math.min(currentPage + 1, totalPages));
  const prevPage = () => changePage(Math.max(currentPage - 1, 1));

  if (filteredBlogs.length <= postsPerPage) return null;

  return (
    <nav
      aria-label="Navigasi halaman artikel"
      className="flex flex-col sm:flex-row justify-between items-center gap-4 mt-10 sm:mt-14 pt-6 border-t border-white/10"
    >
      <div className="text-slate-400 text-xs sm:text-sm">
        Menampilkan{" "}
        <span className="text-slate-200 font-semibold">
          {indexOfFirst + 1}–{Math.min(indexOfLast, filteredBlogs.length)}
        </span>{" "}
        dari <span className="text-slate-200 font-semibold">{filteredBlogs.length}</span> artikel
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={prevPage}
          disabled={currentPage === 1}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900/80 border border-white/10 hover:border-cyan-400/50 text-slate-300 hover:text-cyan-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-xs sm:text-sm font-medium cursor-pointer"
        >
          <FiChevronLeft className="w-4 h-4" />
          <span className="hidden xs:inline">Sebelumnya</span>
        </button>

        <div className="flex items-center gap-1.5">
          {[...Array(totalPages)].map((_, i) => {
            const page = i + 1;
            const active = currentPage === page;
            return (
              <button
                key={page}
                type="button"
                onClick={() => changePage(page)}
                aria-current={active ? "page" : undefined}
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl transition-all text-xs sm:text-sm font-semibold cursor-pointer ${
                  active
                    ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/20"
                    : "bg-slate-900/80 text-slate-400 border border-white/10 hover:text-white hover:border-white/25"
                }`}
              >
                {page}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={nextPage}
          disabled={currentPage === totalPages}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900/80 border border-white/10 hover:border-cyan-400/50 text-slate-300 hover:text-cyan-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-xs sm:text-sm font-medium cursor-pointer"
        >
          <span className="hidden xs:inline">Selanjutnya</span>
          <FiChevronRight className="w-4 h-4" />
        </button>
      </div>
    </nav>
  );
}
