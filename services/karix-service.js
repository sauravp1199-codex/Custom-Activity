const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

class KarixService {
    constructor() {
        this.baseURL = process.env.KARIX_BASE_URL || 'https://api.karix.io';
        this.apiKey = process.env.KARIX_API_KEY;
        this.apiSecret = process.env.KARIX_API_SECRET;
        this.whatsappNumber = process.env.KARIX_WHATSAPP_NUMBER;
        
        if (!this.apiKey || !this.apiSecret) {
            console.warn('Karix API credentials not found in environment variables');
        }
        
        // Create axios instance with default config
        this.client = axios.create({
            baseURL: this.baseURL,
            timeout: 30000,
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            auth: {
                username: this.apiKey,
                password: this.apiSecret
            }
        });
        
        // Add request interceptor for logging
        this.client.interceptors.request.use(
            (config) => {
                console.log(`Karix API Request: ${config.method.toUpperCase()} ${config.url}`);
                return config;
            },
            (error) => {
                console.error('Karix API Request Error:', error);
                return Promise.reject(error);
            }
        );
        
        // Add response interceptor for logging
        this.client.interceptors.response.use(
            (response) => {
                console.log(`Karix API Response: ${response.status} ${response.statusText}`);
                return response;
            },
            (error) => {
                console.error('Karix API Response Error:', error.response?.data || error.message);
                return Promise.reject(error);
            }
        );
    }

    /**
     * Send WhatsApp message via Karix API
     * @param {object} messageData - Message data
     * @param {string} messageData.phoneNumber - Recipient phone number
     * @param {string} messageData.messageTemplate - Message template or text
     * @param {object} messageData.templateParams - Template parameters
     * @param {string} messageData.contactKey - Contact key from Salesforce
     * @returns {object} - Karix API response
     */
    async sendWhatsAppMessage(messageData) {
        try {
            const { phoneNumber, messageTemplate, templateParams = {}, contactKey } = messageData;
            
            // Format phone number (ensure it starts with country code)
            const formattedPhone = this.formatPhoneNumber(phoneNumber);
            
            // Replace template parameters in message
            const finalMessage = this.replaceTemplateParams(messageTemplate, templateParams);
            
            const payload = {
                channel: 'whatsapp',
                source: this.whatsappNumber,
                destination: [formattedPhone],
                content: {
                    type: 'text',
                    text: finalMessage
                },
                callback_url: process.env.KARIX_WEBHOOK_URL || `${process.env.BASE_URL}/karix/webhook`,
                reference_id: uuidv4(),
                metadata: {
                    contactKey: contactKey,
                    timestamp: new Date().toISOString()
                }
            };
            
            console.log('Sending WhatsApp message via Karix:', {
                destination: formattedPhone,
                messageLength: finalMessage.length,
                contactKey: contactKey
            });
            
            const response = await this.client.post('/v2/message/', payload);
            
            const result = {
                success: true,
                messageId: response.data.objects?.[0]?.uid || response.data.uid,
                status: 'submitted',
                destination: formattedPhone,
                message: finalMessage,
                karixResponse: response.data,
                timestamp: new Date().toISOString()
            };
            
            console.log('WhatsApp message sent successfully:', {
                messageId: result.messageId,
                destination: formattedPhone
            });
            
            return result;
            
        } catch (error) {
            console.error('Failed to send WhatsApp message:', error.response?.data || error.message);
            
            throw new Error(`Karix API Error: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Send WhatsApp template message
     * @param {object} templateData - Template message data
     * @param {string} templateData.phoneNumber - Recipient phone number
     * @param {string} templateData.templateName - Template name
     * @param {string} templateData.languageCode - Language code (e.g., 'en')
     * @param {array} templateData.parameters - Template parameters
     * @param {string} templateData.contactKey - Contact key from Salesforce
     * @returns {object} - Karix API response
     */
    async sendTemplateMessage(templateData) {
        try {
            const { phoneNumber, templateName, languageCode = 'en', parameters = [], contactKey } = templateData;
            
            const formattedPhone = this.formatPhoneNumber(phoneNumber);
            
            const payload = {
                channel: 'whatsapp',
                source: this.whatsappNumber,
                destination: [formattedPhone],
                content: {
                    type: 'template',
                    template: {
                        name: templateName,
                        language: {
                            code: languageCode
                        },
                        components: parameters.length > 0 ? [{
                            type: 'body',
                            parameters: parameters.map(param => ({
                                type: 'text',
                                text: param
                            }))
                        }] : []
                    }
                },
                callback_url: process.env.KARIX_WEBHOOK_URL || `${process.env.BASE_URL}/karix/webhook`,
                reference_id: uuidv4(),
                metadata: {
                    contactKey: contactKey,
                    templateName: templateName,
                    timestamp: new Date().toISOString()
                }
            };
            
            console.log('Sending WhatsApp template message via Karix:', {
                destination: formattedPhone,
                templateName: templateName,
                contactKey: contactKey
            });
            
            const response = await this.client.post('/v2/message/', payload);
            
            const result = {
                success: true,
                messageId: response.data.objects?.[0]?.uid || response.data.uid,
                status: 'submitted',
                destination: formattedPhone,
                templateName: templateName,
                karixResponse: response.data,
                timestamp: new Date().toISOString()
            };
            
            console.log('WhatsApp template message sent successfully:', {
                messageId: result.messageId,
                destination: formattedPhone
            });
            
            return result;
            
        } catch (error) {
            console.error('Failed to send WhatsApp template message:', error.response?.data || error.message);
            
            throw new Error(`Karix Template API Error: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Get message status from Karix
     * @param {string} messageId - Message ID
     * @returns {object} - Message status
     */
    async getMessageStatus(messageId) {
        try {
            const response = await this.client.get(`/v2/message/${messageId}/`);
            
            return {
                messageId: messageId,
                status: response.data.status,
                deliveredAt: response.data.delivered_at,
                readAt: response.data.read_at,
                failureReason: response.data.failure_reason,
                karixResponse: response.data
            };
            
        } catch (error) {
            console.error('Failed to get message status:', error.response?.data || error.message);
            throw new Error(`Karix Status API Error: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Format phone number to international format
     * @param {string} phoneNumber - Phone number to format
     * @returns {string} - Formatted phone number
     */
    formatPhoneNumber(phoneNumber) {
        // Remove all non-digit characters
        let cleaned = phoneNumber.replace(/\D/g, '');
        
        // Add country code if not present (assuming India +91 as default)
        if (!cleaned.startsWith('91') && cleaned.length === 10) {
            cleaned = '91' + cleaned;
        }
        
        // Ensure it starts with +
        if (!cleaned.startsWith('+')) {
            cleaned = '+' + cleaned;
        }
        
        return cleaned;
    }

    /**
     * Replace template parameters in message text
     * @param {string} template - Message template
     * @param {object} params - Template parameters
     * @returns {string} - Message with replaced parameters
     */
    replaceTemplateParams(template, params) {
        let message = template;
        
        // Replace {{param}} style placeholders
        Object.keys(params).forEach(key => {
            const placeholder = new RegExp(`{{\\s*${key}\\s*}}`, 'gi');
            message = message.replace(placeholder, params[key]);
        });
        
        return message;
    }

    /**
     * Validate webhook signature (if Karix provides signature validation)
     * @param {string} payload - Webhook payload
     * @param {string} signature - Webhook signature
     * @returns {boolean} - True if signature is valid
     */
    validateWebhookSignature(payload, signature) {
        // Implement signature validation if Karix provides it
        // This is a placeholder implementation
        return true;
    }
}

module.exports = new KarixService();