import { motion } from "framer-motion";
import { useState, useRef, useEffect, memo } from "react";
import { toast } from "react-toastify";
import {
  Loader2,
  Mail,
  User,
  MessageSquare,
  Send,
  Shield,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShieldAlert,
} from "lucide-react";
import { verifyEmail } from "../utils/emailValidator";
import { checkRateLimit, recordSubmission, getRateLimitStatus } from "../utils/rateLimit";
import { formatDateForSheetDB } from "../utils/formatDate";
import { executeRecaptcha, loadRecaptchaScript, validateRecaptchaTokenFormat } from "../utils/recaptcha";
import { useRecaptcha } from "../../../context/useRecaptcha";
import { useMaintenance } from "../../../context/useMaintenance";

const ContactForm = memo(({ formAnim }) => {
  const [formData, setFormData] = useState({ 
    name: "", 
    email: "", 
    message: "" 
  });
  const [loading, setLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [emailValidation, setEmailValidation] = useState(null);
  const [rateLimitStatus, setRateLimitStatus] = useState(null);
  const [recaptchaLoaded, setRecaptchaLoaded] = useState(false);
  const [recaptchaToken, setRecaptchaToken] = useState(null);
  const [recaptchaVerifying, setRecaptchaVerifying] = useState(false);
  
  const typingTimeoutRef = useRef(null);
  const validationTimeoutRef = useRef(null);
  const { showRecaptcha, hideRecaptcha } = useRecaptcha();
  const { config: maintenanceConfig } = useMaintenance();
  const isFormReadOnly = Boolean(maintenanceConfig?.readOnlyControls?.contactFormDisabled);

  const charCount = formData.message.length;

  const SERVICE_ID = import.meta.env.VITE_EMAILJS_SERVICE_ID;
  const TEMPLATE_ID = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
  const PUBLIC_KEY = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;
  const CONTACT_API_URL = '/api/contact';
  const RECAPTCHA_SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY;

  // Function to save contact via server-side proxy (/api/contact)
  const saveToSheetDB = async (contactData, tokenOverride) => {
    try {
      const response = await fetch(CONTACT_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: contactData.name,
          email: contactData.email,
          message: contactData.message,
          date: formatDateForSheetDB(),
          timestamp: new Date().toISOString(),
          recaptcha_token: tokenOverride ?? recaptchaToken ?? '',
        })
      });

      return response.ok;
    } catch (error) {
      console.error('❌ Error menyimpan data:', error);
      return false;
    }
  };

  // Check rate limit status on mount and periodically
  useEffect(() => {
    setRateLimitStatus(getRateLimitStatus());
    showRecaptcha();
    
    // Load reCAPTCHA script on component mount
    const loadRecaptcha = async () => {
      if (!RECAPTCHA_SITE_KEY) {
        setRecaptchaLoaded(true);
        return;
      }

      try {
        await loadRecaptchaScript(RECAPTCHA_SITE_KEY);
        setRecaptchaLoaded(true);
      } catch {
        setRecaptchaLoaded(true);
      }
    };
    
    loadRecaptcha();
    
    // Update rate limit status every 30 seconds
    const interval = setInterval(() => {
      setRateLimitStatus(getRateLimitStatus());
    }, 30000);
    
    return () => {
      clearInterval(interval);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (validationTimeoutRef.current) clearTimeout(validationTimeoutRef.current);
      hideRecaptcha();
    };
  }, [showRecaptcha, hideRecaptcha, RECAPTCHA_SITE_KEY]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    
    if (name === 'message') {
      setIsTyping(true);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => setIsTyping(false), 800);
    }
    
    // Validate email with slight debounce to avoid heavy regex on every keystroke
    if (name === 'email') {
      if (validationTimeoutRef.current) clearTimeout(validationTimeoutRef.current);
      
      if (value) {
        validationTimeoutRef.current = setTimeout(() => {
          setEmailValidation(verifyEmail(value));
        }, 300);
      } else {
        setEmailValidation(null);
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isFormReadOnly) {
      toast.info("Formulir kontak sedang dalam mode baca-saja (maintenance).", {
        position: "bottom-center",
      });
      return;
    }

    // Check rate limit first
    const rateLimitCheck = checkRateLimit();
    if (!rateLimitCheck.allowed) {
      toast.error(rateLimitCheck.message, {
        position: "bottom-center",
        autoClose: 5000,
        icon: <ShieldAlert />
      });
      return;
    }
    
    // Validate email thoroughly
    if (!emailValidation || !emailValidation.isValid) {
      toast.error("Email tidak valid! Silakan periksa kembali alamat email Anda.", {
        position: "bottom-center"
      });
      return;
    }
    
    if (emailValidation.isSpam) {
      toast.error("Email disposable/temporary tidak diperbolehkan!", {
        position: "bottom-center"
      });
      return;
    }
    
    setLoading(true);

    try {
      let token = null;
      let recaptchaSuccess = false;

      // Execute reCAPTCHA v3 if site key is configured and script is loaded
      if (RECAPTCHA_SITE_KEY && recaptchaLoaded) {
        setRecaptchaVerifying(true);
        try {
          token = await executeRecaptcha('submit_contact_form');
          if (validateRecaptchaTokenFormat(token)) {
            recaptchaSuccess = true;
            setRecaptchaToken(token);
          }
        } catch {
          // Continue without token if recaptcha fails
        } finally {
          setRecaptchaVerifying(false);
        }
      }

      // 🚀 Performance optimization: Dynamically import emailjs only when submitting
      const emailjsModule = await import("emailjs-com");
      const emailjs = emailjsModule.default || emailjsModule;

      // Send email
      await emailjs.send(
        SERVICE_ID,
        TEMPLATE_ID,
        {
          from_name: formData.name,
          from_email: formData.email,
          message: formData.message,
          recaptcha_token: token || '',
          recaptcha_success: recaptchaSuccess,
          timestamp: new Date().toISOString(),
        },
        PUBLIC_KEY
      );

      // Save data to SheetDB (token dikirim eksplisit: state React bisa belum
      // ter-update pada render yang sama dengan executeRecaptcha di atas)
      await saveToSheetDB(formData, token);

      toast.success(
        <div className="flex items-center gap-2">
          <CheckCircle2 className="text-green-500" size={18} />
          <span>Pesan berhasil dikirim! 🎉</span>
        </div>,
        {
          position: "bottom-center",
          autoClose: 4000,
        }
      );

      // Record submission for rate limiting
      recordSubmission({
        email: formData.email,
        name: formData.name,
        recaptcha_success: recaptchaSuccess,
        timestamp: Date.now()
      });
      
      setRateLimitStatus(getRateLimitStatus());

      // Reset form
      setFormData({ name: "", email: "", message: "" });
      setEmailValidation(null);
      setRecaptchaToken(null);
    } catch (error) {
      console.error("Form submission error:", error);
      toast.error(
        <div className="flex items-center gap-2">
          <AlertCircle className="text-red-500" size={18} />
          <span>Ups 😢, gagal mengirim pesan! Silakan coba lagi.</span>
        </div>,
        {
          position: "bottom-center",
        }
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.form
      {...formAnim}
      onSubmit={handleSubmit}
      className="bg-[#131c31] border border-white/10 rounded-2xl p-5 sm:p-7 w-full space-y-5"
    >
      <div className="pb-4 border-b border-white/10">
        <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
          Kirim Pesan Langsung
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          Isi formulir di bawah ini. Pesan Anda akan diteruskan ke kotak masuk dan email saya.
        </p>
      </div>

      {isFormReadOnly && (
        <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs flex items-start gap-2.5">
          <Clock size={16} className="shrink-0 mt-0.5 text-amber-300" aria-hidden="true" />
          <div>
            <p className="font-bold text-amber-100">Formulir Kontak Sementara Dinonaktifkan</p>
            <p className="text-amber-200/80 mt-0.5">
              Pengiriman pesan baru sedang dalam pemeliharaan (Mode Read-Only). Anda masih dapat menghubungi melalui kanal komunikasi di bawah.
            </p>
          </div>
        </div>
      )}

      {[
        {
          id: "contact-name",
          label: "Nama Lengkap",
          name: "name",
          type: "text",
          icon: <User size={17} aria-hidden="true" />,
          placeholder: "Nama lengkap Anda",
          autoComplete: "name",
        },
        {
          id: "contact-email",
          label: "Alamat Email",
          name: "email",
          type: "email",
          icon: <Mail size={17} aria-hidden="true" />,
          placeholder: "email@domain.com",
          autoComplete: "email",
          inputMode: "email",
        },
      ].map((field) => (
        <div key={field.name} className="space-y-1.5">
          <label
            htmlFor={field.id}
            className="block text-xs sm:text-sm font-semibold text-slate-200"
          >
            {field.label}
          </label>
          <div className="flex items-center min-h-[44px] border border-white/10 rounded-xl px-3.5 py-2.5 bg-[#0f172a] focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-400/25 transition-colors">
            <span className="text-slate-400 mr-2.5 flex-shrink-0">{field.icon}</span>
            <input
              id={field.id}
              type={field.type}
              name={field.name}
              placeholder={field.placeholder}
              value={formData[field.name]}
              onChange={handleChange}
              autoComplete={field.autoComplete}
              inputMode={field.inputMode}
              required
              className="w-full bg-transparent outline-none text-sm text-white placeholder-slate-500"
            />
          </div>

          {field.name === "email" && emailValidation && formData.email && (
            <div
              className={`mt-1 text-xs flex items-center gap-1.5 ${
                emailValidation.isSpam
                  ? "text-red-400"
                  : emailValidation.isTrusted
                  ? "text-emerald-400"
                  : emailValidation.isCorporate
                  ? "text-cyan-300"
                  : "text-amber-400"
              }`}
            >
              {emailValidation.isSpam ? (
                <>
                  <ShieldAlert size={13} className="shrink-0" aria-hidden="true" />
                  <span>Email disposable/spam tidak diperbolehkan</span>
                </>
              ) : emailValidation.isTrusted ? (
                <>
                  <CheckCircle2 size={13} className="shrink-0" aria-hidden="true" />
                  <span>Email terverifikasi dan aman</span>
                </>
              ) : emailValidation.isCorporate ? (
                <>
                  <CheckCircle2 size={13} className="shrink-0" aria-hidden="true" />
                  <span>Email korporat valid</span>
                </>
              ) : (
                <>
                  <AlertCircle size={13} className="shrink-0" aria-hidden="true" />
                  <span>Format email valid, belum terverifikasi</span>
                </>
              )}
            </div>
          )}
        </div>
      ))}

      {/* Message Field */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="contact-message"
            className="block text-xs sm:text-sm font-semibold text-slate-200"
          >
            Pesan Anda
          </label>
          <span
            className={`text-xs font-medium ${
              charCount >= 480 ? "text-amber-400" : "text-slate-400"
            }`}
          >
            {charCount}/500
          </span>
        </div>
        <div className="flex items-start border border-white/10 rounded-xl px-3.5 py-3 bg-[#0f172a] focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-400/25 transition-colors">
          <MessageSquare
            className="text-slate-400 mt-0.5 mr-2.5 flex-shrink-0"
            size={17}
            aria-hidden="true"
          />
          <div className="flex-1">
            <textarea
              id="contact-message"
              name="message"
              placeholder="Tuliskan detail proyek, kebutuhan, atau pertanyaan Anda..."
              value={formData.message}
              onChange={handleChange}
              required
              rows={5}
              maxLength={500}
              className="w-full bg-transparent outline-none resize-y min-h-[112px] text-sm text-white placeholder-slate-500 leading-relaxed"
            />
            {isTyping && (
              <div className="mt-1 text-xs text-cyan-400">Sedang mengetik...</div>
            )}
          </div>
        </div>
      </div>

      {/* Security & Rate Limit Status */}
      {(rateLimitStatus || RECAPTCHA_SITE_KEY) && (
        <div
          className={`p-3 rounded-xl border text-xs space-y-1.5 ${
            rateLimitStatus?.blocked
              ? "bg-red-950/30 border-red-800/50"
              : "bg-[#0f172a] border-white/10"
          }`}
        >
          {rateLimitStatus && (
            <div
              className={`flex items-center gap-2 font-medium ${
                rateLimitStatus.blocked ? "text-red-400" : "text-slate-300"
              }`}
            >
              {rateLimitStatus.blocked ? (
                <ShieldAlert size={14} aria-hidden="true" />
              ) : (
                <Clock size={14} className="text-cyan-400 shrink-0" aria-hidden="true" />
              )}
              <span>
                {rateLimitStatus.message ||
                  `Batas kirim: ${rateLimitStatus.remaining.minute}/menit, ${rateLimitStatus.remaining.hour}/jam`}
              </span>
            </div>
          )}

          {RECAPTCHA_SITE_KEY && (
            <div className="flex items-center gap-2 font-medium border-t border-white/10 pt-1.5">
              {recaptchaVerifying ? (
                <>
                  <Loader2 size={14} className="animate-spin text-cyan-400" aria-hidden="true" />
                  <span className="text-cyan-300">Memverifikasi keamanan...</span>
                </>
              ) : recaptchaToken ? (
                <>
                  <CheckCircle2 size={14} className="text-emerald-400" aria-hidden="true" />
                  <span className="text-emerald-400">Keamanan terverifikasi</span>
                </>
              ) : (
                <>
                  <Shield size={14} className="text-cyan-400 shrink-0" aria-hidden="true" />
                  <span className="text-slate-300">
                    {recaptchaLoaded
                      ? "Dilindungi anti-spam reCAPTCHA"
                      : "Memuat proteksi keamanan..."}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Submit Button */}
      <button
        type="submit"
        disabled={
          isFormReadOnly ||
          loading ||
          (rateLimitStatus && rateLimitStatus.blocked) ||
          (RECAPTCHA_SITE_KEY && !recaptchaLoaded)
        }
        className="w-full min-h-[44px] py-3 px-5 rounded-xl font-semibold text-sm sm:text-base text-slate-950 bg-cyan-500 hover:bg-cyan-400 active:bg-cyan-600 transition-colors flex justify-center items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#131c31]"
      >
        {loading ? (
          <>
            <Loader2 className="animate-spin" size={18} aria-hidden="true" />
            <span>Mengirim Pesan...</span>
          </>
        ) : (
          <>
            <Send size={17} aria-hidden="true" />
            <span>Kirim Pesan</span>
          </>
        )}
      </button>

      {/* Privacy Note */}
      <p className="text-xs text-slate-400 flex items-center gap-2 pt-1">
        <Shield size={14} className="text-cyan-400 shrink-0" aria-hidden="true" />
        <span>Data email Anda hanya digunakan untuk membalas pesan yang dikirim.</span>
      </p>
    </motion.form>
  );
});

ContactForm.displayName = "ContactForm";

export default ContactForm;
