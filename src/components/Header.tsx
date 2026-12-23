import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';

export type ActiveRoute = 'store' | 'admin';

interface HeaderProps {
  route: ActiveRoute;
  cartCount: number;
  onNavigate: (route: ActiveRoute, sectionId?: string) => void;
  onOpenCart: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  route,
  cartCount,
  onNavigate,
  onOpenCart,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLinkClick = (target: ActiveRoute, sectionId?: string) => {
    setMobileMenuOpen(false);
    onNavigate(target, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E2DC] bg-[#F6F6F3]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-8 px-5 sm:px-8">
        {/* Zone 1: Single-element display wordmark */}
        <button
          type="button"
          onClick={() => handleLinkClick('store')}
          className="font-display text-xl font-medium tracking-tight text-[#141414] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14453D]"
        >
          Saif Atelier
        </button>

        {/* Zone 2: 4 clean single-line navigation links */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-7 text-sm font-medium text-[#4A4A46] md:flex"
        >
          <button
            type="button"
            onClick={() => handleLinkClick('store', 'catalog')}
            className={`whitespace-nowrap shrink-0 border-b pb-0.5 transition-colors cursor-pointer ${
              route === 'store'
                ? 'border-transparent hover:border-[#141414] hover:text-[#141414]'
                : 'border-transparent hover:border-[#141414] hover:text-[#141414]'
            }`}
          >
            Shop
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('store', 'catalog')}
            className="whitespace-nowrap shrink-0 border-b border-transparent pb-0.5 transition-colors hover:border-[#141414] hover:text-[#141414] cursor-pointer"
          >
            Collections
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('store', 'story')}
            className="whitespace-nowrap shrink-0 border-b border-transparent pb-0.5 transition-colors hover:border-[#141414] hover:text-[#141414] cursor-pointer"
          >
            Our Story
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('admin')}
            className={`whitespace-nowrap shrink-0 border-b pb-0.5 transition-colors cursor-pointer ${
              route === 'admin'
                ? 'border-[#14453D] text-[#14453D]'
                : 'border-transparent hover:border-[#141414] hover:text-[#141414]'
            }`}
          >
            Admin Panel
          </button>
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex h-10 items-center gap-2 bg-[#14453D] px-4 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#0F352F] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14453D] focus-visible:ring-offset-2"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span className="tabular-nums">Bag ({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center border border-[#D8D8D2] text-[#141414] md:hidden cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <div className="border-t border-[#E2E2DC] bg-white px-5 py-4 md:hidden">
          <nav className="flex flex-col gap-3 text-sm font-medium text-[#2A2A26]">
            <button
              type="button"
              onClick={() => handleLinkClick('store', 'catalog')}
              className="py-2 text-left hover:text-[#14453D]"
            >
              Shop
            </button>
            <button
              type="button"
              onClick={() => handleLinkClick('store', 'catalog')}
              className="py-2 text-left hover:text-[#14453D]"
            >
              Collections
            </button>
            <button
              type="button"
              onClick={() => handleLinkClick('store', 'story')}
              className="py-2 text-left hover:text-[#14453D]"
            >
              Our Story
            </button>
            <button
              type="button"
              onClick={() => handleLinkClick('admin')}
              className="border-t border-[#ECECE6] pt-3 pb-1 text-left text-[#14453D]"
            >
              Admin Panel
            </button>
          </nav>
        </div>
      )}
    </header>
  );
};
