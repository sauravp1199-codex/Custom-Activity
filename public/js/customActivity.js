// Journey Builder Custom Activity JavaScript
(function() {
    'use strict';

    // Global variables
    let connection = new Postmonger.Session();
    let payload = {};
    let lastStepEnabled = false;
    let steps = [{ "label": "Configure WhatsApp Message", "key": "step1" }];
    let currentStep = steps[0].key;

    // Initialize when DOM is ready
    $(document).ready(function() {
        setupEventListeners();
        setupPostmongerEvents();
        initializeForm();
    });

    // Setup event listeners
    function setupEventListeners() {
        // Message type change
        $('#messageType').on('change', function() {
            toggleMessageType($(this).val());
            updatePreview();
        });

        // Form field changes
        $('#messageTemplate, #templateParams').on('input', updatePreview);
        
        // Button clicks
        $('#saveButton').on('click', save);
        $('#cancelButton').on('click', cancel);
        $('#testButton').on('click', sendTestMessage);

        // Form validation
        $('#activityForm input, #activityForm select, #activityForm textarea').on('change input', validateForm);
    }

    // Setup Postmonger events for Journey Builder communication
    function setupPostmongerEvents() {
        connection.on('initActivity', initialize);
        connection.on('requestedTokens', onGetTokens);
        connection.on('requestedEndpoints', onGetEndpoints);
        connection.on('requestedInteraction', onRequestedInteraction);
        connection.on('requestedTriggerEventDefinition', onRequestedTriggerEventDefinition);
        connection.on('requestedDataSources', onRequestedDataSources);
        connection.on('clickedNext', save);
        connection.on('clickedBack', onClickedBack);
        connection.on('gotoStep', onGotoStep);
    }

    // Initialize the activity
    function initialize(data) {
        console.log('Initializing custom activity:', data);
        
        if (data) {
            payload = data;
        }

        let hasInArguments = Boolean(
            payload['arguments'] &&
            payload['arguments'].execute &&
            payload['arguments'].execute.inArguments &&
            payload['arguments'].execute.inArguments.length > 0
        );

        let inArguments = hasInArguments ? payload['arguments'].execute.inArguments : {};

        console.log('Has In Arguments:', hasInArguments);
        console.log('In Arguments:', inArguments);

        // Populate form with existing data
        if (hasInArguments && inArguments[0]) {
            populateForm(inArguments[0]);
        }

        // Set default values
        setDefaultValues();

        // Update preview
        updatePreview();

        // Validate form
        validateForm();

        // Tell Journey Builder we're ready
        connection.trigger('ready');
        connection.trigger('requestTokens');
        connection.trigger('requestEndpoints');
        connection.trigger('requestInteraction');
        connection.trigger('requestTriggerEventDefinition');
        connection.trigger('requestDataSources');
    }

    // Populate form with existing configuration
    function populateForm(inArguments) {
        try {
            if (inArguments.messageTemplate) {
                $('#messageTemplate').val(inArguments.messageTemplate);
            }
            
            if (inArguments.templateParams) {
                $('#templateParams').val(inArguments.templateParams);
            }
            
            if (inArguments.dataExtensionKey) {
                $('#dataExtensionKey').val(inArguments.dataExtensionKey);
            }
            
            if (inArguments.phoneNumberField) {
                $('#phoneNumberField').val(inArguments.phoneNumberField);
            }
            
            if (inArguments.messageType) {
                $('#messageType').val(inArguments.messageType);
                toggleMessageType(inArguments.messageType);
            }
            
            if (inArguments.templateName) {
                $('#templateName').val(inArguments.templateName);
            }
            
            if (inArguments.templateLanguage) {
                $('#templateLanguage').val(inArguments.templateLanguage);
            }
        } catch (error) {
            console.error('Error populating form:', error);
        }
    }

    // Set default values
    function setDefaultValues() {
        if (!$('#dataExtensionKey').val()) {
            $('#dataExtensionKey').val('KarixWhatsAppResponses');
        }
        
        if (!$('#phoneNumberField').val()) {
            $('#phoneNumberField').val('{{Contact.Attribute.WhatsAppNumber}}');
        }
        
        if (!$('#messageType').val()) {
            $('#messageType').val('text');
        }
    }

    // Toggle message type UI
    function toggleMessageType(type) {
        if (type === 'template') {
            $('#textMessageGroup').addClass('hidden');
            $('#templateMessageGroup').removeClass('hidden');
            $('#messageTemplate').removeAttr('required');
            $('#templateName').attr('required', 'required');
        } else {
            $('#textMessageGroup').removeClass('hidden');
            $('#templateMessageGroup').addClass('hidden');
            $('#messageTemplate').attr('required', 'required');
            $('#templateName').removeAttr('required');
        }
    }

    // Update message preview
    function updatePreview() {
        let messageType = $('#messageType').val();
        let preview = '';
        
        if (messageType === 'text') {
            let template = $('#messageTemplate').val() || 'Your message will appear here...';
            let params = $('#templateParams').val();
            
            preview = template;
            
            // Replace common placeholders for preview
            if (params) {
                try {
                    let parsedParams = JSON.parse(params);
                    Object.keys(parsedParams).forEach(key => {
                        let placeholder = new RegExp(`{{\\s*${key}\\s*}}`, 'gi');
                        preview = preview.replace(placeholder, `[${key}]`);
                    });
                } catch (e) {
                    // Invalid JSON, ignore
                }
            }
            
            // Replace common Salesforce placeholders
            preview = preview.replace(/{{\s*Contact\.Attribute\.(\w+)\s*}}/gi, '[$1]');
            preview = preview.replace(/{{\s*(\w+)\s*}}/gi, '[$1]');
        } else {
            let templateName = $('#templateName').val() || 'template_name';
            preview = `Template: ${templateName}`;
        }
        
        $('#messagePreview').text(preview);
    }

    // Validate form
    function validateForm() {
        let isValid = true;
        let messageType = $('#messageType').val();
        
        // Clear previous validation
        $('.form-group').removeClass('has-error');
        
        // Validate based on message type
        if (messageType === 'text') {
            if (!$('#messageTemplate').val().trim()) {
                isValid = false;
                $('#messageTemplate').closest('.form-group').addClass('has-error');
            }
        } else {
            if (!$('#templateName').val().trim()) {
                isValid = false;
                $('#templateName').closest('.form-group').addClass('has-error');
            }
        }
        
        // Validate required fields
        if (!$('#dataExtensionKey').val().trim()) {
            isValid = false;
            $('#dataExtensionKey').closest('.form-group').addClass('has-error');
        }
        
        if (!$('#phoneNumberField').val().trim()) {
            isValid = false;
            $('#phoneNumberField').closest('.form-group').addClass('has-error');
        }
        
        // Validate JSON format for template params
        let templateParams = $('#templateParams').val().trim();
        if (templateParams) {
            try {
                JSON.parse(templateParams);
            } catch (e) {
                isValid = false;
                $('#templateParams').closest('.form-group').addClass('has-error');
            }
        }
        
        // Update save button state
        $('#saveButton').prop('disabled', !isValid);
        lastStepEnabled = isValid;
        
        // Update Journey Builder
        connection.trigger('updateButton', {
            button: 'next',
            enabled: isValid
        });
        
        return isValid;
    }

    // Save configuration
    function save() {
        if (!validateForm()) {
            showToast('error', 'Validation Error', 'Please fix the form errors before saving.');
            return;
        }
        
        showLoading(true);
        
        try {
            let messageType = $('#messageType').val();
            let templateParams = $('#templateParams').val().trim();
            
            // Build the payload
            payload['arguments'] = payload['arguments'] || {};
            payload['arguments'].execute = payload['arguments'].execute || {};
            payload['arguments'].execute.inArguments = [{
                messageType: messageType,
                messageTemplate: messageType === 'text' ? $('#messageTemplate').val() : '',
                templateName: messageType === 'template' ? $('#templateName').val() : '',
                templateLanguage: messageType === 'template' ? $('#templateLanguage').val() : 'en',
                templateParams: templateParams || '{}',
                dataExtensionKey: $('#dataExtensionKey').val(),
                phoneNumber: $('#phoneNumberField').val(),
                contactKey: '{{Contact.Key}}',
                firstName: '{{Contact.Attribute.FirstName}}',
                lastName: '{{Contact.Attribute.LastName}}',
                email: '{{Contact.Attribute.EmailAddress}}'
            }];
            
            payload['metaData'] = payload['metaData'] || {};
            payload['metaData'].isConfigured = true;
            
            console.log('Saving payload:', payload);
            
            // Save to Journey Builder
            connection.trigger('updateActivity', payload);
            
            showToast('success', 'Configuration Saved', 'Your WhatsApp activity has been configured successfully.');
            
        } catch (error) {
            console.error('Save error:', error);
            showToast('error', 'Save Error', 'Failed to save configuration: ' + error.message);
        } finally {
            showLoading(false);
        }
    }

    // Cancel configuration
    function cancel() {
        connection.trigger('requestCancel');
    }

    // Send test message
    function sendTestMessage() {
        let testPhone = $('#testPhoneNumber').val().trim();
        
        if (!testPhone) {
            showToast('warning', 'Test Phone Required', 'Please enter a test phone number.');
            return;
        }
        
        if (!validateForm()) {
            showToast('error', 'Configuration Invalid', 'Please fix the form errors before testing.');
            return;
        }
        
        showLoading(true);
        
        // Simulate test message (in real implementation, you'd call your test endpoint)
        setTimeout(() => {
            showLoading(false);
            showToast('success', 'Test Message Sent', `Test message sent to ${testPhone}`);
        }, 2000);
    }

    // Postmonger event handlers
    function onGetTokens(tokens) {
        console.log('Tokens received:', tokens);
    }

    function onGetEndpoints(endpoints) {
        console.log('Endpoints received:', endpoints);
    }

    function onRequestedInteraction(interaction) {
        console.log('Interaction received:', interaction);
    }

    function onRequestedTriggerEventDefinition(eventDefinition) {
        console.log('Trigger event definition received:', eventDefinition);
    }

    function onRequestedDataSources(dataSources) {
        console.log('Data sources received:', dataSources);
    }

    function onClickedBack() {
        connection.trigger('prevStep');
    }

    function onGotoStep(step) {
        console.log('Going to step:', step);
        currentStep = step.key;
    }

    // Utility functions
    function showLoading(show) {
        if (show) {
            $('#loadingOverlay').removeClass('hidden');
        } else {
            $('#loadingOverlay').addClass('hidden');
        }
    }

    function showToast(type, title, message) {
        let iconClass = {
            'success': 'fas fa-check-circle',
            'error': 'fas fa-exclamation-circle',
            'warning': 'fas fa-exclamation-triangle',
            'info': 'fas fa-info-circle'
        }[type] || 'fas fa-info-circle';
        
        let toast = $(`
            <div class="toast ${type}">
                <div class="toast-header">
                    <i class="${iconClass}"></i>
                    <span>${title}</span>
                </div>
                <div class="toast-message">${message}</div>
            </div>
        `);
        
        $('#toastContainer').append(toast);
        
        // Auto remove after 5 seconds
        setTimeout(() => {
            toast.fadeOut(300, function() {
                $(this).remove();
            });
        }, 5000);
        
        // Click to dismiss
        toast.on('click', function() {
            $(this).fadeOut(300, function() {
                $(this).remove();
            });
        });
    }

    function initializeForm() {
        // Set initial state
        toggleMessageType($('#messageType').val());
        updatePreview();
        validateForm();
    }

    // Initialize the activity
    function initializeActivity() {
        console.log('Custom Activity JavaScript loaded');
    }

    // Call initialize when script loads
    initializeActivity();

})();