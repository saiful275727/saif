import React, { useState } from 'react';
import { BUNDLED_ASSETS } from '../data/assets';

interface ProductVisualProps {
  imageUrl: string;
  alt: string;
  className?: string;
}

function StudioPlate({ plateKey, alt }: { plateKey: string; alt: string }) {
  switch (plateKey) {
    case 'notebook':
      return (
        <div
          role="img"
          aria-label={alt}
          className="relative flex h-full w-full items-center justify-center bg-[#ECECE7]"
        >
          <svg
            viewBox="0 0 320 240"
            className="h-full w-full max-w-[340px]"
            aria-hidden="true"
          >
            <ellipse cx="164" cy="196" rx="76" ry="10" fill="#141414" opacity="0.08" />
            <g transform="translate(96, 38)">
              <rect x="6" y="4" width="122" height="156" rx="4" fill="#D5D2C9" />
              <rect x="0" y="0" width="122" height="156" rx="3" fill="#DED9CE" stroke="#C6C1B5" strokeWidth="1" />
              <rect x="0" y="0" width="18" height="156" rx="2" fill="#2A2B28" />
              <line x1="18" y1="0" x2="18" y2="156" stroke="#181917" strokeWidth="1" />
              <rect x="44" y="34" width="54" height="32" rx="1" fill="#F6F6F3" opacity="0.82" />
              <line x1="52" y1="45" x2="90" y2="45" stroke="#8C8980" strokeWidth="1.5" />
              <line x1="52" y1="53" x2="78" y2="53" stroke="#B5B1A7" strokeWidth="1.5" />
              <rect x="86" y="156" width="8" height="12" fill="#14453D" />
              <polygon points="86,168 90,164 94,168" fill="#ECECE7" />
            </g>
          </svg>
        </div>
      );

    case 'wallet':
      return (
        <div
          role="img"
          aria-label={alt}
          className="relative flex h-full w-full items-center justify-center bg-[#E9EAE6]"
        >
          <svg
            viewBox="0 0 320 240"
            className="h-full w-full max-w-[340px]"
            aria-hidden="true"
          >
            <ellipse cx="160" cy="186" rx="88" ry="11" fill="#141414" opacity="0.09" />
            <g transform="translate(74, 62)">
              <rect x="8" y="-10" width="156" height="90" rx="6" fill="#F7F7F5" stroke="#D1D1CC" />
              <rect x="18" y="-18" width="136" height="80" rx="6" fill="#14453D" opacity="0.88" />
              <rect x="0" y="6" width="172" height="106" rx="8" fill="#292421" />
              <rect x="7" y="13" width="158" height="92" rx="5" fill="none" stroke="#4D453F" strokeWidth="1" strokeDasharray="3 3" />
              <path d="M0 44 C56 54, 116 54, 172 44" fill="none" stroke="#3E3732" strokeWidth="1.5" />
              <line x1="12" y1="98" x2="160" y2="98" stroke="#1E1A17" strokeWidth="1" opacity="0.6" />
            </g>
          </svg>
        </div>
      );

    case 'lamp':
      return (
        <div
          role="img"
          aria-label={alt}
          className="relative flex h-full w-full items-center justify-center bg-[#ECEEEB]"
        >
          <svg
            viewBox="0 0 320 240"
            className="h-full w-full max-w-[340px]"
            aria-hidden="true"
          >
            <ellipse cx="152" cy="196" rx="70" ry="9" fill="#141414" opacity="0.09" />
            <polygon points="184,96 238,194 128,194" fill="#F4EBD0" opacity="0.45" />
            <rect x="92" y="182" width="96" height="12" rx="6" fill="#14453D" />
            <circle cx="154" cy="188" r="3" fill="#C4A86D" />
            <line x1="112" y1="182" x2="122" y2="62" stroke="#14453D" strokeWidth="6" strokeLinecap="round" />
            <line x1="122" y1="62" x2="188" y2="76" stroke="#14453D" strokeWidth="5" strokeLinecap="round" />
            <circle cx="122" cy="62" r="5" fill="#C4A86D" />
            <path d="M164 82 C168 62, 204 62, 210 92 Z" fill="#14453D" />
            <line x1="164" y1="84" x2="210" y2="94" stroke="#E8E4D9" strokeWidth="2.5" />
          </svg>
        </div>
      );

    case 'flask':
      return (
        <div
          role="img"
          aria-label={alt}
          className="relative flex h-full w-full items-center justify-center bg-[#EAEBE8]"
        >
          <svg
            viewBox="0 0 320 240"
            className="h-full w-full max-w-[340px]"
            aria-hidden="true"
          >
            <ellipse cx="160" cy="198" rx="44" ry="8" fill="#141414" opacity="0.1" />
            <rect x="138" y="34" width="44" height="22" rx="4" fill="#9A9EA0" />
            <rect x="138" y="42" width="44" height="4" fill="#7C8082" opacity="0.6" />
            <path d="M134 56 L186 56 L192 78 L192 190 C192 195 188 198 182 198 L138 198 C132 198 128 195 128 190 L128 78 Z" fill="#3B4240" />
            <rect x="136" y="78" width="12" height="114" rx="4" fill="#525B58" opacity="0.35" />
            <line x1="128" y1="78" x2="192" y2="78" stroke="#2C3230" strokeWidth="1" />
          </svg>
        </div>
      );

    case 'frames':
      return (
        <div
          role="img"
          aria-label={alt}
          className="relative flex h-full w-full items-center justify-center bg-[#EEECE7]"
        >
          <svg
            viewBox="0 0 320 240"
            className="h-full w-full max-w-[340px]"
            aria-hidden="true"
          >
            <ellipse cx="160" cy="166" rx="108" ry="10" fill="#141414" opacity="0.08" />
            <path d="M58 106 L86 96" stroke="#1E1E1C" strokeWidth="5" strokeLinecap="round" opacity="0.65" />
            <path d="M262 106 L234 96" stroke="#1E1E1C" strokeWidth="5" strokeLinecap="round" opacity="0.65" />
            <rect x="58" y="92" width="84" height="62" rx="14" fill="#FFFFFF" fillOpacity="0.45" stroke="#1E1E1C" strokeWidth="8" />
            <rect x="178" y="92" width="84" height="62" rx="14" fill="#FFFFFF" fillOpacity="0.45" stroke="#1E1E1C" strokeWidth="8" />
            <path d="M142 114 C152 106, 168 106, 178 114" fill="none" stroke="#1E1E1C" strokeWidth="8" strokeLinecap="round" />
            <line x1="72" y1="104" x2="90" y2="122" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
            <line x1="192" y1="104" x2="210" y2="122" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
          </svg>
        </div>
      );

    default:
      return (
        <div
          role="img"
          aria-label={alt}
          className="flex h-full w-full flex-col items-center justify-center bg-[#ECECE7] p-6 text-center"
        >
          <span className="font-display text-xl text-[#3A3A36]">{alt}</span>
          <span className="mt-1 font-mono text-xs text-[#73736D]">Saif Atelier</span>
        </div>
      );
  }
}

export const ProductVisual: React.FC<ProductVisualProps> = ({
  imageUrl,
  alt,
  className = '',
}) => {
  const [hasError, setHasError] = useState(false);

  if (imageUrl.startsWith('plate:')) {
    const plateKey = imageUrl.replace('plate:', '').trim();
    return (
      <div className={`overflow-hidden ${className}`}>
        <StudioPlate plateKey={plateKey} alt={alt} />
      </div>
    );
  }

  const resolvedUrl = BUNDLED_ASSETS[imageUrl] ?? imageUrl;

  if (!resolvedUrl || hasError) {
    return (
      <div className={`overflow-hidden ${className}`}>
        <StudioPlate plateKey="default" alt={alt} />
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-[#ECECE7] ${className}`}>
      <img
        src={resolvedUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setHasError(true)}
        className="h-full w-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
};
