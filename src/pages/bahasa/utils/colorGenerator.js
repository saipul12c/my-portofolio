// Fungsi untuk generate warna konsisten dalam palet inti (Slate, Cyan, Blue, Purple)
const colorCache = new Map();

const colors = [
  { bg: "bg-cyan-500/15", text: "text-cyan-300", border: "border-cyan-500/30" },
  { bg: "bg-blue-500/15", text: "text-blue-300", border: "border-blue-500/30" },
  { bg: "bg-purple-500/15", text: "text-purple-300", border: "border-purple-500/30" },
  { bg: "bg-slate-700/60", text: "text-gray-200", border: "border-slate-500/40" },
];

export const generateColor = (str = "") => {
  if (colorCache.has(str)) {
    return colorCache.get(str);
  }
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const result = colors[Math.abs(hash) % colors.length];
  colorCache.set(str, result);
  return result;
};
