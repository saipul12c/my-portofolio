import React from 'react';
import { Copy, Check, Mail, Phone, MapPin } from 'lucide-react';
import { useSocialMedia } from '../../../../context/useSocialMedia';
import SocialIcon from '../../../../components/social/SocialIcon';

const ContactInfo = ({ isCopied, copyEmail }) => {
  const { getLinkByPlatform } = useSocialMedia();
  const emailLink = getLinkByPlatform('email');
  const whatsappLink = getLinkByPlatform('whatsapp');
  const githubLink = getLinkByPlatform('github');

  const emailDisplay = emailLink?.username || 'uju355@gmail.com';
  const phoneDisplay = whatsappLink?.username || '+62 812-3456-7890';
  const githubUrl = githubLink?.url || 'https://github.com/saipul12c';
  const githubDisplay = githubUrl.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');

  return (
    <div className="flex flex-wrap gap-3 justify-center lg:justify-start">
      <button
        type="button"
        onClick={copyEmail}
        className="flex items-center gap-2 bg-slate-800/70 px-4 py-2 rounded-lg border border-blue-900/40 hover:border-cyan-400/50 transition-colors group cursor-pointer"
        title="Salin alamat email"
      >
        <Mail className="w-4 h-4 text-cyan-400" />
        <span className="text-gray-200 text-sm">{emailDisplay}</span>
        {isCopied ? (
          <Check className="w-3.5 h-3.5 text-emerald-400" />
        ) : (
          <Copy className="w-3.5 h-3.5 text-gray-400 group-hover:text-cyan-400 transition-colors" />
        )}
      </button>
      <div className="flex items-center gap-2 bg-slate-800/70 px-4 py-2 rounded-lg border border-blue-900/40">
        <Phone className="w-4 h-4 text-cyan-400" />
        <span className="text-gray-200 text-sm">{phoneDisplay}</span>
      </div>
      <div className="flex items-center gap-2 bg-slate-800/70 px-4 py-2 rounded-lg border border-blue-900/40">
        <MapPin className="w-4 h-4 text-cyan-400" />
        <span className="text-gray-200 text-sm">Jakarta, Indonesia</span>
      </div>
      {githubLink?.url !== '' && (
        <a
          href={githubUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 bg-slate-800/70 px-4 py-2 rounded-lg border border-blue-900/40 hover:border-cyan-400/50 transition-colors text-gray-200 hover:text-cyan-300 text-sm"
        >
          <SocialIcon platform="github" className="w-4 h-4 text-cyan-400" />
          <span>{githubDisplay}</span>
        </a>
      )}
    </div>
  );
};

export default ContactInfo;