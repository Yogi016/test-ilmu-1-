import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import LoaderIcon from './icons/LoaderIcon';

interface LoadingOverlayProps {
  message: string | null;
}

const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ message }) => {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 bg-gray-900/50 dark:bg-gray-900/70 backdrop-blur-sm flex flex-col items-center justify-center z-[9999]"
          aria-live="assertive"
          aria-atomic="true"
        >
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            className="flex flex-col items-center justify-center text-center px-4"
          >
            <LoaderIcon className="w-24 h-24" />
            <p className="mt-4 text-xl font-semibold text-white">{message}</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default LoadingOverlay;