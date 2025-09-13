import React from 'react';
import { motion, Variants } from 'framer-motion';

interface SectionCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
}

const cardVariants: Variants = {
  offscreen: {
    y: 50,
    opacity: 0,
  },
  onscreen: {
    y: 0,
    opacity: 1,
    transition: {
      type: "spring",
      bounce: 0.4,
      duration: 0.8,
    },
  },
};

const SectionCard: React.FC<SectionCardProps> = ({ icon, title, description, children }) => {
  return (
    <motion.div
      initial="offscreen"
      whileInView="onscreen"
      viewport={{ once: true, amount: 0.1 }}
      variants={cardVariants}
      className="bg-white dark:bg-gray-800 p-6 sm:p-8 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-700 transform transition-all duration-300 hover:shadow-2xl hover:-translate-y-1"
    >
      <div className="flex flex-col sm:flex-row items-start gap-6">
        <div className="text-emerald-500 bg-emerald-100/50 dark:bg-emerald-900/50 p-3 rounded-lg">
          {icon}
        </div>
        <div className="flex-grow">
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">{title}</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-6">{description}</p>
        </div>
      </div>
      <div className="mt-2">
        {children}
      </div>
    </motion.div>
  );
};

export default SectionCard;