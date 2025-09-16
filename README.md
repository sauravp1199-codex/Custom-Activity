# Karix WhatsApp Journey Builder Custom Activity

A comprehensive Salesforce Marketing Cloud Journey Builder custom activity that integrates with Karix WhatsApp API to send WhatsApp messages and store responses in Data Extensions.

## 🚀 Features

- **Journey Builder Integration**: Seamless integration with Salesforce Marketing Cloud Journey Builder
- **WhatsApp Messaging**: Send text and template messages via Karix WhatsApp API
- **Data Extension Storage**: Automatically store message responses and status updates
- **Webhook Support**: Real-time status updates from Karix
- **Modern UI**: Beautiful, responsive interface for configuration
- **JWT Authentication**: Secure communication with Salesforce Marketing Cloud
- **Template Support**: Support for WhatsApp Business templates
- **Message Personalization**: Dynamic content using Salesforce contact attributes

## 📋 Prerequisites

- Node.js 16+ and npm 8+
- Salesforce Marketing Cloud account with Journey Builder
- Karix WhatsApp Business API account
- SSL certificate for production deployment
- Public domain/server for hosting the application

## 🛠️ Installation

### 1. Clone and Setup

```bash
# Clone the repository
git clone <repository-url>
cd Custom Activity

# Install dependencies
npm install
```

### 2. Environment Configuration

```bash
# Copy environment template
cp .env.example .env

# Edit the .env file with your credentials
nano .env
```

### 3. Configure Environment Variables

Update the `.env` file with your actual credentials:

```env
# Salesforce Marketing Cloud
SFMC_CLIENT_ID=your_sfmc_client_id
SFMC_CLIENT_SECRET=your_sfmc_client_secret
SFMC_ACCOUNT_ID=your_sfmc_account_id
SFMC_BASE_URL=https://your-subdomain.rest.marketingcloudapis.com

# JWT Configuration
JWT_SECRET=your_jwt_secret_key_here
APPLICATION_SIGNATURE=your_application_signature_here

# Karix WhatsApp API
KARIX_API_KEY=your_karix_api_key
KARIX_API_SECRET=your_karix_api_secret
KARIX_WHATSAPP_NUMBER=your_whatsapp_business_number
KARIX_WEBHOOK_URL=https://your-domain.com/karix/webhook

# Server Configuration
PORT=3000
BASE_URL=https://your-domain.com
```

## 🔧 Salesforce Marketing Cloud Setup

### 1. Create Installed Package

1. Go to **Setup** → **Apps** → **Installed Packages**
2. Click **New** to create a new package
3. Fill in the package details:
   - **Name**: Karix WhatsApp Activity
   - **Description**: Custom activity for WhatsApp messaging via Karix

### 2. Add Component

1. Click **Add Component** → **API Integration**
2. Configure the component:
   - **Integration Type**: Server-to-Server
   - **Permissions**: 
     - Journeys: Read, Write
     - Data Extensions: Read, Write
     - Contacts: Read

### 3. Get Credentials

After creating the package, note down:
- **Client ID**
- **Client Secret**
- **Account ID** (MID)
- **Subdomain** for API base URL

### 4. Create Data Extension

Create a Data Extension named `KarixWhatsAppResponses` with these fields:

| Field Name | Data Type | Length | Primary Key | Required |
|------------|-----------|--------|-------------|----------|
| ContactKey | Text | 254 | No | Yes |
| MessageId | Text | 100 | Yes | Yes |
| PhoneNumber | Phone | 50 | No | Yes |
| MessageTemplate | Text | 4000 | No | No |
| Status | Text | 50 | No | Yes |
| SentDateTime | Date | - | No | No |
| UpdatedDateTime | Date | - | No | No |
| FirstName | Text | 100 | No | No |
| LastName | Text | 100 | No | No |
| Email | EmailAddress | 254 | No | No |
| KarixResponse | Text | 4000 | No | No |
| WebhookResponse | Text | 4000 | No | No |

## 📱 Karix Setup

### 1. Get API Credentials

1. Log in to your Karix dashboard
2. Go to **API Settings**
3. Note down your **API Key** and **API Secret**
4. Get your **WhatsApp Business Number**

### 2. Configure Webhook

1. In Karix dashboard, go to **Webhooks**
2. Add webhook URL: `https://your-domain.com/karix/webhook`
3. Select events: `message_status`, `delivery_report`

## 🚀 Deployment

### Development

```bash
# Start development server
npm run dev

# Or start production server
npm start
```

### Production Deployment

#### Option 1: Traditional Server

```bash
# Install PM2 for process management
npm install -g pm2

# Start application with PM2
pm2 start server.js --name "karix-whatsapp-activity"

# Setup PM2 to start on boot
pm2 startup
pm2 save
```

#### Option 2: Docker

Create `Dockerfile`:

```dockerfile
FROM node:16-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

EXPOSE 3000

USER node

CMD ["npm", "start"]
```

Build and run:

```bash
# Build Docker image
docker build -t karix-whatsapp-activity .

# Run container
docker run -d -p 3000:3000 --env-file .env karix-whatsapp-activity
```

#### Option 3: Cloud Platforms

**Heroku:**
```bash
# Install Heroku CLI and login
heroku create your-app-name
heroku config:set SFMC_CLIENT_ID=your_value
# ... set all environment variables
heroku config:set NODE_ENV=production
git push heroku main
```

**AWS/Azure/GCP:** Follow platform-specific Node.js deployment guides.

## 🔗 Journey Builder Integration

### 1. Register Custom Activity

1. In Marketing Cloud, go to **Journey Builder**
2. Go to **Settings** → **Custom Activities**
3. Click **Create Custom Activity**
4. Enter your activity endpoint: `https://your-domain.com/config.json`

### 2. Configure Activity

1. **Name**: Karix WhatsApp Messenger
2. **Description**: Send WhatsApp messages via Karix API
3. **Category**: Message
4. **Icon URL**: `https://your-domain.com/images/icon.svg`

### 3. Test Integration

1. Create a new Journey
2. Drag your custom activity from the activities panel
3. Configure the WhatsApp message settings
4. Test with a small audience

## 📊 Usage

### 1. Create Journey

1. Go to **Journey Builder** → **Create Journey**
2. Set up your entry source (Data Extension, API Event, etc.)
3. Drag the **Karix WhatsApp Messenger** activity onto the canvas

### 2. Configure Activity

1. **Message Type**: Choose between Text Message or Template Message
2. **Message Content**: Enter your WhatsApp message with personalization
3. **Template Parameters**: Add JSON parameters for dynamic content
4. **Data Extension**: Specify where to store responses (default: KarixWhatsAppResponses)
5. **Phone Number Field**: Map to contact's WhatsApp number field

### 3. Message Personalization

Use Salesforce personalization strings:

```
Hi {{Contact.Attribute.FirstName}},

Your order #{{Contact.Attribute.OrderNumber}} has been confirmed!

Thank you for choosing us.
```

### 4. Template Messages

For WhatsApp Business templates:

```json
{
  "firstName": "{{Contact.Attribute.FirstName}}",
  "orderNumber": "{{Contact.Attribute.OrderNumber}}",
  "amount": "{{Contact.Attribute.OrderAmount}}"
}
```

## 🔍 Monitoring

### 1. Application Logs

```bash
# View logs in development
npm run dev

# View PM2 logs in production
pm2 logs karix-whatsapp-activity

# View Docker logs
docker logs container-name
```

### 2. Data Extension Monitoring

Monitor the `KarixWhatsAppResponses` Data Extension for:
- Message delivery status
- Failed messages
- Response tracking

### 3. Health Check

Access health check endpoint:
```
GET https://your-domain.com/health
```

## 🛠️ API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/config.json` | GET | Activity configuration |
| `/` | GET | Activity UI |
| `/save` | POST | Save activity configuration |
| `/execute` | POST | Execute WhatsApp message sending |
| `/publish` | POST | Publish journey |
| `/validate` | POST | Validate configuration |
| `/stop` | POST | Stop activity |
| `/karix/webhook` | POST | Karix webhook for status updates |
| `/health` | GET | Health check |

## 🔒 Security

### 1. JWT Validation

All Journey Builder endpoints validate JWT tokens from Salesforce.

### 2. Environment Variables

Never commit sensitive credentials to version control.

### 3. HTTPS

Always use HTTPS in production for secure communication.

### 4. Webhook Security

Implement webhook signature validation if provided by Karix.

## 🐛 Troubleshooting

### Common Issues

**1. JWT Validation Errors**
- Verify JWT_SECRET matches Salesforce configuration
- Check token expiration
- Ensure correct application signature

**2. Karix API Errors**
- Verify API credentials
- Check WhatsApp number format (+country code)
- Ensure sufficient account balance

**3. Data Extension Errors**
- Verify Data Extension exists and has correct fields
- Check field data types and lengths
- Ensure proper permissions

**4. Webhook Issues**
- Verify webhook URL is publicly accessible
- Check webhook endpoint logs
- Ensure proper HTTP response codes

### Debug Mode

Enable debug logging:

```env
DEBUG=true
VERBOSE_LOGGING=true
LOG_LEVEL=debug
```

## 📈 Performance Optimization

### 1. Caching

Implement Redis caching for:
- JWT tokens
- Salesforce access tokens
- Configuration data

### 2. Rate Limiting

Implement rate limiting for webhook endpoints:

```javascript
const rateLimit = require('express-rate-limit');

const webhookLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000 // limit each IP to 1000 requests per windowMs
});

app.use('/karix/webhook', webhookLimiter);
```

### 3. Database Connection Pooling

For high-volume deployments, implement connection pooling for Data Extension operations.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:

- **Email**: support@tata.com
- **Documentation**: [Internal Wiki Link]
- **Issues**: Create GitHub issues for bugs and feature requests

## 🔄 Version History

- **v1.0.0** - Initial release with basic WhatsApp messaging
- **v1.1.0** - Added template message support
- **v1.2.0** - Enhanced webhook handling and error management

---

**Built with ❤️ by TATA Development Team**