import sgMail from '@sendgrid/mail';

const sendGridConfigured = !!process.env.SENDGRID_API_KEY;

if (sendGridConfigured) {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
}

interface EmailParams {
  to: string;
  from: string;
  subject: string;
  text?: string;
  html?: string;
}

export async function sendEmail(params: EmailParams): Promise<boolean> {
  if (!sendGridConfigured) {
    console.warn('SendGrid not configured. Email would be sent to:', params.to);
    console.warn('Subject:', params.subject);
    return false;
  }
  
  try {
    await sgMail.send({
      to: params.to,
      from: params.from,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
    return true;
  } catch (error) {
    console.error('SendGrid email error:', error);
    return false;
  }
}

export async function sendPasswordResetEmail(
  userEmail: string, 
  resetToken: string, 
  baseUrl: string
): Promise<boolean> {
  const resetUrl = `${baseUrl}/reset-password?token=${resetToken}`;
  
  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Password Reset Request</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background-color: #f8f9fa; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
        .content { background-color: #ffffff; padding: 30px; border: 1px solid #e9ecef; }
        .footer { background-color: #f8f9fa; padding: 20px; text-align: center; border-radius: 0 0 8px 8px; font-size: 12px; color: #6c757d; }
        .btn { display: inline-block; padding: 12px 24px; background-color: #007bff; color: white; text-decoration: none; border-radius: 4px; margin: 20px 0; }
        .btn:hover { background-color: #0056b3; }
        .warning { background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 4px; margin: 20px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Support Toolbox</h1>
          <h2>Password Reset Request</h2>
        </div>
        
        <div class="content">
          <p>Hello,</p>
          
          <p>You have requested to reset your password for your Support Toolbox account. Click the button below to reset your password:</p>
          
          <div style="text-align: center;">
            <a href="${resetUrl}" class="btn">Reset Your Password</a>
          </div>
          
          <p>Or copy and paste this link into your browser:</p>
          <p style="word-break: break-all; background-color: #f8f9fa; padding: 10px; border-radius: 4px;">
            ${resetUrl}
          </p>
          
          <div class="warning">
            <strong>Security Notice:</strong>
            <ul>
              <li>This link will expire in 15 minutes for security purposes</li>
              <li>If you didn't request this password reset, please ignore this email</li>
              <li>Never share this link with anyone</li>
            </ul>
          </div>
          
          <p>If you're having trouble with the button above, you can also reset your password by visiting the login page and clicking "Forgot your password?"</p>
        </div>
        
        <div class="footer">
          <p>This email was sent from Support Toolbox. If you didn't request this password reset, please contact your administrator.</p>
          <p>&copy; ${new Date().getFullYear()} Support Toolbox. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const textContent = `
Support Toolbox - Password Reset Request

Hello,

You have requested to reset your password for your Support Toolbox account.

Reset your password by visiting this link:
${resetUrl}

Security Notice:
- This link will expire in 15 minutes for security purposes
- If you didn't request this password reset, please ignore this email
- Never share this link with anyone

If you're having trouble with the link above, you can also reset your password by visiting the login page and clicking "Forgot your password?"

This email was sent from Support Toolbox. If you didn't request this password reset, please contact your administrator.

© ${new Date().getFullYear()} Support Toolbox. All rights reserved.
  `;

  return await sendEmail({
    to: userEmail,
    from: 'noreply@supporttoolbox.com', // You may need to verify this domain in SendGrid
    subject: 'Support Toolbox - Password Reset Request',
    text: textContent,
    html: htmlContent
  });
}