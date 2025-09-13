import React, { useState, useEffect, useRef } from 'react';
import ThemeToggleButton from './ThemeToggleButton';
import LockIcon from './icons/LockIcon';
import LogoutIcon from './icons/LogoutIcon';
import SatelliteIcon from './icons/SatelliteIcon';
import HomeIcon from './icons/HomeIcon';
import ClipboardDocumentCheckIcon from './icons/ClipboardDocumentCheckIcon';
import FilePlusIcon from './icons/FilePlusIcon';
import CompassIcon from './icons/CompassIcon';
import { motion, AnimatePresence, Variants } from 'framer-motion';

interface HeaderProps {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  currentView: 'dashboard' | 'data' | 'analysis' | 'request' | 'map3d' | 'inventarisasi' | 'not-found';
  isAuthenticated: boolean;
  onManageDataClick: () => void;
  onLogout: () => void;
}

const mobileMenuDropdownVariants: Variants = {
  hidden: { opacity: 0, scale: 0.95, y: -10, transition: { duration: 0.1, ease: 'easeIn' } },
  visible: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.15, ease: 'easeOut' } },
};


const Header: React.FC<HeaderProps> = ({ theme, toggleTheme, currentView, isAuthenticated, onManageDataClick, onLogout }) => {
  const [scrolled, setScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // --- New Button Styles ---
  const baseButtonClasses = "px-4 py-2 rounded-full text-sm font-medium flex items-center justify-center transition-all duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-gray-900";

  // For Home, Analysis links
  const navLinkClasses = `${baseButtonClasses} text-gray-600 dark:text-gray-300 bg-transparent hover:bg-gray-100 dark:hover:bg-gray-700`;
  const navLinkActiveClasses = `bg-gray-100 dark:bg-gray-700`;

  // For Login/Manage Data
  const primaryActionClasses = `${baseButtonClasses} bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 focus:ring-emerald-500`;

  // For Logout
  const secondaryActionClasses = `${baseButtonClasses} bg-red-600 text-white shadow-sm hover:bg-red-700 focus:ring-red-500`;


  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Click outside handler to close the dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        isMobileMenuOpen &&
        menuRef.current && !menuRef.current.contains(event.target as Node) &&
        triggerRef.current && !triggerRef.current.contains(event.target as Node)
      ) {
        setIsMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isMobileMenuOpen]);
  
  const handleMobileLinkClick = (action: () => void) => {
    action();
    setIsMobileMenuOpen(false);
  }

  const MobileMenu = () => {
    const mobileLinkBase = "w-full text-left flex items-center px-4 py-3 text-base font-medium transition-colors rounded-md";
    const mobileNavLinkNormal = `${mobileLinkBase} text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700`;
    const mobileNavLinkActive = `${mobileLinkBase} bg-gray-100 dark:bg-gray-700 text-emerald-600 dark:text-emerald-300`;
    const mobilePrimaryAction = `${mobileLinkBase} bg-emerald-600 text-white hover:bg-emerald-700`;
    const mobileSecondaryAction = `${mobileLinkBase} bg-red-600 text-white hover:bg-red-700`;
    
    return (
        <motion.div
            ref={menuRef}
            variants={mobileMenuDropdownVariants}
            initial="hidden"
            animate="visible"
            exit="hidden"
            className="absolute top-full right-0 mt-2 w-64 origin-top-right bg-white/90 dark:bg-gray-800/90 backdrop-blur-md rounded-md shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none z-[100]"
            role="menu" aria-orientation="vertical"
        >
            <div className="p-2 space-y-1">
                <button onClick={() => handleMobileLinkClick(() => window.location.hash = 'dashboard')} className={`${currentView === 'dashboard' ? mobileNavLinkActive : mobileNavLinkNormal}`}>
                  <HomeIcon className="w-5 h-5 mr-3"/> Home
                </button>
                <button onClick={() => handleMobileLinkClick(() => window.location.hash = 'analysis')} className={`${currentView === 'analysis' ? mobileNavLinkActive : mobileNavLinkNormal}`}>
                  <SatelliteIcon className="w-5 h-5 mr-3"/> Analysis
                </button>
                <button onClick={() => handleMobileLinkClick(() => window.location.hash = 'map3d')} className={`${currentView === 'map3d' ? mobileNavLinkActive : mobileNavLinkNormal}`}>
                  <CompassIcon className="w-5 h-5 mr-3"/> 3D Map
                </button>
                <button onClick={() => handleMobileLinkClick(() => window.location.hash = 'inventarisasi')} className={`${currentView === 'inventarisasi' ? mobileNavLinkActive : mobileNavLinkNormal}`}>
                  <FilePlusIcon className="w-5 h-5 mr-3"/> Inventarisasi
                </button>
                <button onClick={() => handleMobileLinkClick(() => window.location.hash = 'request')} className={`${currentView === 'request' ? mobileNavLinkActive : mobileNavLinkNormal}`}>
                  <ClipboardDocumentCheckIcon className="w-5 h-5 mr-3"/> Request
                </button>
                <div className="border-t border-gray-200 dark:border-gray-700 !my-2" />
                <button onClick={() => handleMobileLinkClick(onManageDataClick)} className={mobilePrimaryAction}>
                  <LockIcon className="w-5 h-5 mr-3"/> {isAuthenticated ? 'Manage Data' : 'Login'}
                </button>
                {isAuthenticated && (
                  <button onClick={() => handleMobileLinkClick(onLogout)} className={mobileSecondaryAction}>
                    <LogoutIcon className="w-5 h-5 mr-3"/> Logout
                  </button>
                )}
            </div>
        </motion.div>
    );
  };


  return (
    <header
      className={`bg-white/80 dark:bg-gray-800/80 backdrop-blur-md sticky top-0 z-50 transition-all duration-300 ${scrolled ? 'shadow-lg' : 'shadow-sm'}`}
    >
      <div className="container mx-auto px-3 sm:px-6 lg:px-8" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 4px)' }}>
        <div className="flex items-center justify-between h-10 sm:h-12 md:h-16">
          <motion.div 
            whileHover={{ scale: 1.05 }}
            className="flex items-center cursor-pointer"
            onClick={() => window.location.hash = 'dashboard'}
          >
            {/* Pertamina Foundation logo: prefer PNG, fallback to SVG, then icon */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/pertamina-foundation-logo.png"
              srcSet="/pertamina-foundation-logo.png 1x, /pertamina-foundation-logo@2x.png 2x"
              alt="Pertamina Foundation"
              className="h-7 sm:h-8 w-auto select-none"
              draggable={false}
              onError={(e) => {
                const img = e.currentTarget as HTMLImageElement;
                // First fallback: try SVG once
                if (img.getAttribute('data-fallback') !== 'svg-tried') {
                  img.setAttribute('data-fallback', 'svg-tried');
                  img.src = '/pertamina-foundation-logo.svg';
                  img.removeAttribute('srcset');
                  return;
                }
                // Second fallback: previous globe icon
                const container = img.parentElement as HTMLElement | null;
                if (!container) return;
                const fallback = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                fallback.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
                fallback.setAttribute('viewBox', '0 0 24 24');
                fallback.setAttribute('fill', 'none');
                fallback.setAttribute('stroke', 'currentColor');
                fallback.setAttribute('stroke-width', '1.5');
                fallback.setAttribute('class', 'h-7 w-7 sm:h-8 sm:w-8 text-emerald-500');
                const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                path.setAttribute('stroke-linecap', 'round');
                path.setAttribute('stroke-linejoin', 'round');
                path.setAttribute('d', 'M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418');
                fallback.appendChild(path);
                container.replaceChild(fallback, img);
              }}
            />
            <div className="ml-3 min-w-0">
              {/* XS: short title; SM: short; MD+: full but single line */}
              <h1 className="block sm:block md:hidden text-base font-semibold text-gray-900 dark:text-white whitespace-nowrap">PF-Lestari</h1>
              <h1 className="hidden md:block text-xl font-bold text-gray-900 dark:text-white truncate max-w-[70vw]">
                PF-Lestari
              </h1>
            </div>
          </motion.div>
          <div className="flex items-center space-x-2">
            <nav className="hidden md:flex items-center space-x-2">
               <motion.button 
                 whileHover={{ y: -2 }}
                 whileTap={{ scale: 0.95 }}
                 onClick={() => window.location.hash = 'dashboard'} 
                 className={`${navLinkClasses} ${currentView === 'dashboard' ? navLinkActiveClasses : ''}`}>
                <HomeIcon className="w-5 h-5 mr-2"/>
                Home
              </motion.button>
              <motion.button 
                 whileHover={{ y: -2 }}
                 whileTap={{ scale: 0.95 }}
                 onClick={() => window.location.hash = 'analysis'} 
                 className={`${navLinkClasses} ${currentView === 'analysis' ? navLinkActiveClasses : ''}`}>
                  <SatelliteIcon className="w-5 h-5 mr-2" />
                Analysis
              </motion.button>
              <motion.button 
                 whileHover={{ y: -2 }}
                 whileTap={{ scale: 0.95 }}
                 onClick={() => window.location.hash = 'map3d'} 
                 className={`${navLinkClasses} ${currentView === 'map3d' ? navLinkActiveClasses : ''}`}>
                  <CompassIcon className="w-5 h-5 mr-2" />
                3D Map
              </motion.button>
              <motion.button 
                 whileHover={{ y: -2 }}
                 whileTap={{ scale: 0.95 }}
                 onClick={() => window.location.hash = 'inventarisasi'} 
                 className={`${navLinkClasses} ${currentView === 'inventarisasi' ? navLinkActiveClasses : ''}`}>
                  <FilePlusIcon className="w-5 h-5 mr-2" />
                Inventarisasi
              </motion.button>
              <motion.button 
                 whileHover={{ y: -2 }}
                 whileTap={{ scale: 0.95 }}
                 onClick={() => window.location.hash = 'request'} 
                 className={`${navLinkClasses} ${currentView === 'request' ? navLinkActiveClasses : ''}`}>
                  <ClipboardDocumentCheckIcon className="w-5 h-5 mr-2" />
                Request
              </motion.button>
              <motion.button
                 whileHover={{ scale: 1.05 }}
                 whileTap={{ scale: 0.95 }}
                 onClick={onManageDataClick} 
                 className={primaryActionClasses}>
                <LockIcon className="w-5 h-5 mr-2" />
                {isAuthenticated ? 'Manage Data' : 'Login'}
              </motion.button>
              {isAuthenticated && (
                 <motion.button
                   whileHover={{ scale: 1.05 }}
                   whileTap={{ scale: 0.95 }}
                   onClick={onLogout} 
                   className={secondaryActionClasses}>
                  <LogoutIcon className="w-5 h-5 mr-2" />
                  Logout
                </motion.button>
              )}
            </nav>
            <ThemeToggleButton theme={theme} toggleTheme={toggleTheme} />
            <div className="md:hidden relative">
                <button
                    ref={triggerRef}
                    onClick={() => setIsMobileMenuOpen(prev => !prev)}
                    className="p-2 rounded-md text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
                    aria-label="Open menu"
                    aria-haspopup="true"
                    aria-expanded={isMobileMenuOpen}
                >
                     <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-6 h-6">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                    </svg>
                </button>
                <AnimatePresence>
                    {isMobileMenuOpen && <MobileMenu />}
                </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
