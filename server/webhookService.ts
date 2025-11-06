import { storage } from "./storage";
import type { Webhook } from "@shared/schema";

interface WebhookPayload {
  event: string;
  timestamp: string;
  data: {
    actionType: string;
    entityType: string;
    userEmail: string;
    details: string;
    entityId?: number;
  };
}

/**
 * Checks if a webhook URL is for Microsoft Teams
 */
function isMSTeamsWebhook(url: string): boolean {
  return url.includes('webhook.office.com') || url.includes('office365.com');
}

/**
 * Checks if a webhook URL is for Power Automate
 */
function isPowerAutomateWebhook(url: string): boolean {
  return url.includes('powerplatform.com') || url.includes('logic.azure.com') || url.includes('powerautomate');
}

/**
 * Formats payload for MS Teams Adaptive Card
 */
function formatMSTeamsPayload(payload: WebhookPayload): object {
  const { event, timestamp, data } = payload;

  // Map action types to emoji
  const actionEmoji: Record<string, string> = {
    'CREATE': '✅',
    'UPDATE': '📝',
    'DELETE': '🗑️',
    'LOGIN': '🔐',
    'LOGOUT': '👋',
    'TEST': '🧪',
    'GENERATE_URL': '🎮',
    'CHECK_BALANCE': '💰',
    'ADMIN_RESET_PASSWORD': '🔑',
    'RESET_EMAIL_SENT': '📧',
    'RESET_COMPLETE': '✔️',
    'BULK_IMPORT': '📥'
  };

  const emoji = actionEmoji[data.actionType] || '📌';
  const title = `${emoji} ${data.actionType} - ${data.entityType}`;

  // Format timestamp
  const formattedTime = new Date(timestamp).toLocaleString('en-US', {
    timeZone: 'Asia/Jerusalem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short'
  });

  // MS Teams Incoming Webhook format with Adaptive Card
  return {
    type: "message",
    attachments: [
      {
        contentType: "application/vnd.microsoft.card.adaptive",
        contentUrl: null,
        content: {
          $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
          type: "AdaptiveCard",
          version: "1.2",
          body: [
            {
              type: "TextBlock",
              size: "Large",
              weight: "Bolder",
              text: title,
              wrap: true
            },
            {
              type: "TextBlock",
              text: data.details,
              wrap: true,
              spacing: "Medium"
            },
            {
              type: "FactSet",
              facts: [
                { title: "User:", value: data.userEmail },
                { title: "Action:", value: data.actionType },
                { title: "Entity:", value: data.entityType },
                { title: "Time:", value: formattedTime }
              ]
            }
          ]
        }
      }
    ]
  };
}

/**
 * Formats payload for MS Teams as simple text (fallback)
 */
function formatMSTeamsSimplePayload(payload: WebhookPayload): object {
  const { timestamp, data } = payload;

  const actionEmoji: Record<string, string> = {
    'CREATE': '✅',
    'UPDATE': '📝',
    'DELETE': '🗑️',
    'LOGIN': '🔐',
    'LOGOUT': '👋',
    'TEST': '🧪',
    'GENERATE_URL': '🎮',
    'CHECK_BALANCE': '💰',
    'ADMIN_RESET_PASSWORD': '🔑',
    'RESET_EMAIL_SENT': '📧',
    'RESET_COMPLETE': '✔️',
    'BULK_IMPORT': '📥'
  };

  const emoji = actionEmoji[data.actionType] || '📌';
  const formattedTime = new Date(timestamp).toLocaleString('en-US', {
    timeZone: 'Asia/Jerusalem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short'
  });

  return {
    "@type": "MessageCard",
    "@context": "https://schema.org/extensions",
    summary: `${data.actionType} - ${data.entityType}`,
    themeColor: "0078D4",
    title: `${emoji} ${data.actionType} - ${data.entityType}`,
    sections: [
      {
        activityTitle: data.details,
        facts: [
          { name: "User:", value: data.userEmail },
          { name: "Action:", value: data.actionType },
          { name: "Entity:", value: data.entityType },
          { name: "Time:", value: formattedTime }
        ]
      }
    ]
  };
}

/**
 * Formats payload for Power Automate webhook with Teams Adaptive Card
 */
function formatPowerAutomatePayload(payload: WebhookPayload): object {
  const { timestamp, data } = payload;

  // Map action types to emoji
  const actionEmoji: Record<string, string> = {
    'CREATE': '✅',
    'UPDATE': '📝',
    'DELETE': '🗑️',
    'LOGIN': '🔐',
    'LOGOUT': '👋',
    'TEST': '🧪',
    'GENERATE_URL': '🎮',
    'CHECK_BALANCE': '💰',
    'ADMIN_RESET_PASSWORD': '🔑',
    'RESET_EMAIL_SENT': '📧',
    'RESET_COMPLETE': '✔️',
    'BULK_IMPORT': '📥'
  };

  const emoji = actionEmoji[data.actionType] || '📌';
  const title = `${emoji} ${data.actionType} - ${data.entityType}`;

  // Format timestamp in Israel timezone
  const formattedTime = new Date(timestamp).toLocaleString('en-US', {
    timeZone: 'Asia/Jerusalem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short'
  });

  // Teams Adaptive Card format for Power Automate
  return {
    type: "message",
    attachments: [
      {
        contentType: "application/vnd.microsoft.card.adaptive",
        content: {
          $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
          type: "AdaptiveCard",
          version: "1.4",
          body: [
            {
              type: "Container",
              style: "emphasis",
              items: [
                {
                  type: "ColumnSet",
                  columns: [
                    {
                      type: "Column",
                      width: "auto",
                      items: [
                        {
                          type: "TextBlock",
                          text: "🎮",
                          size: "Large"
                        }
                      ]
                    },
                    {
                      type: "Column",
                      width: "stretch",
                      items: [
                        {
                          type: "TextBlock",
                          text: "Support Toolbox",
                          weight: "Bolder",
                          size: "Medium"
                        }
                      ],
                      verticalContentAlignment: "Center"
                    }
                  ]
                }
              ]
            },
            {
              type: "TextBlock",
              size: "Large",
              weight: "Bolder",
              text: title,
              wrap: true,
              spacing: "Medium"
            },
            {
              type: "TextBlock",
              text: data.details,
              wrap: true,
              spacing: "Small"
            },
            {
              type: "FactSet",
              facts: [
                { title: "User:", value: data.userEmail },
                { title: "Action:", value: data.actionType },
                { title: "Entity:", value: data.entityType },
                { title: "Time:", value: formattedTime }
              ],
              spacing: "Medium"
            }
          ]
        }
      }
    ]
  };
}

/**
 * Formats payload for generic webhooks (standard JSON)
 */
function formatGenericPayload(payload: WebhookPayload): object {
  return payload;
}

/**
 * Sends a webhook notification to a single endpoint
 */
async function sendWebhookNotification(webhook: Webhook, payload: WebhookPayload, skipEventFilter = false): Promise<boolean> {
  try {
    // Check if webhook is enabled
    if (!webhook.enabled) {
      console.log(`Webhook ${webhook.name} is disabled, skipping`);
      return false;
    }

    // Check if this event should trigger this webhook (skip for test webhooks)
    if (!skipEventFilter) {
      const eventType = payload.data.actionType;
      if (webhook.events.length > 0 && !webhook.events.includes(eventType) && !webhook.events.includes('*')) {
        console.log(`Webhook ${webhook.name} not subscribed to event ${eventType}, skipping`);
        return false;
      }
    }

    // Format payload based on webhook destination
    const isTeamsWebhook = isMSTeamsWebhook(webhook.url);
    const isPowerAutomate = isPowerAutomateWebhook(webhook.url);

    let formattedPayload;
    if (isTeamsWebhook) {
      formattedPayload = formatMSTeamsSimplePayload(payload);
    } else if (isPowerAutomate) {
      formattedPayload = formatPowerAutomatePayload(payload);
    } else {
      formattedPayload = formatGenericPayload(payload);
    }

    console.log(`Sending webhook to ${webhook.name}`);
    console.log('Webhook URL:', webhook.url);
    console.log('Is MS Teams webhook:', isTeamsWebhook);
    console.log('Is Power Automate webhook:', isPowerAutomate);
    console.log('Payload:', JSON.stringify(formattedPayload, null, 2));

    // Send webhook
    const response = await fetch(webhook.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(webhook.secret ? { 'X-Webhook-Secret': webhook.secret } : {})
      },
      body: JSON.stringify(formattedPayload)
    });

    console.log(`Response status: ${response.status} ${response.statusText}`);
    const responseText = await response.text();
    console.log(`Response body: ${responseText}`);

    if (!response.ok) {
      console.error(`Webhook ${webhook.name} failed:`, response.status, response.statusText);
      console.error(`Error response:`, responseText);

      // If Adaptive Card failed and it's Teams, try the simple format
      if (isTeamsWebhook && response.status === 400) {
        console.log('Adaptive Card failed, trying MessageCard format...');
        formattedPayload = formatMSTeamsSimplePayload(payload);

        const retryResponse = await fetch(webhook.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formattedPayload)
        });

        if (retryResponse.ok) {
          console.log('MessageCard format succeeded!');
          return true;
        }
      }

      return false;
    }

    console.log(`Webhook ${webhook.name} sent successfully`);
    return true;
  } catch (error: any) {
    console.error(`Error sending webhook ${webhook.name}:`, error.message);
    console.error(`Full error:`, error);
    return false;
  }
}

/**
 * Triggers webhooks for an audit log event
 */
export async function triggerWebhooks(
  actionType: string,
  entityType: string,
  userEmail: string,
  details: string,
  entityId?: number
): Promise<void> {
  try {
    // Get all enabled webhooks
    const webhooks = await storage.getAllWebhooks();

    if (webhooks.length === 0) {
      return;
    }

    const payload: WebhookPayload = {
      event: `${entityType}.${actionType}`,
      timestamp: new Date().toISOString(),
      data: {
        actionType,
        entityType,
        userEmail,
        details,
        entityId
      }
    };

    // Send to all applicable webhooks in parallel
    const promises = webhooks.map(webhook => sendWebhookNotification(webhook, payload));
    await Promise.allSettled(promises);
  } catch (error: any) {
    console.error('Error triggering webhooks:', error.message);
  }
}

/**
 * Sends a test webhook notification
 */
export async function sendTestWebhook(webhook: Webhook): Promise<{ success: boolean; message: string }> {
  try {
    console.log(`\n=== Testing Webhook: ${webhook.name} ===`);
    console.log('Webhook URL:', webhook.url);
    console.log('Webhook enabled:', webhook.enabled);
    console.log('Webhook events:', webhook.events);
    console.log('Is MS Teams:', isMSTeamsWebhook(webhook.url));
    console.log('Is Power Automate:', isPowerAutomateWebhook(webhook.url));

    // For Power Automate, use Teams Adaptive Card format
    if (isPowerAutomateWebhook(webhook.url)) {
      console.log('\n--- Sending to Power Automate ---');

      const powerAutomatePayload = {
        type: "message",
        attachments: [
          {
            contentType: "application/vnd.microsoft.card.adaptive",
            content: {
              $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
              type: "AdaptiveCard",
              version: "1.4",
              body: [
                {
                  type: "Container",
                  style: "emphasis",
                  items: [
                    {
                      type: "ColumnSet",
                      columns: [
                        {
                          type: "Column",
                          width: "auto",
                          items: [
                            {
                              type: "TextBlock",
                              text: "🎮",
                              size: "Large"
                            }
                          ]
                        },
                        {
                          type: "Column",
                          width: "stretch",
                          items: [
                            {
                              type: "TextBlock",
                              text: "Support Toolbox",
                              weight: "Bolder",
                              size: "Medium"
                            }
                          ],
                          verticalContentAlignment: "Center"
                        }
                      ]
                    }
                  ]
                },
                {
                  type: "TextBlock",
                  size: "Large",
                  weight: "Bolder",
                  text: "🧪 Test Notification",
                  wrap: true,
                  spacing: "Medium"
                },
                {
                  type: "TextBlock",
                  text: "This is a test notification to verify your webhook is working correctly.",
                  wrap: true,
                  spacing: "Small"
                },
                {
                  type: "FactSet",
                  facts: [
                    { title: "Status:", value: "Testing" },
                    { title: "Time:", value: new Date().toLocaleString('en-US', {
                      timeZone: 'Asia/Jerusalem',
                      year: 'numeric',
                      month: '2-digit',
                      day: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                      timeZoneName: 'short'
                    })}
                  ],
                  spacing: "Medium"
                }
              ]
            }
          }
        ]
      };

      console.log('Power Automate payload:', JSON.stringify(powerAutomatePayload, null, 2));

      try {
        const response = await fetch(webhook.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(powerAutomatePayload)
        });

        const responseText = await response.text();
        console.log('Power Automate response status:', response.status, response.statusText);
        console.log('Power Automate response body:', responseText);

        if (response.ok) {
          console.log('✅ Power Automate webhook sent successfully!');
          return {
            success: true,
            message: 'Test message sent successfully to Power Automate'
          };
        } else {
          console.error('❌ Power Automate webhook failed');
          return {
            success: false,
            message: `Power Automate webhook failed: ${response.status} - ${responseText}`
          };
        }
      } catch (error: any) {
        console.error('Power Automate error:', error.message);
        return {
          success: false,
          message: `Error sending to Power Automate: ${error.message}`
        };
      }
    }

    // For MS Teams, try the simplest possible format first
    if (isMSTeamsWebhook(webhook.url)) {
      console.log('\n--- Attempting simple text message to MS Teams ---');

      const simplePayload = {
        text: "🧪 **Test from Support Toolbox**\n\nThis is a test notification to verify your webhook is working correctly.\n\nIf you see this message, your webhook is configured properly!"
      };

      console.log('Simple payload:', JSON.stringify(simplePayload, null, 2));

      try {
        const simpleResponse = await fetch(webhook.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(simplePayload)
        });

        const simpleResponseText = await simpleResponse.text();
        console.log('Simple test response status:', simpleResponse.status, simpleResponse.statusText);
        console.log('Simple test response body:', simpleResponseText);

        if (simpleResponse.ok) {
          console.log('✅ Simple text message sent successfully!');
          return {
            success: true,
            message: 'Test message sent successfully to MS Teams'
          };
        } else {
          console.error('❌ Simple text message failed');
        }
      } catch (simpleError: any) {
        console.error('Simple message error:', simpleError.message);
      }

      // If simple fails, try MessageCard format
      console.log('\n--- Attempting MessageCard format ---');
      const messageCard = {
        "@type": "MessageCard",
        "@context": "https://schema.org/extensions",
        summary: "Test from Support Toolbox",
        themeColor: "0078D4",
        title: "🧪 Test Notification",
        text: "This is a test notification from Support Toolbox webhook system.",
        sections: [
          {
            facts: [
              { name: "Status:", value: "Testing" },
              { name: "System:", value: "Support Toolbox" }
            ]
          }
        ]
      };

      console.log('MessageCard payload:', JSON.stringify(messageCard, null, 2));

      const cardResponse = await fetch(webhook.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(messageCard)
      });

      const cardResponseText = await cardResponse.text();
      console.log('MessageCard response status:', cardResponse.status, cardResponse.statusText);
      console.log('MessageCard response body:', cardResponseText);

      if (cardResponse.ok) {
        console.log('✅ MessageCard sent successfully!');
        return {
          success: true,
          message: 'Test MessageCard sent successfully to MS Teams'
        };
      } else {
        console.error('❌ MessageCard failed:', cardResponseText);
        return {
          success: false,
          message: `MS Teams webhook failed: ${cardResponse.status} - ${cardResponseText}`
        };
      }
    }

    // For non-MS Teams webhooks, use the standard payload
    console.log('\n--- Sending to generic webhook ---');
    const testPayload: WebhookPayload = {
      event: 'test.webhook',
      timestamp: new Date().toISOString(),
      data: {
        actionType: 'TEST',
        entityType: 'Webhook',
        userEmail: 'system',
        details: 'This is a test notification from Support Toolbox webhook system.'
      }
    };

    // Skip event filtering for test webhooks by passing true
    const success = await sendWebhookNotification(webhook, testPayload, true);

    if (success) {
      return {
        success: true,
        message: 'Test webhook sent successfully'
      };
    } else {
      return {
        success: false,
        message: 'Failed to send test webhook. Check the webhook URL and configuration.'
      };
    }
  } catch (error: any) {
    console.error('Test webhook error:', error);
    console.error('Error stack:', error.stack);
    return {
      success: false,
      message: `Error sending test webhook: ${error.message}`
    };
  }
}
