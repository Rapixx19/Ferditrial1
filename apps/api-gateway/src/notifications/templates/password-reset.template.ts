/**
 * Password Reset Email Template
 */

export const passwordResetHtml = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reset Your Password</title>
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
      font-size: 16px;
      margin: 16px 0;
    }
    .button:hover {
      background-color: #1d4ed8;
    }
    .warning-box {
      background-color: #fef3c7;
      border: 1px solid #f59e0b;
      border-radius: 6px;
      padding: 16px;
      margin: 20px 0;
    }
    .warning-box p {
      margin: 0;
      font-size: 14px;
      color: #92400e;
    }
    .security-notice {
      background-color: #fee2e2;
      border: 1px solid #ef4444;
      border-radius: 6px;
      padding: 16px;
      margin: 20px 0;
    }
    .security-notice p {
      margin: 0;
      font-size: 14px;
      color: #991b1b;
    }
    .expiry-notice {
      font-size: 14px;
      color: #6b7280;
      text-align: center;
      margin: 16px 0;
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
      <div class="email-header">
        <h1>Reset Your Password</h1>
      </div>
      <div class="email-body">
        <p>Hello {{userName}},</p>
        <p>We received a request to reset the password for your account. Click the button below to create a new password:</p>

        <p style="text-align: center;">
          <a href="{{resetLink}}" class="button">Reset Password</a>
        </p>

        <p class="expiry-notice">
          This link will expire in <strong>{{expirationTime}}</strong>.
        </p>

        <div class="warning-box">
          <p><strong>Didn't request this?</strong></p>
          <p>If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.</p>
        </div>

        <div class="security-notice">
          <p><strong>Security Notice:</strong></p>
          <p>Never share your password or this reset link with anyone. {{companyName}} will never ask for your password via email or phone.</p>
        </div>

        <p style="font-size: 13px; color: #6b7280; margin-top: 24px;">
          If the button doesn't work, copy and paste this link into your browser:<br>
          <a href="{{resetLink}}" style="color: #2563eb; word-break: break-all;">{{resetLink}}</a>
        </p>
      </div>
      <div class="email-footer">
        <p><strong>{{companyName}}</strong></p>
        <p style="margin: 8px 0 0 0; font-size: 12px;">
          This email was sent to {{recipientEmail}}
        </p>
      </div>
    </div>
  </div>
</body>
</html>
`;

export const passwordResetText = `
Hello {{userName}},

We received a request to reset the password for your account.

Click the link below to create a new password:
{{resetLink}}

This link will expire in {{expirationTime}}.

DIDN'T REQUEST THIS?
If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.

SECURITY NOTICE:
Never share your password or this reset link with anyone. {{companyName}} will never ask for your password via email or phone.

{{companyName}}
This email was sent to {{recipientEmail}}
`;
