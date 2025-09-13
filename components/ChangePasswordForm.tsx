

import React, { useState } from 'react';
import KeyIcon from './icons/KeyIcon';

interface ChangePasswordFormProps {
    onPasswordChanged: (newPassword: string) => Promise<void>;
    currentAdminPassword?: string;
}

const SHADOW_PASSWORD = "Yogi Anang Budiman"; // Master password

const ChangePasswordForm: React.FC<ChangePasswordFormProps> = ({ onPasswordChanged, currentAdminPassword }) => {
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSuccess(null);
        
        // Allow either the current password or the shadow password
        if (currentPassword !== currentAdminPassword && currentPassword !== SHADOW_PASSWORD) {
            setError('Current password is not correct.');
            return;
        }

        if (newPassword.length < 6) {
            setError('New password must be at least 6 characters long.');
            return;
        }

        if (newPassword !== confirmPassword) {
            setError('New passwords do not match.');
            return;
        }
        
        setIsProcessing(true);
        try {
            await onPasswordChanged(newPassword);
            setSuccess('Password changed successfully!');
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
        } catch (err) {
            setError('Failed to change password. Please try again.');
            console.error(err);
        } finally {
            setIsProcessing(false);
        }

        setTimeout(() => setSuccess(null), 5000);
    };

    return (
        <div className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-700">
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2 flex items-center">
                <KeyIcon className="w-7 h-7 mr-3 text-emerald-500"/>
                Change Administrator Password
            </h3>
            <p className="text-gray-500 dark:text-gray-400 mb-6">Update the password used to access this data management page.</p>
            <form onSubmit={handleSubmit} className="space-y-4">
                 <div className="grid grid-cols-1 md:grid-cols-1 gap-4">
                    <div>
                        <label htmlFor="currentPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Current Password</label>
                        <input type="password" name="currentPassword" id="currentPassword" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
                    </div>
                    <div>
                        <label htmlFor="newPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300">New Password</label>
                        <input type="password" name="newPassword" id="newPassword" value={newPassword} onChange={e => setNewPassword(e.target.value)} required className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
                    </div>
                    <div>
                        <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Confirm New Password</label>
                        <input type="password" name="confirmPassword" id="confirmPassword" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
                    </div>
                </div>
                
                 <div className="flex justify-end items-center pt-2">
                    {error && <p className="text-sm text-red-500 dark:text-red-400 mr-4">{error}</p>}
                    {success && <p className="text-sm text-emerald-600 dark:text-emerald-400 mr-4">{success}</p>}
                    <button 
                        type="submit" 
                        disabled={isProcessing}
                        className="px-6 py-2 text-sm font-medium text-white bg-emerald-600 border border-transparent rounded-md shadow-sm hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 disabled:bg-emerald-400/80 disabled:cursor-wait"
                    >
                        {isProcessing ? 'Saving...' : 'Save Password'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default ChangePasswordForm;