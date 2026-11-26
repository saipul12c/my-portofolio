import { useState, useEffect, memo } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Briefcase, ArrowRight } from "lucide-react";

function GalleryRelatedContent() {
  const [projectsData, setProjectsData] = useState([]);
  const [blogData, setBlogData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const fetchData = async () => {
      try {
        const projectsRes = await import("../../../data/projects.json");
        if (!mounted) return;
        setProjectsData(projectsRes.default?.projects?.slice(0, 3) || []);

        try {
          const { fetchAllPosts } = await import("../../../pages/blog/services/blogSupabase");
          const posts = await fetchAllPosts();
          if (mounted && Array.isArray(posts) && posts.length > 0) {
            setBlogData(posts.slice(0, 3));
          }
        } catch {
          // ignore or fallback to empty
        }
      } catch (err) {
        console.log("Data tidak tersedia:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchData();
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <section className="w-full max-w-7xl mx-auto mb-24">
        <div className="h-32 bg-gradient-to-r from-cyan-500/10 to-purple-500/10 rounded-2xl" />
      </section>
    );
  }

  return (
    <section className="w-full max-w-7xl mx-auto mb-24">
      {projectsData.length > 0 && (
        <div className="mb-16">
          <h2 className="text-2xl font-semibold mb-6 text-white flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-blue-400" /> Proyek Terkait
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {projectsData.map((project) => (
              <div
                key={project.id}
                className="bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border border-blue-400/20 rounded-xl p-5 hover:border-blue-400/50 hover:-translate-y-1 transition-[transform,border-color] duration-200 group"
              >
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-white group-hover:text-blue-300 transition-colors line-clamp-2">
                      {project.name}
                    </h3>
                    <p className="text-xs text-blue-300/70 mt-1">{project.category}</p>
                  </div>
                  {project.featured && (
                    <span className="text-xs bg-blue-500/30 text-blue-200 px-2 py-1 rounded-full">
                      Featured
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-400 line-clamp-2 mb-4">{project.description}</p>
                <Link
                  to={`/projects/${project.id}`}
                  className="text-sm text-blue-400 hover:text-blue-300 flex items-center gap-1 transition-colors"
                >
                  Lihat Detail <ArrowRight size={14} />
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {blogData.length > 0 && (
        <div>
          <h2 className="text-2xl font-semibold mb-6 text-white flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-purple-400" /> Artikel Terkait
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {blogData.map((blog) => (
              <div
                key={blog.id}
                className="bg-gradient-to-br from-purple-500/10 to-pink-500/10 border border-purple-400/20 rounded-xl p-5 hover:border-purple-400/50 hover:-translate-y-1 transition-[transform,border-color] duration-200 group"
              >
                {blog.thumbnail && (
                  <img
                    src={blog.thumbnail}
                    alt={blog.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-32 object-cover rounded-lg mb-3 opacity-85 group-hover:opacity-100 transition-opacity"
                  />
                )}
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-white group-hover:text-purple-300 transition-colors line-clamp-2">
                      {blog.title}
                    </h3>
                    <p className="text-xs text-purple-300/70 mt-1">{blog.category || "Blog"}</p>
                  </div>
                </div>
                <p className="text-sm text-gray-400 line-clamp-2 mb-4">
                  {blog.excerpt || blog.description}
                </p>
                <Link
                  to={`/blog/${blog.slug || blog.id}`}
                  className="text-sm text-purple-400 hover:text-purple-300 flex items-center gap-1 transition-colors"
                >
                  Baca Selengkapnya <ArrowRight size={14} />
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export default memo(GalleryRelatedContent);
