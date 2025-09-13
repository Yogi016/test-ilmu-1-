import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import ExclamationTriangleIcon from './icons/ExclamationTriangleIcon';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (password: string) => void;
  title: string;
  children: React.ReactNode;
  confirmationWord: string;
  error: string | null;
}

const backdropVariants: Variants = {
  visible: { opacity: 1 },
  hidden: { opacity: 0 },
};

const modalVariants: Variants = {
  hidden: {
    y: "-50px",
    opacity: 0,
    scale: 0.95,
  },
  visible: {
    y: "0",
    opacity: 1,
    scale: 1,
    transition: {
      type: "spring",
      stiffness: 260,
      damping: 25,
    },
  },
  exit: {
    y: "50px",
    opacity: 0,
    scale: 0.95,
  },
};

const ConfirmationModal: React.FC<ConfirmationModalProps> = ({ isOpen, onClose, onConfirm, title, children, confirmationWord, error }) => {
  const [password, setPassword] = useState('');
  const [typedConfirmation, setTypedConfirmation] = useState('');

  useEffect(() => {
    if (isOpen) {
        setPassword('');
        setTypedConfirmation('');
    }
  }, [isOpen]);
  
  const handleConfirmClick = () => {
    onConfirm(password);
  }

  const isConfirmationCorrect = typedConfirmation === confirmationWord;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          variants={backdropVariants}
          initial="hidden"
          animate="visible"
          exit="hidden"
          className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-[6000]"
          onClick={onClose}
        >
          <motion.div
            variants={modalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="bg-white dark:bg-gray-800 rounded-lg shadow-2xl w-full max-w-lg flex flex-col overflow-hidden m-4"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="flex justify-between items-center p-4 border-b border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/30">
              <h2 className="text-xl font-bold text-red-800 dark:text-red-300 flex items-center">
                <ExclamationTriangleIcon className="w-6 h-6 mr-3" />
                {title}
              </h2>
              <button
                onClick={onClose}
                className="p-2 rounded-full text-red-500 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500"
                aria-label="Close confirmation modal"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="p-6 space-y-4">
                <div className="text-sm text-gray-600 dark:text-gray-300">
                    {children}
                </div>
                <div>
                    <label htmlFor="confirmationText" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        To confirm, please type "<span className="font-bold">{confirmationWord}</span>" in the box below.
                    </label>
                    <input
                      type="text"
                      name="confirmationText"
                      id="confirmationText"
                      value={typedConfirmation}
                      onChange={(e) => setTypedConfirmation(e.target.value)}
                      autoComplete="off"
                      className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-red-500 focus:ring-red-500 sm:text-sm"
                    />
                </div>
              <div>
                <label htmlFor="passwordConfirm" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Admin Password</label>
                <input
                  type="password"
                  name="password"
                  id="passwordConfirm"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoFocus
                  className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-red-500 focus:ring-red-500 sm:text-sm"
                />
              </div>
              {error && <p className="text-sm text-red-500 dark:text-red-400 font-semibold">{error}</p>}
            </div>
            <div className="flex justify-end p-4 bg-gray-50 dark:bg-gray-900/50 border-t border-gray-200 dark:border-gray-700">
              <button type="button" onClick={onClose} className="mr-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 dark:bg-gray-600 dark:text-gray-200 dark:border-gray-500 dark:hover:bg-gray-500">
                Cancel
              </button>
              <button 
                type="button" 
                onClick={handleConfirmClick}
                disabled={!isConfirmationCorrect || !password}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-md shadow-sm hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:bg-gray-400 dark:disabled:bg-gray-500 disabled:cursor-not-allowed"
                >
                Confirm & Delete
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ConfirmationModal;