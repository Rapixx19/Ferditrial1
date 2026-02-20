/**
 * Email verification template
 * Used when a user needs to verify their email address
 */

/**
 * Base HTML email wrapper with consistent styling
 */
const baseHtmlWrapper = (content: string): string => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verify Your Email</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      line-height: 1.6;
      color: #333333;
      margin: 0;
      padding: 0;
      background-color: #f5f5f5;
    }
    .email-container {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    }
    .email-header {
      background-color: #2563eb;
      color: #ffffff;
      padding: 24px;
      text-align: center;
    }
    .email-header h1 {
      margin: 0;
      font-size: 24px;
      font-weight: 600;
    }
    .email-body {
      padding: 32px 24px;
    }
    .email-footer {
      background-color: #f9fafb;
      padding: 24px;
      text-align: center;
      font-size: 14px;
      color: #6b7280;
      border-top: 1px solid #e5e7eb;
    }
    .button {
      display: inline-block;
      padding: 14px 32px;
      background-color: #2563eb;
      color: #ffffff;
      text-decoration: none;
      border-radius: 6px;
      font-weight: 600;
      margin: 16px 0;
    }
    .button:hover {
      background-color: #1d4ed8;
    }
    .warning-text {
      color: #6b7280;
      font-size: 13px;
      margin-top: 24px;
      padding: 12px;
      background-color: #f9fafb;
      border-radius: 6px;
    }
    @media only screen and (max-width: 600px) {
      .email-body {
        padding: 24px 16px;
      }
    }
  </style>
</head>
<body>
  <div style="padding: 20px;">
    <div class="email-container">
      ${content}
      <div class="email-footer">
        <p>{{companyName}}</p>
        <p style="margin: 8px 0 0 0; font-size: 12px;">
          This email was sent to {{recipientEmail}}
        </p>
      </div>
    </div>
  </div>
</body>
</html>
`;

export const emailVerificationHtml = baseHtmlWrapper(`
  <div class="email-header">
    <h1>Verify Your Email</h1>
  </div>
  <div class="email-body">
    <p>Hello {{userName}},</p>
    <p>Thank you for signing up! Please verify your email address to activate your account and get started.</p>

    <p style="text-align: center;">
      <a href="{{verificationLink}}" class="button">Verify Email Address</a>
    </p>

    <p>Or copy and paste this link into your browser:</p>
    <p style="word-break: break-all; color: #2563eb; font-size: 14px;">{{verificationLink}}</p>

    <div class="warning-text">
      <p style="margin: 0;"><strong>This link will expire in {{expirationTime}}.</strong></p>
      <p style="margin: 8px 0 0 0;">If you didn't create an account, you can safely ignore this email.</p>
    </div>
  </div>
`);

export const emailVerificationText = `
Hello {{userName}},

Thank you for signing up! Please verify your email address to activate your account and get started.

Click the link below to verify your email:
{{verificationLink}}

This link will expire in {{expirationTime}}.

If you didn't create an account, you can safely ignore this email.

{{companyName}}
`;
