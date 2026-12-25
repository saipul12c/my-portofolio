import { getSocialIconComponent } from './socialIconMap';

export default function SocialIcon({ platform, className = 'w-5 h-5', ...props }) {
  const Icon = getSocialIconComponent(platform);
  return <Icon className={className} aria-hidden="true" {...props} />;
}
