/**
 * Notification Service - Abstract notification logic
 * Supports multiple channels: push, sms
 */

const users = require('../data/users');

// Mock Push Notification Provider
const pushProvider = {
    send: async (userId, message) => {
        console.log(`[PUSH] Sending to user ${userId}: ${message}`);
        return { success: true, channel: 'push', userId, message, timestamp: new Date().toISOString() };
    }
};

// Mock SMS Provider (abstraction for Twilio, etc.)
const smsProvider = {
    send: async (phone, message) => {
        console.log(`[SMS] Sending to ${phone}: ${message}`);
        return { success: true, channel: 'sms', phone, message, timestamp: new Date().toISOString() };
    }
};

class NotificationService {
    constructor() {
        this.providers = {
            push: pushProvider,
            sms: smsProvider
        };
        this.logs = [];
    }

    /**
     * Get user by ID
     */
    getUser(userId) {
        return users.find(u => u.id === userId);
    }

    /**
     * Send notification to user via enabled channels
     * @param {number} userId 
     * @param {string} message 
     * @param {string[]} channels - Optional override for channels
     */
    async sendNotification(userId, message, channels = null) {
        const user = this.getUser(userId);
        if (!user) {
            return { success: false, error: 'User not found' };
        }

        const results = [];
        const enabledChannels = channels || this.getEnabledChannels(user);

        for (const channel of enabledChannels) {
            try {
                let result;
                if (channel === 'push' && user.preferences.push) {
                    result = await this.providers.push.send(userId, message);
                } else if (channel === 'sms' && user.preferences.sms && user.preferences.phone) {
                    result = await this.providers.sms.send(user.preferences.phone, message);
                }

                if (result) {
                    results.push(result);
                    this.logs.push(result);
                }
            } catch (error) {
                results.push({ success: false, channel, error: error.message });
            }
        }

        return { success: true, results };
    }

    /**
     * Get enabled channels for a user
     */
    getEnabledChannels(user) {
        const channels = [];
        if (user.preferences.push) channels.push('push');
        if (user.preferences.sms) channels.push('sms');
        return channels;
    }

    /**
     * Send reminder for upcoming collection
     */
    async sendCollectionReminder(userId, wasteType, time) {
        const message = `Reminder: ${wasteType} collection at ${time} IST. Please put out your bins!`;
        return this.sendNotification(userId, message);
    }

    /**
     * Get notification logs (for testing/debugging)
     */
    getLogs() {
        return this.logs;
    }

    /**
     * Clear logs
     */
    clearLogs() {
        this.logs = [];
    }
}

// Singleton instance
const notificationService = new NotificationService();

module.exports = notificationService;
