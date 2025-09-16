const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const helmet = require('helmet');
const morgan = require('morgan');
require('dotenv').config();

const jwtUtils = require('./utils/jwt-utils');
const karixService = require('./services/karix-service');
const salesforceService = require('./services/salesforce-service');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(morgan('combined'));
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Serve static files
app.use('/images', express.static(path.join(__dirname, 'public/images')));
app.use('/css', express.static(path.join(__dirname, 'public/css')));
app.use('/js', express.static(path.join(__dirname, 'public/js')));

// Serve config.json
app.get('/config.json', (req, res) => {
    res.sendFile(path.join(__dirname, 'config.json'));
});

// Serve the custom activity UI
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public/index.html'));
});

// JWT verification middleware
const verifyJWT = (req, res, next) => {
    try {
        const token = req.body.jwt || req.headers.authorization?.replace('Bearer ', '');
        if (!token) {
            return res.status(401).json({ error: 'JWT token required' });
        }
        
        const decoded = jwtUtils.verifyJWT(token);
        req.jwt = decoded;
        next();
    } catch (error) {
        console.error('JWT verification failed:', error);
        return res.status(401).json({ error: 'Invalid JWT token' });
    }
};

// Journey Builder endpoints
app.post('/save', verifyJWT, async (req, res) => {
    try {
        console.log('Save endpoint called:', JSON.stringify(req.body, null, 2));
        
        // Store the configuration
        const config = {
            activityId: req.body.activityId,
            messageTemplate: req.body.arguments?.execute?.inArguments?.[0]?.messageTemplate,
            templateParams: req.body.arguments?.execute?.inArguments?.[0]?.templateParams,
            dataExtensionKey: req.body.arguments?.execute?.inArguments?.[0]?.dataExtensionKey || 'KarixWhatsAppResponses'
        };
        
        // You can store this configuration in a database or cache
        console.log('Configuration saved:', config);
        
        res.status(200).json({ success: true });
    } catch (error) {
        console.error('Save endpoint error:', error);
        res.status(500).json({ error: 'Failed to save configuration' });
    }
});

app.post('/publish', verifyJWT, async (req, res) => {
    try {
        console.log('Publish endpoint called:', JSON.stringify(req.body, null, 2));
        res.status(200).json({ success: true });
    } catch (error) {
        console.error('Publish endpoint error:', error);
        res.status(500).json({ error: 'Failed to publish' });
    }
});

app.post('/validate', verifyJWT, async (req, res) => {
    try {
        console.log('Validate endpoint called:', JSON.stringify(req.body, null, 2));
        
        const inArguments = req.body.arguments?.execute?.inArguments?.[0];
        const errors = [];
        
        if (!inArguments?.messageTemplate) {
            errors.push('Message template is required');
        }
        
        if (!inArguments?.phoneNumber) {
            errors.push('Phone number is required');
        }
        
        if (errors.length > 0) {
            return res.status(400).json({ errors });
        }
        
        res.status(200).json({ success: true });
    } catch (error) {
        console.error('Validate endpoint error:', error);
        res.status(500).json({ error: 'Validation failed' });
    }
});

app.post('/stop', verifyJWT, async (req, res) => {
    try {
        console.log('Stop endpoint called:', JSON.stringify(req.body, null, 2));
        res.status(200).json({ success: true });
    } catch (error) {
        console.error('Stop endpoint error:', error);
        res.status(500).json({ error: 'Failed to stop' });
    }
});

// Execute endpoint - Main logic for sending WhatsApp messages
app.post('/execute', verifyJWT, async (req, res) => {
    try {
        console.log('Execute endpoint called:', JSON.stringify(req.body, null, 2));
        
        const inArguments = req.body.inArguments?.[0] || {};
        const {
            contactKey,
            phoneNumber,
            messageTemplate,
            templateParams,
            firstName,
            lastName,
            email
        } = inArguments;
        
        if (!phoneNumber || !messageTemplate) {
            return res.status(400).json({ error: 'Phone number and message template are required' });
        }
        
        // Send WhatsApp message via Karix
        const karixResponse = await karixService.sendWhatsAppMessage({
            phoneNumber,
            messageTemplate,
            templateParams: templateParams ? JSON.parse(templateParams) : {},
            contactKey
        });
        
        // Store initial record in Salesforce Data Extension
        const deRecord = {
            ContactKey: contactKey,
            PhoneNumber: phoneNumber,
            MessageTemplate: messageTemplate,
            MessageId: karixResponse.messageId,
            Status: 'submitted',
            SentDateTime: new Date().toISOString(),
            FirstName: firstName,
            LastName: lastName,
            Email: email,
            KarixResponse: JSON.stringify(karixResponse)
        };
        
        await salesforceService.insertDataExtensionRecord('KarixWhatsAppResponses', deRecord);
        
        console.log('WhatsApp message sent successfully:', karixResponse);
        res.status(200).json({ success: true, messageId: karixResponse.messageId });
        
    } catch (error) {
        console.error('Execute endpoint error:', error);
        res.status(500).json({ error: 'Failed to execute activity', details: error.message });
    }
});

// Karix webhook endpoint for status updates
app.post('/karix/webhook', async (req, res) => {
    try {
        console.log('Karix webhook received:', JSON.stringify(req.body, null, 2));
        
        const { messageId, status, timestamp, phoneNumber } = req.body;
        
        if (!messageId || !status) {
            return res.status(400).json({ error: 'MessageId and status are required' });
        }
        
        // Update the record in Salesforce Data Extension
        await salesforceService.updateDataExtensionRecord('KarixWhatsAppResponses', {
            MessageId: messageId
        }, {
            Status: status,
            UpdatedDateTime: timestamp || new Date().toISOString(),
            WebhookResponse: JSON.stringify(req.body)
        });
        
        console.log(`Status updated for messageId ${messageId}: ${status}`);
        res.status(200).json({ success: true });
        
    } catch (error) {
        console.error('Webhook endpoint error:', error);
        res.status(500).json({ error: 'Failed to process webhook', details: error.message });
    }
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.status(200).json({ 
        status: 'healthy', 
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    });
});

// Error handling middleware
app.use((error, req, res, next) => {
    console.error('Unhandled error:', error);
    res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
});

// Start server
app.listen(PORT, () => {
    console.log(`Karix WhatsApp Journey Builder Activity server running on port ${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/health`);
    console.log(`Config: http://localhost:${PORT}/config.json`);
});

module.exports = app;