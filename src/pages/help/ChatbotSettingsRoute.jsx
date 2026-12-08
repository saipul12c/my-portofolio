import { useParams, useNavigate } from "react-router-dom";
import { ChatbotSettings } from "../../components/helpbutton/chat/components/ChatbotSettings";
import SEO from "../../components/SEO";

const TAB_MAP = {
  general: 'umum',
  appearance: 'umum',
  umum: 'umum',
  ai: 'ai',
  data: 'ai',
  behavior: 'ai',
  file: 'privacy',
  files: 'privacy',
  performance: 'umum',
  perform: 'umum',
  privacy: 'privacy',
  storage: 'privacy',
  shortcuts: 'shortcuts',
  advanced: 'shortcuts'
};

export default function ChatbotSettingsRoute() {
  const { tabId } = useParams();
  const navigate = useNavigate();

  const handleClose = () => {
    // Navigate back to where we came from, or to AI Docs as a fallback
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/help/docs/ai", { replace: true });
    }
  };

  const initialTab = tabId ? (TAB_MAP[tabId] || 'umum') : 'umum';

  return (
    <div className="fixed bottom-24 right-80 z-[10000]">
      <SEO title="Pengaturan SaipulAI" noindex={true} />
      <ChatbotSettings 
        onClose={handleClose} 
        initialTab={initialTab}
      />
    </div>
  );
}
