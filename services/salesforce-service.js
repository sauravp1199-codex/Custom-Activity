const axios = require('axios');
const jwtUtils = require('../utils/jwt-utils');

class SalesforceService {
    constructor() {
        this.baseURL = process.env.SFMC_BASE_URL || 'https://your-subdomain.rest.marketingcloudapis.com';
        this.clientId = process.env.SFMC_CLIENT_ID;
        this.clientSecret = process.env.SFMC_CLIENT_SECRET;
        this.accountId = process.env.SFMC_ACCOUNT_ID;
        
        this.accessToken = null;
        this.tokenExpiry = null;
        
        if (!this.clientId || !this.clientSecret) {
            console.warn('Salesforce Marketing Cloud credentials not found in environment variables');
        }
        
        // Create axios instance
        this.client = axios.create({
            timeout: 30000,
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            }
        });
        
        // Add request interceptor for authentication
        this.client.interceptors.request.use(
            async (config) => {
                await this.ensureValidToken();
                if (this.accessToken) {
                    config.headers.Authorization = `Bearer ${this.accessToken}`;
                }
                console.log(`SFMC API Request: ${config.method.toUpperCase()} ${config.url}`);
                return config;
            },
            (error) => {
                console.error('SFMC API Request Error:', error);
                return Promise.reject(error);
            }
        );
        
        // Add response interceptor for logging
        this.client.interceptors.response.use(
            (response) => {
                console.log(`SFMC API Response: ${response.status} ${response.statusText}`);
                return response;
            },
            (error) => {
                console.error('SFMC API Response Error:', error.response?.data || error.message);
                return Promise.reject(error);
            }
        );
    }

    /**
     * Get access token from Salesforce Marketing Cloud
     * @returns {string} - Access token
     */
    async getAccessToken() {
        try {
            const authURL = `${this.baseURL}/v2/token`;
            
            const payload = {
                grant_type: 'client_credentials',
                client_id: this.clientId,
                client_secret: this.clientSecret,
                account_id: this.accountId
            };
            
            console.log('Requesting SFMC access token...');
            
            const response = await axios.post(authURL, payload, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            
            this.accessToken = response.data.access_token;
            this.tokenExpiry = Date.now() + (response.data.expires_in * 1000) - 60000; // 1 minute buffer
            
            console.log('SFMC access token obtained successfully');
            
            return this.accessToken;
            
        } catch (error) {
            console.error('Failed to get SFMC access token:', error.response?.data || error.message);
            throw new Error(`SFMC Auth Error: ${error.response?.data?.error_description || error.message}`);
        }
    }

    /**
     * Ensure we have a valid access token
     */
    async ensureValidToken() {
        if (!this.accessToken || Date.now() >= this.tokenExpiry) {
            await this.getAccessToken();
        }
    }

    /**
     * Insert record into Data Extension
     * @param {string} dataExtensionKey - Data Extension key
     * @param {object} record - Record to insert
     * @returns {object} - API response
     */
    async insertDataExtensionRecord(dataExtensionKey, record) {
        try {
            const url = `${this.baseURL}/hub/v1/dataevents/key:${dataExtensionKey}/rowset`;
            
            const payload = [record];
            
            console.log(`Inserting record into DE ${dataExtensionKey}:`, {
                recordKeys: Object.keys(record),
                contactKey: record.ContactKey
            });
            
            const response = await this.client.post(url, payload);
            
            console.log(`Record inserted successfully into DE ${dataExtensionKey}`);
            
            return {
                success: true,
                dataExtensionKey: dataExtensionKey,
                recordsInserted: 1,
                sfmcResponse: response.data
            };
            
        } catch (error) {
            console.error(`Failed to insert record into DE ${dataExtensionKey}:`, error.response?.data || error.message);
            throw new Error(`SFMC DE Insert Error: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Update record in Data Extension
     * @param {string} dataExtensionKey - Data Extension key
     * @param {object} whereClause - Where clause for update
     * @param {object} updateData - Data to update
     * @returns {object} - API response
     */
    async updateDataExtensionRecord(dataExtensionKey, whereClause, updateData) {
        try {
            // First, get the existing record
            const existingRecord = await this.getDataExtensionRecord(dataExtensionKey, whereClause);
            
            if (!existingRecord) {
                throw new Error('Record not found for update');
            }
            
            // Merge existing data with update data
            const updatedRecord = { ...existingRecord, ...updateData };
            
            // Use upsert to update the record
            const url = `${this.baseURL}/hub/v1/dataevents/key:${dataExtensionKey}/rowset`;
            
            const payload = [updatedRecord];
            
            console.log(`Updating record in DE ${dataExtensionKey}:`, {
                whereClause: whereClause,
                updateFields: Object.keys(updateData)
            });
            
            const response = await this.client.post(url, payload);
            
            console.log(`Record updated successfully in DE ${dataExtensionKey}`);
            
            return {
                success: true,
                dataExtensionKey: dataExtensionKey,
                recordsUpdated: 1,
                sfmcResponse: response.data
            };
            
        } catch (error) {
            console.error(`Failed to update record in DE ${dataExtensionKey}:`, error.response?.data || error.message);
            throw new Error(`SFMC DE Update Error: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Get record from Data Extension
     * @param {string} dataExtensionKey - Data Extension key
     * @param {object} whereClause - Where clause
     * @returns {object} - Record data
     */
    async getDataExtensionRecord(dataExtensionKey, whereClause) {
        try {
            const url = `${this.baseURL}/data/v1/customobjectdata/key/${dataExtensionKey}/rowset`;
            
            // Build query parameters
            const params = new URLSearchParams();
            Object.keys(whereClause).forEach(key => {
                params.append('$filter', `${key} eq '${whereClause[key]}'`);
            });
            
            console.log(`Getting record from DE ${dataExtensionKey}:`, whereClause);
            
            const response = await this.client.get(`${url}?${params.toString()}`);
            
            const records = response.data.items || [];
            
            if (records.length > 0) {
                console.log(`Record found in DE ${dataExtensionKey}`);
                return records[0].values;
            }
            
            console.log(`No record found in DE ${dataExtensionKey}`);
            return null;
            
        } catch (error) {
            console.error(`Failed to get record from DE ${dataExtensionKey}:`, error.response?.data || error.message);
            throw new Error(`SFMC DE Get Error: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Create Data Extension if it doesn't exist
     * @param {string} dataExtensionKey - Data Extension key
     * @param {string} dataExtensionName - Data Extension name
     * @param {array} fields - Field definitions
     * @returns {object} - API response
     */
    async createDataExtension(dataExtensionKey, dataExtensionName, fields) {
        try {
            const url = `${this.baseURL}/data/v1/customobjectdata/`;
            
            const payload = {
                name: dataExtensionName,
                customerKey: dataExtensionKey,
                description: `Data Extension for ${dataExtensionName}`,
                isSendable: false,
                isTestable: false,
                fields: fields
            };
            
            console.log(`Creating Data Extension ${dataExtensionKey}`);
            
            const response = await this.client.post(url, payload);
            
            console.log(`Data Extension ${dataExtensionKey} created successfully`);
            
            return {
                success: true,
                dataExtensionKey: dataExtensionKey,
                sfmcResponse: response.data
            };
            
        } catch (error) {
            console.error(`Failed to create Data Extension ${dataExtensionKey}:`, error.response?.data || error.message);
            throw new Error(`SFMC DE Create Error: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Initialize Karix WhatsApp Responses Data Extension
     * @returns {object} - API response
     */
    async initializeKarixDataExtension() {
        try {
            const dataExtensionKey = 'KarixWhatsAppResponses';
            const dataExtensionName = 'Karix WhatsApp Responses';
            
            const fields = [
                {
                    name: 'ContactKey',
                    fieldType: 'Text',
                    maxLength: 254,
                    isPrimaryKey: false,
                    isRequired: true
                },
                {
                    name: 'MessageId',
                    fieldType: 'Text',
                    maxLength: 100,
                    isPrimaryKey: true,
                    isRequired: true
                },
                {
                    name: 'PhoneNumber',
                    fieldType: 'Phone',
                    maxLength: 50,
                    isPrimaryKey: false,
                    isRequired: true
                },
                {
                    name: 'MessageTemplate',
                    fieldType: 'Text',
                    maxLength: 4000,
                    isPrimaryKey: false,
                    isRequired: false
                },
                {
                    name: 'Status',
                    fieldType: 'Text',
                    maxLength: 50,
                    isPrimaryKey: false,
                    isRequired: true
                },
                {
                    name: 'SentDateTime',
                    fieldType: 'Date',
                    isPrimaryKey: false,
                    isRequired: false
                },
                {
                    name: 'UpdatedDateTime',
                    fieldType: 'Date',
                    isPrimaryKey: false,
                    isRequired: false
                },
                {
                    name: 'FirstName',
                    fieldType: 'Text',
                    maxLength: 100,
                    isPrimaryKey: false,
                    isRequired: false
                },
                {
                    name: 'LastName',
                    fieldType: 'Text',
                    maxLength: 100,
                    isPrimaryKey: false,
                    isRequired: false
                },
                {
                    name: 'Email',
                    fieldType: 'EmailAddress',
                    maxLength: 254,
                    isPrimaryKey: false,
                    isRequired: false
                },
                {
                    name: 'KarixResponse',
                    fieldType: 'Text',
                    maxLength: 4000,
                    isPrimaryKey: false,
                    isRequired: false
                },
                {
                    name: 'WebhookResponse',
                    fieldType: 'Text',
                    maxLength: 4000,
                    isPrimaryKey: false,
                    isRequired: false
                }
            ];
            
            return await this.createDataExtension(dataExtensionKey, dataExtensionName, fields);
            
        } catch (error) {
            console.error('Failed to initialize Karix Data Extension:', error.message);
            throw error;
        }
    }
}

module.exports = new SalesforceService();