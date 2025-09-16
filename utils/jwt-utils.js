const jwt = require('jsonwebtoken');
const crypto = require('crypto');

class JWTUtils {
    constructor() {
        // These should be set in your environment variables
        this.jwtSecret = process.env.JWT_SECRET || 'your-jwt-secret-key';
        this.applicationSignature = process.env.APPLICATION_SIGNATURE || 'your-app-signature';
    }

    /**
     * Verify JWT token from Salesforce Marketing Cloud
     * @param {string} token - JWT token to verify
     * @returns {object} - Decoded JWT payload
     */
    verifyJWT(token) {
        try {
            // Salesforce Marketing Cloud sends JWT tokens that need to be verified
            const decoded = jwt.verify(token, this.jwtSecret, {
                algorithms: ['HS256']
            });
            
            console.log('JWT verified successfully:', {
                iss: decoded.iss,
                aud: decoded.aud,
                exp: decoded.exp,
                iat: decoded.iat
            });
            
            return decoded;
        } catch (error) {
            console.error('JWT verification failed:', error.message);
            throw new Error('Invalid JWT token');
        }
    }

    /**
     * Create JWT token for API requests to Salesforce
     * @param {object} payload - JWT payload
     * @returns {string} - Signed JWT token
     */
    createJWT(payload) {
        try {
            const token = jwt.sign(payload, this.jwtSecret, {
                algorithm: 'HS256',
                expiresIn: '1h'
            });
            
            return token;
        } catch (error) {
            console.error('JWT creation failed:', error.message);
            throw new Error('Failed to create JWT token');
        }
    }

    /**
     * Decode JWT without verification (for debugging)
     * @param {string} token - JWT token to decode
     * @returns {object} - Decoded JWT payload
     */
    decodeJWT(token) {
        try {
            return jwt.decode(token, { complete: true });
        } catch (error) {
            console.error('JWT decode failed:', error.message);
            throw new Error('Failed to decode JWT token');
        }
    }

    /**
     * Validate JWT signature using application signature
     * @param {string} token - JWT token to validate
     * @param {string} signature - Expected signature
     * @returns {boolean} - True if signature is valid
     */
    validateSignature(token, signature) {
        try {
            const expectedSignature = crypto
                .createHmac('sha256', this.applicationSignature)
                .update(token)
                .digest('hex');
            
            return crypto.timingSafeEqual(
                Buffer.from(signature, 'hex'),
                Buffer.from(expectedSignature, 'hex')
            );
        } catch (error) {
            console.error('Signature validation failed:', error.message);
            return false;
        }
    }

    /**
     * Extract contact information from JWT payload
     * @param {object} jwtPayload - Decoded JWT payload
     * @returns {object} - Contact information
     */
    extractContactInfo(jwtPayload) {
        try {
            const request = jwtPayload.request || {};
            const user = request.user || {};
            
            return {
                contactKey: user.contactKey,
                email: user.email,
                subscriberKey: user.subscriberKey,
                organizationId: user.organizationId,
                stack: user.stack
            };
        } catch (error) {
            console.error('Failed to extract contact info:', error.message);
            return {};
        }
    }

    /**
     * Extract activity information from JWT payload
     * @param {object} jwtPayload - Decoded JWT payload
     * @returns {object} - Activity information
     */
    extractActivityInfo(jwtPayload) {
        try {
            const request = jwtPayload.request || {};
            
            return {
                activityId: request.activityId,
                activityInstanceId: request.activityInstanceId,
                definitionInstanceId: request.definitionInstanceId,
                activityObjectID: request.activityObjectID,
                journeyId: request.journeyId,
                journeyVersionNumber: request.journeyVersionNumber
            };
        } catch (error) {
            console.error('Failed to extract activity info:', error.message);
            return {};
        }
    }
}

module.exports = new JWTUtils();