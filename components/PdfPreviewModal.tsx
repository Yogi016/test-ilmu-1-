import React, { useRef } from 'react';
import { motion, AnimatePresence, Variants } from 'framer-motion';

interface PdfPreviewModalProps {
  isOpen: boolean;
  url: string | null;
  onClose: () => void;
}

const backdropVariants: Variants = {
  visible: { opacity: 1 },
  hidden: { opacity: 0 },
};

const modalVariants: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.9,
  },
  visible: {
    opacity: 1,
    scale: 1,
    transition: {
      type: "spring",
      stiffness: 260,
      damping: 25,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.9,
  },
};

const PdfPreviewModal: React.FC<PdfPreviewModalProps> = ({ isOpen, url, onClose }) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const handleClose = () => {
    if (iframeRef.current) {
      iframeRef.current.src = 'about:blank';
    }
    setTimeout(() => {
      onClose();
    }, 150);
  };

  return (
    <AnimatePresence>
      {isOpen && url && (
        <motion.div 
          className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-[5000]" 
          onClick={handleClose}
          variants={backdropVariants}
          initial="hidden"
          animate="visible"
          exit="hidden"
          aria-modal="true"
          role="dialog"
        >
          <motion.div 
            className="bg-white dark:bg-gray-800 rounded-lg shadow-2xl w-[90vw] h-[90vh] max-w-6xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            variants={modalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <div className="flex justify-between items-center p-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Document Preview</h2>
              <button 
                onClick={handleClose}
                className="p-2 rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                aria-label="Close document preview"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="flex-grow">
              <iframe 
                ref={iframeRef}
                src={url} 
                className="w-full h-full border-0" 
                title="PDF Preview"
                allow="fullscreen"
              ></iframe>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default PdfPreviewModal;