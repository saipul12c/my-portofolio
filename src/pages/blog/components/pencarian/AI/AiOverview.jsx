import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import faqsData from "../../../../../data/helpbutton/faq/faqs.json";
import commitmentsData from "../../../../../data/helpbutton/komit/commitments.json";
import softSkillsData from "../../../../../data/skills/softskills.json";
import { compileAuthorProfiles, findAuthorByName } from "../../../utils/authorUtils";
import { recordAITopic, getCrossAgentGreeting } from "../../../../../utils/ai/sessionMemory";
import { STOP_WORDS } from "../../../../../utils/ai/nlpCore";

const QUESTION_FILLERS = new Set([
  "apa", "apakah", "apaan", "bagaimana", "gimana", "cara", "mengapa", "kenapa",
  "siapa", "kapan", "dimana", "berapa", "sebutkan", "jelaskan", "tolong",
  "terbaru", "terkini", "terbaik", "soal", "tentang", "mengenai", "menurut",
  "contoh", "tips", "langkah", "rekomendasi", "saran"
]);

function cleanMarkdownText(raw = "") {
  return String(raw)
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~`>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractQueryTokens(query = "") {
  const cleaned = query
    .toLowerCase()
    .replace(/[?.,!:"'()[\]{}]/g, " ")
    .trim();
  const rawTokens = cleaned.split(/\s+/).filter((t) => t.length > 1);
  const allTokens = rawTokens.filter((t) => !STOP_WORDS.has(t));
  const coreKeywords = allTokens.filter((t) => !QUESTION_FILLERS.has(t));
  return {
    cleanedQuery: cleaned,
    allTokens: allTokens.length > 0 ? allTokens : rawTokens,
    coreKeywords: coreKeywords.length > 0 ? coreKeywords : (allTokens.length > 0 ? allTokens : rawTokens)
  };
}

function extractTopKeywordsFast(text = "", limit = 5) {
  const counts = new Map();
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\u00c0-\u024f\s-]/g, " ")
    .split(/\s+/);

  for (const w of words) {
    if (w.length < 4 || STOP_WORDS.has(w) || QUESTION_FILLERS.has(w) || /^\d+$/.test(w)) continue;
    counts.set(w, (counts.get(w) || 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word);
}

export default function AiOverview({ searchTerm, filteredBlogs, allBlogs, onSearch, onThinkingChange }) {
  const [visible, setVisible] = useState(false);
  const [isThinking, setIsThinking] = useState(true);
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const navigate = useNavigate();

  // Handle clicks on suggested keywords/labels so they update the search state
  const handleSearchClick = (text) => {
    if (!text) return;
    // Prefer centralized onSearch if provided
    if (typeof onSearch === "function") {
      onSearch(text);
    } else {
      navigate(`/blog?search=${encodeURIComponent(text)}`);
    }

    // scroll to top for better UX (guarded)
    if (typeof window !== "undefined" && typeof window.scrollTo === "function") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // === 🧠 AI Reasoning & Analysis (Non-blocking & Content-Aware) ===
  useEffect(() => {
    if (!searchTerm) {
      setAiAnalysis(null);
      setVisible(false);
      setIsThinking(false);
      onThinkingChange?.(false);
      return;
    }

    setIsThinking(true);
    setVisible(true);
    onThinkingChange?.(true);

    let cancelled = false;
    let timer = null;
    let rafId = null;

    // Paint the thinking UI first so the button/card never looks frozen
    rafId = requestAnimationFrame(() => {
      timer = setTimeout(async () => {
        if (cancelled) return;
        const crossGreeting = getCrossAgentGreeting("BlogAI");
        recordAITopic(searchTerm, "BlogAI");
        let relatedEntities = { keyword: searchTerm, hasMatches: false, projects: [], blogs: [], skills: [], certificates: [], testimonials: [], education: [], faq: [] };
        try {
          const { findRelatedEntities } = await import("../../../../../utils/ai/knowledgeBase");
          relatedEntities = findRelatedEntities(searchTerm);
        } catch {
          // Ignore dynamic import errors and continue with empty relatedEntities
        }
        if (cancelled) return;

        // --- DATA SOURCE CONFIG ---
        const dataSource = (filteredBlogs && filteredBlogs.length > 0) ? filteredBlogs : [];
        const total = dataSource.length;

        if (total === 0) {
          setIsThinking(false);
          onThinkingChange?.(false);
          setAiAnalysis({
            total: 0,
            answer: `Sepertinya saya belum menemukan artikel yang membahas **"${searchTerm}"** secara langsung. \n\nCoba gunakan kata kunci yang lebih umum atau pilih topik populer di bawah untuk menjelajahi artikel terkait!`,
            confidence: "low",
            insights: ["Tidak ada artikel yang cocok dengan pencarian saat ini."],
            topKeywords: [],
            popularLabels: [],
            topRelatedArticles: [],
            context: ["Kosong"],
            tone: "informatif",
            qualityMetrics: { depth: "N/A", recency: "N/A", expertise: "N/A" }
          });
          return;
        }

        // --- OPTIMIZATION: Analyze top 8 relevant results ---
        const analysisLimit = 8;
        const limitedSource = dataSource.slice(0, analysisLimit);

        const authors = Array.from(new Set(limitedSource.map((p) => p.author))).slice(0, 5);
        const categories = Array.from(new Set(limitedSource.map((p) => p.category))).slice(0, 3);

        const allTags = limitedSource.flatMap((p) => p.tags || []);
        const tagCounts = allTags.reduce((acc, tag) => {
          const normTag = tag.trim().charAt(0).toUpperCase() + tag.trim().slice(1).toLowerCase();
          acc[normTag] = (acc[normTag] || 0) + 1;
          return acc;
        }, {});

        const popularLabels = Object.entries(tagCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([tag]) => tag);

        const combinedTextRaw = limitedSource
          .map((p) => (p.content || p.excerpt || "").substring(0, 2000))
          .join(" ");
        const combinedTextClean = cleanMarkdownText(combinedTextRaw);

        const cleanText = (s) => {
          if (!s || typeof s !== "string") return s;
          let t = s.replace(/\s+/g, " ").trim();
          if (t.length > 1) t = t.charAt(0).toUpperCase() + t.slice(1);
          return t;
        };

        const lowerSearch = searchTerm.toLowerCase();
        const { cleanedQuery, allTokens, coreKeywords } = extractQueryTokens(searchTerm);

        // Expanded Intent Detection (fixed: "terbaru" no longer hijacks as a date-only query)
        const intents = {
          isWho: /(siapa|who|author|penulis|pencipta)/i.test(searchTerm),
          isTeam: /(tim|team|daftar penulis|siapa saja|anggota|staf|personil)/i.test(searchTerm),
          isExpertise: /(ahli|spesialis|pakar|expert|jago)/i.test(searchTerm),
          isWhen: /(kapan|when|tanggal|tahun berapa|kapan dibuat|kapan diperbarui|terakhir update|terlama)/i.test(searchTerm),
          isLatest: /(terbaru|terkini|modern|saat ini|masa kini|sekarang|tren|trend)/i.test(searchTerm),
          isHowMany: /(berapa|how many|jumlah|total)/i.test(searchTerm),
          isWhat: /(apa|what|pengertian|definisi|arti|sebutkan|jelaskan)/i.test(searchTerm),
          isHow: /(bagaimana|gimana|how|cara|langkah|tutorial|tips|strategi)/i.test(searchTerm),
          isWhy: /(mengapa|kenapa|why|alasan|sebab|manfaat|pentingnya)/i.test(searchTerm),
          isRecommendation: /(rekomendasi|terbaik|populer|bagus)/i.test(searchTerm)
        };

        // Score candidate sentences & bullet points across top articles
        const extractRelevantPoints = () => {
          const candidates = [];

          limitedSource.forEach((post, postIdx) => {
            const rawBlocks = (post.content || "").substring(0, 4500).split(/\n+/);
            const rawSegments = [];

            for (const block of rawBlocks) {
              const trimmedBlock = block.trim();
              if (!trimmedBlock || /^#{1,6}\s/.test(trimmedBlock) || /^```/.test(trimmedBlock) || /^!\[/.test(trimmedBlock)) {
                continue;
              }
              const cleanedBlock = cleanMarkdownText(trimmedBlock.replace(/^[-*•\d.)]+\s+/, ""));
              if (!cleanedBlock) continue;

              const splitSentences = cleanedBlock.split(/(?<=[.!?])\s+/);
              for (const sent of splitSentences) {
                const s = sent.trim();
                if (s.length >= 30 && s.length <= 320 && s.split(/\s+/).length >= 5) {
                  rawSegments.push(s);
                }
              }
            }

            if (post.excerpt) {
              const cleanExcerpt = cleanMarkdownText(post.excerpt);
              if (cleanExcerpt.length >= 25) {
                rawSegments.push(cleanExcerpt);
              }
            }

            rawSegments.forEach((segment, segIdx) => {
              const lowerSeg = segment.toLowerCase();
              let coreMatches = 0;
              for (const kw of coreKeywords) {
                if (lowerSeg.includes(kw)) coreMatches++;
              }

              let tokenMatches = 0;
              for (const tk of allTokens) {
                if (lowerSeg.includes(tk)) tokenMatches++;
              }

              if (coreMatches === 0 && tokenMatches === 0) return;

              let score = coreMatches * 12 + tokenMatches * 4 + (analysisLimit - postIdx) * 2;
              if (cleanedQuery.length > 4 && lowerSeg.includes(cleanedQuery)) score += 20;
              if (segIdx < 4) score += 3;

              if (intents.isHow && /(cara|langkah|tips|strategi|mulai|gunakan|lakukan|tingkatkan|latihan|rutin|dengan|untuk)/i.test(lowerSeg)) {
                score += 8;
              }
              if (intents.isWhat && /(adalah|merupakan|yaitu|mencakup|seperti|perkembangan|tren|inovasi|berfungsi|memungkinkan)/i.test(lowerSeg)) {
                score += 8;
              }
              if (intents.isWhy && /(karena|sebab|membantu|manfaat|penting|berdampak|membuat|agar)/i.test(lowerSeg)) {
                score += 8;
              }
              if (intents.isLatest && /(baru|terbaru|modern|ai|digital|otomatisasi|cloud|platform|era|transformasi|inovasi|tren)/i.test(lowerSeg)) {
                score += 6;
              }

              candidates.push({
                text: cleanText(segment),
                postTitle: post.title,
                postSlug: post.slug,
                score,
                coreMatches
              });
            });
          });

          candidates.sort((a, b) => b.score - a.score);

          // Deduplicate and pick diverse points (max 2 per article, up to 4 total)
          const selected = [];
          const seenPrefixes = new Set();
          const perPostCount = new Map();

          for (const item of candidates) {
            const prefix = item.text.toLowerCase().slice(0, 45);
            if (seenPrefixes.has(prefix)) continue;
            const countForPost = perPostCount.get(item.postSlug) || 0;
            if (countForPost >= 2) continue;

            seenPrefixes.add(prefix);
            perPostCount.set(item.postSlug, countForPost + 1);
            selected.push(item);
            if (selected.length >= 4) break;
          }

          return selected;
        };

        const generateAnswer = () => {
          let answer = crossGreeting ? `${crossGreeting}\n\n` : "";
          let confidence = "high";

          // --- CROSS-CONTEXT ENRICHMENT (FAQ, Commitments, Soft Skills) ---
          const matchedFaq = faqsData.find(f =>
            f.question.toLowerCase().includes(lowerSearch) ||
            f.answer.toLowerCase().includes(lowerSearch)
          );
          const matchedCommit = (commitmentsData.commitments || []).find(c =>
            c.title.toLowerCase().includes(lowerSearch) ||
            c.desc.toLowerCase().includes(lowerSearch)
          );
          const matchedSkill = (softSkillsData?.skills || []).find(s =>
            s.name.toLowerCase().includes(lowerSearch) ||
            (s.tags || []).some(t => lowerSearch.includes(t.toLowerCase()))
          );

          const profiles = compileAuthorProfiles(allBlogs);
          const specificAuthor = findAuthorByName(profiles, searchTerm.replace(/(siapa|penulis|author|about|ahli|pakar|spesialis)/i, "").trim());

          const addCrossContext = () => {
            let extra = "";
            if (matchedFaq) {
              extra += `\n\n> [!NOTE]\n> **Informasi Tambahan dari FAQ:**\n> ${matchedFaq.answer}\n`;
            }
            if (matchedCommit) {
              extra += `\n\n> [!IMPORTANT]\n> **Komitmen Terkait:**\n> ${matchedCommit.desc}\n`;
            }
            if (matchedSkill) {
              extra += `\n\n> [!NOTE]\n> **Wawasan Soft Skill:**\n> Saipul memiliki keahlian **${matchedSkill.name}** dengan level **${matchedSkill.level}** (${matchedSkill.experience}%). ${matchedSkill.description}\n`;
            }
            return extra;
          };

          // --- 1. HANDLE METADATA INTENTS ---
          if (intents.isHowMany) {
            answer += `Saya menemukan total **${total} artikel** yang berkaitan dengan **"${searchTerm}"**`;
            if (categories.length > 0) {
              answer += `, tersebar di kategori **${categories.join(", ")}**.`;
            } else {
              answer += `.`;
            }
            answer += addCrossContext();
            return { answer, confidence: "high" };
          }

          if (intents.isTeam) {
            const allProfiles = Object.values(profiles);
            answer += `Kami memiliki tim penulis yang berkontribusi di blog ini:\n\n`;
            allProfiles.forEach(p => {
              answer += `* **${p.name}** (${p.expertise[0]}) - ${p.totalPosts} artikel\n`;
            });
            return { answer, confidence: "high" };
          }

          if (intents.isWho || intents.isExpertise) {
            if (specificAuthor) {
              answer += `**${specificAuthor.name}** adalah sosok yang Anda cari.\n\n${specificAuthor.bio}\n\nBeliau ahli di bidang **${specificAuthor.expertise.join(", ")}** dengan total **${specificAuthor.totalPosts}** artikel dan rating rata-rata **${specificAuthor.avgRating.toFixed(1)}/5**.`;
              return { answer, confidence: "high" };
            }

            const expert = Object.values(profiles).find(p =>
              p.expertise.some(e => lowerSearch.includes(e.toLowerCase()) || e.toLowerCase().includes(lowerSearch))
            );
            if (expert && intents.isExpertise) {
              answer += `Untuk topik ini, Anda bisa merujuk ke tulisan **${expert.name}**.\n\n${expert.bio}\n\nBeliau banyak menulis seputar **${expert.expertise.join(" & ")}**.`;
              return { answer, confidence: "high" };
            }

            const authorList = Array.from(new Set(limitedSource.map(b => b.author))).filter(Boolean);
            if (authorList.length === 1) {
              const prof = findAuthorByName(profiles, authorList[0]);
              answer += `Artikel terkait topik ini ditulis oleh **${authorList[0]}**. ${prof ? prof.bio : ""}`;
            } else if (authorList.length > 1) {
              answer += `Topik ini ditulis oleh beberapa kontributor, di antaranya **${authorList.join(", ")}**.`;
            }
            return { answer, confidence: "high" };
          }

          if (intents.isWhen) {
            const dates = limitedSource.map(b => new Date(b.date)).sort((a, b) => b - a);
            const newest = dates[0] ? dates[0].toLocaleDateString("id-ID", { year: "numeric", month: "long", day: "numeric" }) : null;
            if (newest) {
              answer += `Artikel paling baru terkait topik ini dipublikasikan pada **${newest}** (judul: **"${limitedSource[0]?.title}"**).`;
            }
            return { answer, confidence: "high" };
          }

          if (intents.isRecommendation) {
            const best = [...limitedSource].sort((a, b) => b.rating - a.rating)[0];
            if (best) {
              answer += `Rekomendasi terbaik untuk topik ini adalah **"${best.title}"** (rating **${best.rating}/5**). `;
              if (best.excerpt) answer += `${cleanText(best.excerpt)}`;
            }
            return { answer, confidence: "high" };
          }

          // --- 2. HANDLE CONTENT-BASED QUESTION ANSWERING ---
          const relevantPoints = extractRelevantPoints();

          if (relevantPoints.length > 0) {
            const uniqueTitles = Array.from(new Set(relevantPoints.map(p => p.postTitle))).slice(0, 3);

            if (intents.isHow) {
              answer += `Berdasarkan pembahasan di artikel **${uniqueTitles.map(t => `"${t}"`).join(" & ")}**, berikut langkah dan cara yang bisa Anda terapkan:\n\n`;
              relevantPoints.forEach((pt) => {
                answer += `* ${pt.text}\n`;
              });
            } else {
              const leadPoint = relevantPoints[0];
              answer += `Berdasarkan analisis dari **${total} artikel** di blog ini (terutama **"${leadPoint.postTitle}"**):\n\n`;
              answer += `${leadPoint.text}\n\n`;

              if (relevantPoints.length > 1) {
                answer += `**Poin penting lainnya:**\n`;
                relevantPoints.slice(1).forEach((pt) => {
                  answer += `* ${pt.text} *(dari "${pt.postTitle}")*\n`;
                });
              }
            }
          } else {
            // Fallback to top matching articles' excerpts directly
            const topArticles = limitedSource.slice(0, 2);
            answer += `Berikut ringkasan dari artikel paling relevan untuk **"${searchTerm}"**:\n\n`;
            topArticles.forEach((post) => {
              const summary = post.excerpt ? cleanMarkdownText(post.excerpt) : `Membahas topik seputar ${post.category || "terkait"}.`;
              answer += `* **"${post.title}"** — ${summary}\n`;
            });
            confidence = "medium";
          }

          answer += addCrossContext();
          return { answer, confidence };
        };

        const topNouns = extractTopKeywordsFast(combinedTextClean, 5);

        const contextAnalysis = () => {
          const lc = combinedTextClean.toLowerCase();
          let contexts = [];
          let tone = "informatif";
          if (lc.includes("pemula") || lc.includes("dasar")) { contexts.push("level pemula"); tone = "edukatif"; }
          if (lc.includes("lanjutan") || lc.includes("advanced")) { contexts.push("level lanjutan"); tone = "teknis"; }
          if (lc.includes("strategi") || lc.includes("taktik")) { contexts.push("strategis"); tone = "analitis"; }
          if (lc.includes("inspirasi") || lc.includes("kreatif")) { contexts.push("kreatif"); tone = "inspiratif"; }
          return { context: contexts.length > 0 ? contexts : ["komprehensif"], tone };
        };

        const qualityMetrics = {
          depth: dataSource.length > 3 ? "mendalam" : dataSource.length > 1 ? "cukup" : "pengenalan",
          recency: limitedSource.some(p => {
            const postDate = new Date(p.date);
            const sixMonthsAgo = new Date();
            sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
            return postDate > sixMonthsAgo;
          }) ? "terkini" : "klasik",
          expertise: authors.length > 2 ? "beragam ahli" : authors.length > 0 ? "spesialis" : "berbagai sumber"
        };

        const { answer, confidence } = generateAnswer();
        const { context, tone } = contextAnalysis();
        const generateInsights = () => {
          const insights = [];
          if (total >= 3) insights.push(`Ditemukan **${total} artikel** relevan yang membahas topik ini.`);
          if (topNouns.length >= 3) insights.push(`Fokus pembahasan banyak menyentuh kata kunci **${topNouns.slice(0, 3).join(", ")}**.`);
          if (qualityMetrics.recency === "terkini") insights.push("Sebagian artikel masih tergolong *update* sehingga referensinya relevan.");
          if (categories.length > 1) insights.push(`Topik ini dibahas dari beberapa sudut pandang kategori: **${categories.join(", ")}**.`);
          return insights.length > 0 ? insights : ["Koleksi artikel di bawah memberikan referensi tambahan terkait topik ini."];
        };

        const topRelatedArticles = [...limitedSource]
          .sort((a, b) => {
            if ((b.searchScore || 0) !== (a.searchScore || 0)) {
              return (b.searchScore || 0) - (a.searchScore || 0);
            }
            return (b.rating + b.views / 1000) - (a.rating + a.views / 1000);
          })
          .slice(0, 3);

        const activeQuestionType = Object.entries(intents).find(([, value]) => value)?.[0] || "general";

        setAiAnalysis({
          total,
          authors,
          categories,
          popularLabels,
          topKeywords: topNouns,
          answer,
          confidence,
          context,
          tone,
          qualityMetrics,
          insights: generateInsights(),
          topRelatedArticles,
          relatedEntities,
          questionType: activeQuestionType
        });
        setIsThinking(false);
        onThinkingChange?.(false);
      }, 60);
    });

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (timer) clearTimeout(timer);
    };
  }, [searchTerm, filteredBlogs, allBlogs, onThinkingChange]);

  if (!visible) return null;

  const displayTotal = aiAnalysis?.total ?? filteredBlogs?.length ?? 0;
  const displayConfidence = aiAnalysis?.confidence ?? "medium";

  // === 🎨 Confidence Indicator ===
  const ConfidenceIndicator = ({ level }) => {
    const config = {
      high: { color: "text-green-400", label: "Tinggi", icon: "🎯" },
      medium: { color: "text-yellow-400", label: "Sedang", icon: "💡" },
      low: { color: "text-orange-400", label: "Perlu konfirmasi", icon: "🤔" }
    };

    const { color, label, icon } = config[level] || config.medium;

    return (
      <div className={`inline-flex items-center gap-1 text-xs ${color} bg-gray-800/50 px-2 py-1 rounded-full`}>
        <span>{icon}</span>
        <span>Keyakinan: {label}</span>
      </div>
    );
  };

  // === 💎 Main AI Overview Component ===
  return (
    <div
      className="relative bg-gradient-to-br from-gray-800/80 to-gray-900/95
      border border-white/10 rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-xl backdrop-blur-xl
      overflow-hidden transition-all duration-500 hover:border-cyan-400/30 hover:shadow-cyan-500/20 animate-fadeIn
      mb-6 sm:mb-8"
    >
      {/* === AI Header with Thinking Animation === */}
      <div className="flex items-center justify-between mb-4 sm:mb-6">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="relative">
            <span className="text-xl sm:text-2xl">🤖</span>
            {isThinking && (
              <div className="absolute -top-1 -right-1 w-1.5 h-1.5 sm:w-2 sm:h-2 bg-cyan-400 rounded-full animate-ping" />
            )}
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-bold bg-gradient-to-r from-cyan-400 to-purple-400 bg-clip-text text-transparent">
              AI Assistant
            </h2>
            <p className="text-gray-400 text-xs sm:text-sm">
              {isThinking || !aiAnalysis
                ? `Menganalisis ${displayTotal} artikel terkait...`
                : `Analisis cerdas berdasarkan ${displayTotal} artikel`}
            </p>
          </div>
        </div>
        {isThinking || !aiAnalysis ? (
          <div className="inline-flex items-center gap-1.5 text-xs text-cyan-300 bg-gray-800/50 px-2.5 py-1 rounded-full">
            <span className="w-2 h-2 bg-cyan-400 rounded-full animate-ping" />
            <span>Memproses...</span>
          </div>
        ) : (
          <ConfidenceIndicator level={displayConfidence} />
        )}
      </div>

      {/* === AI Answer === */}
      <div className="mb-4 sm:mb-6">
        <div className="flex items-center gap-2 mb-2 sm:mb-3">
          <span className="text-cyan-400 text-base sm:text-lg">💬</span>
          <h3 className="text-base sm:text-lg font-semibold text-white">Jawaban AI</h3>
        </div>
        <div className="text-gray-100 text-sm sm:text-base leading-relaxed bg-gray-800/30 rounded-lg sm:rounded-xl p-3 sm:p-4 border border-cyan-500/20 prose prose-invert prose-sm sm:prose-base max-w-none">
          {isThinking || !aiAnalysis ? (
            <div className="flex items-center gap-2 text-gray-400">
              <div className="flex gap-1">
                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-cyan-400 rounded-full animate-bounce"></div>
                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
              </div>
              Menganalisis konten dan menyusun jawaban...
            </div>
          ) : (
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                strong: (allProps) => {
                  const { node: _Node, ...props } = allProps;
                  return <strong className="text-cyan-300 font-bold" {...props} />;
                },
                h1: (allProps) => {
                  const { node: _Node, ...props } = allProps;
                  return <h1 className="text-xl font-bold text-white mb-2" {...props} />;
                },
                h2: (allProps) => {
                  const { node: _Node, ...props } = allProps;
                  return <h2 className="text-lg font-bold text-white mb-2" {...props} />;
                },
                h3: (allProps) => {
                  const { node: _Node, ...props } = allProps;
                  return <h3 className="text-md font-bold text-white mb-1" {...props} />;
                },
              }}
            >
              {aiAnalysis.answer}
            </ReactMarkdown>
          )}
        </div>
      </div>

      {/* === Context & Insights === */}
      {!isThinking && aiAnalysis && (
        <>
          {/* Key Insights */}
          <div className="mb-4 sm:mb-6">
            <div className="flex items-center gap-2 mb-2 sm:mb-3">
              <span className="text-purple-400 text-base sm:text-lg">💡</span>
              <h3 className="text-base sm:text-lg font-semibold text-white">Analisis Mendalam</h3>
            </div>
            <div className="space-y-1.5 sm:space-y-2">
              {aiAnalysis.insights.map((insight, index) => (
                <div key={index} className="flex items-start gap-2 sm:gap-3 text-gray-200 text-xs sm:text-sm">
                  <span className="text-cyan-400 mt-0.5 sm:mt-1">•</span>
                  <div className="prose prose-invert prose-xs">
                    <ReactMarkdown>{insight}</ReactMarkdown>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Context & Quality */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-4 sm:mb-6">
            <div className="bg-gray-800/50 rounded-lg sm:rounded-xl p-3 sm:p-4 border border-white/10">
              <h4 className="text-cyan-400 text-xs sm:text-sm font-semibold mb-1.5 sm:mb-2">🎭 Konteks Pembahasan</h4>
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {aiAnalysis.context.map((ctx, i) => (
                  <span key={i} className="text-[10px] sm:text-xs bg-cyan-500/20 text-cyan-300 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-full">
                    {ctx}
                  </span>
                ))}
              </div>
              <p className="text-gray-400 text-[10px] sm:text-xs mt-1.5 sm:mt-2">Nada: {aiAnalysis.tone}</p>
            </div>

            <div className="bg-gray-800/50 rounded-lg sm:rounded-xl p-3 sm:p-4 border border-white/10">
              <h4 className="text-green-400 text-xs sm:text-sm font-semibold mb-1.5 sm:mb-2">📊 Kualitas Konten</h4>
              <div className="space-y-0.5 sm:space-y-1 text-[10px] sm:text-xs text-gray-300">
                <p>• Kedalaman: {aiAnalysis.qualityMetrics.depth}</p>
                <p>• Aktualitas: {aiAnalysis.qualityMetrics.recency}</p>
                <p>• Keahlian: {aiAnalysis.qualityMetrics.expertise}</p>
              </div>
            </div>
          </div>

          {/* Keywords & Topics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-4 sm:mb-6">
            <div>
              <h4 className="text-xs sm:text-sm text-gray-400 mb-1.5 sm:mb-2">🔑 Kata Kunci Utama</h4>
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {aiAnalysis.topKeywords.map((word, i) => (
                  <button
                    key={i}
                    onClick={() => handleSearchClick(word)}
                    className="text-[10px] sm:text-xs bg-fuchsia-400/10 border border-fuchsia-400/30 text-fuchsia-300 
                    px-2 sm:px-3 py-0.5 sm:py-1 rounded-full hover:bg-fuchsia-400/20 hover:border-fuchsia-400/50 transition"
                  >
                    {word}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-xs sm:text-sm text-gray-400 mb-1.5 sm:mb-2">🏷️ Topik Terkait</h4>
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {aiAnalysis.popularLabels.map((label, i) => (
                  <button
                    key={i}
                    onClick={() => handleSearchClick(label)}
                    className="text-[10px] sm:text-xs bg-cyan-400/10 border border-cyan-400/30 text-cyan-300 
                    px-2 sm:px-3 py-0.5 sm:py-1 rounded-full hover:bg-cyan-400/20 hover:border-cyan-400/50 transition"
                  >
                    #{label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Recommended Articles */}
          {aiAnalysis.topRelatedArticles.length > 0 && (
            <div className="border-t border-white/10 pt-3 sm:pt-4">
              <div className="flex items-center gap-2 mb-2 sm:mb-3">
                <span className="text-yellow-400 text-base sm:text-lg">📚</span>
                <h4 className="text-base sm:text-lg font-semibold text-white">Artikel Rekomendasi</h4>
              </div>
              <div className="space-y-2 sm:space-y-3">
                {aiAnalysis.topRelatedArticles.map((post) => (
                  <div
                    key={post.slug}
                    onClick={() => navigate(`/blog/${post.slug}`)}
                    className="flex items-center gap-2 sm:gap-3 p-2 sm:p-3 rounded-lg sm:rounded-xl bg-gray-800/30 border border-white/10 
                    hover:border-cyan-400/30 hover:bg-cyan-500/10 cursor-pointer transition-all group"
                  >
                    <img
                      src={post.thumbnail}
                      alt={post.title}
                      className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg object-cover"
                    />
                    <div className="flex-1 min-w-0">
                      <h5 className="text-white text-xs sm:text-sm font-medium truncate group-hover:text-cyan-300">
                        {post.title}
                      </h5>
                      <p className="text-gray-400 text-[10px] sm:text-xs">
                        oleh {post.author} • ⭐ {post.rating}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* === Actionable Quick Chips & Cross Navigation === */}
      {!isThinking && aiAnalysis?.relatedEntities && (
        <div className="bg-gray-900/60 border border-cyan-500/20 rounded-xl p-3 sm:p-4 my-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-400">
            <span>🚀</span>
            <span>Aksi Cepat & Eksplorasi Lanjutan:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {aiAnalysis.relatedEntities.projects.length > 0 && (
              <button
                onClick={() => navigate(`/projects?search=${encodeURIComponent(searchTerm)}`)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-400/30 text-xs font-medium transition-all"
              >
                <span>💻</span>
                <span>Lihat Proyek Terkait ({aiAnalysis.relatedEntities.projects.length})</span>
              </button>
            )}
            {aiAnalysis.relatedEntities.skills.length > 0 && (
              <button
                onClick={() => navigate(`/softskills`)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-400/30 text-xs font-medium transition-all"
              >
                <span>⚡</span>
                <span>Cek Skill Terkait ({aiAnalysis.relatedEntities.skills.length})</span>
              </button>
            )}
            {aiAnalysis.relatedEntities.certificates.length > 0 && (
              <button
                onClick={() => navigate(`/certificates`)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-400/30 text-xs font-medium transition-all"
              >
                <span>🎓</span>
                <span>Sertifikasi Terkait ({aiAnalysis.relatedEntities.certificates.length})</span>
              </button>
            )}
            {aiAnalysis.relatedEntities.testimonials.length > 0 && (
              <button
                onClick={() => navigate(`/testimoni`)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-400/30 text-xs font-medium transition-all"
              >
                <span>⭐</span>
                <span>Testimoni ({aiAnalysis.relatedEntities.testimonials.length})</span>
              </button>
            )}
            <button
              onClick={() => {
                const helpBtn = document.querySelector('[aria-label="Buka Menu Bantuan"]');
                if (helpBtn) helpBtn.click();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-400/30 text-xs font-medium transition-all"
            >
              <span>💬</span>
              <span>Tanya Lebih Lanjut di Live Chat</span>
            </button>
          </div>
        </div>
      )}

      {/* === AI Footer === */}
      <div className="border-t border-white/10 pt-3 sm:pt-4 mt-3 sm:mt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-gray-400 text-[10px] sm:text-xs">
        <p className="text-center sm:text-left">
          🤖 Analisis AI Multi-Context • Blog, Projects, Skills & Knowledge Base Terpadu
        </p>
        <span className="text-cyan-400/80 font-mono">Unified Intelligence</span>
      </div>

      {/* === Glowing Bottom Border === */}
      <div
        className="absolute bottom-0 left-0 right-0 h-0.5 sm:h-1
        bg-gradient-to-r from-purple-400 via-cyan-400 to-blue-500 opacity-60 blur-sm"
      />
    </div>
  );
}