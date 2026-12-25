import {
  FaGithub,
  FaLinkedin,
  FaInstagram,
  FaTiktok,
  FaThreads,
  FaXTwitter,
  FaYoutube,
  FaFacebookF,
  FaWhatsapp,
  FaTelegram,
  FaDiscord,
  FaGlobe,
  FaEnvelope,
} from 'react-icons/fa6';

const ICON_MAP = {
  github: FaGithub,
  linkedin: FaLinkedin,
  instagram: FaInstagram,
  tiktok: FaTiktok,
  threads: FaThreads,
  twitter: FaXTwitter,
  youtube: FaYoutube,
  facebook: FaFacebookF,
  whatsapp: FaWhatsapp,
  telegram: FaTelegram,
  discord: FaDiscord,
  email: FaEnvelope,
  website: FaGlobe,
};

export function getSocialIconComponent(platform) {
  const key = String(platform || '').toLowerCase().trim();
  return ICON_MAP[key] || FaGlobe;
}
