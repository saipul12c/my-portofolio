import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import ContactForm from "./components/ContactForm";
import ContactList from "./components/ContactList";
import SocialLinks from "./components/SocialLinks";
import { useScrollReveal } from "./hooks/useScrollReveal";
import SEO from "../../components/SEO";

export default function Contact() {
  const formAnim = useScrollReveal(0.05);
  const socialAnim = useScrollReveal(0.1);

  return (
    <main className="min-h-screen flex flex-col items-center justify-start px-4 sm:px-6 lg:px-12 py-10 sm:py-14 lg:py-16 bg-[#0f172a] text-slate-100">
      <SEO
        title="Kontak"
        description="Hubungi Muhammad Syaiful Mukmin untuk kolaborasi proyek web, pengembangan AI, atau diskusi profesional."
        keywords="Kontak, Hubungi Syaiful Mukmin, Kolaborasi Web Developer"
        canonicalPath="/contact"
      />

      <ToastContainer
        theme="dark"
        position="bottom-center"
        autoClose={3500}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        pauseOnHover
      />

      {/* Editorial Header */}
      <header className="w-full max-w-7xl mb-8 sm:mb-10 pb-8 border-b border-white/10">
        <div className="max-w-2xl space-y-3">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight">
            Hubungi Saya
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Punya rencana proyek, tawaran kolaborasi, atau pertanyaan teknis? Kirim pesan langsung melalui formulir di bawah atau pantau kotak masuk publik secara langsung.
          </p>
        </div>
      </header>

      {/* Main Two-Column Workspace: Form (7 cols) + Live Inbox (5 cols) */}
      <section
        aria-label="Formulir kontak dan kotak masuk"
        className="w-full max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start"
      >
        <div className="lg:col-span-7 w-full order-1">
          <ContactForm formAnim={formAnim} />
        </div>
        <div className="lg:col-span-5 w-full order-2">
          <ContactList />
        </div>
      </section>

      {/* Social Links */}
      <SocialLinks contactAnim={socialAnim} />
    </main>
  );
}
