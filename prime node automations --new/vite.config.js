import { defineConfig } from 'vite'
import { resolve } from 'path'
import nodemailer from 'nodemailer'

const otpStore = new Map();
const projectStore = [];

function otpApiPlugin() {
  return {
    name: 'otp-api-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url ? req.url.split('?')[0] : '';
        
        if (url === '/api/projects' && req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json');
          return res.end(JSON.stringify({ success: true, projects: projectStore }));
        }

        if (url === '/api/projects' && req.method === 'POST') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', () => {
            try {
              const newProj = JSON.parse(body || '{}');
              if (newProj && newProj.name) {
                projectStore.unshift(newProj);
              }
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ success: true, projects: projectStore }));
            } catch (err) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ error: err.message }));
            }
          });
          return;
        }

        if (url === '/api/projects' && req.method === 'DELETE') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', () => {
            try {
              const { id, userEmail } = JSON.parse(body || '{}');
              if (id) {
                const idx = projectStore.findIndex(p => p.id === id);
                if (idx !== -1) projectStore.splice(idx, 1);
              } else if (userEmail) {
                const target = userEmail.toLowerCase().trim();
                for (let i = projectStore.length - 1; i >= 0; i--) {
                  const pEmail = (projectStore[i].contactEmail || '').toLowerCase().trim();
                  const pName = (projectStore[i].contactName || '').toLowerCase().trim();
                  if (pEmail.includes(target) || pName.includes(target)) {
                    projectStore.splice(i, 1);
                  }
                }
              }
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ success: true, projects: projectStore }));
            } catch (err) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ error: err.message }));
            }
          });
          return;
        }
        
        if (url === '/api/send-otp' && req.method === 'POST') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', async () => {
            try {
              const { email, name } = JSON.parse(body || '{}');
              if (!email || !email.includes('@')) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Valid email address is required' }));
              }

              const cleanEmail = email.toLowerCase().trim();
              const otp = Math.floor(100000 + Math.random() * 900000).toString();
              const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes

              otpStore.set(cleanEmail, {
                otp,
                expiresAt,
                used: false
              });

              const transporter = nodemailer.createTransport({
                service: 'gmail',
                auth: {
                  user: 'primenodeautomations@gmail.com',
                  pass: 'abubhwhbcucynqpf'
                }
              });

              const displayName = name ? name.trim() : 'User';

              await transporter.sendMail({
                from: '"Prime Node Automations" <primenodeautomations@gmail.com>',
                to: cleanEmail,
                subject: `${otp} is your Prime Node Automations verification code`,
                html: `
                  <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 28px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #FAF8F5; color: #0F172A;">
                    <div style="text-align: center; margin-bottom: 24px;">
                      <h2 style="font-size: 22px; font-weight: 700; color: #0F172A; margin: 0; letter-spacing: -0.5px;">prime node <span style="font-size: 13px; font-weight: 500; color: #3B82F6; text-transform: uppercase; letter-spacing: 2px;">AUTOMATIONS</span></h2>
                    </div>

                    <div style="background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 24px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.04);">
                      <h3 style="font-size: 18px; font-weight: 600; color: #0F172A; margin-top: 0; margin-bottom: 12px;">Email Verification Code</h3>
                      <p style="font-size: 15px; color: #475569; margin-bottom: 20px; line-height: 1.5;">Hello <strong>${displayName}</strong>,</p>
                      <p style="font-size: 15px; color: #475569; margin-bottom: 20px; line-height: 1.5;">Thank you for registering with Prime Node Automations. Enter the following 6-digit verification code to complete your workspace setup:</p>
                      
                      <div style="background: linear-gradient(135deg, #0F172A 0%, #1E293B 100%); color: #60A5FA; font-family: 'JetBrains Mono', monospace, monospace; font-size: 36px; font-weight: 700; letter-spacing: 12px; text-align: center; padding: 20px; border-radius: 10px; margin: 24px 0; border: 1px solid #334155;">
                        ${otp}
                      </div>

                      <div style="background-color: #EFF6FF; border-left: 4px solid #3B82F6; padding: 14px 16px; border-radius: 6px;">
                        <p style="margin: 0; font-size: 13px; color: #1E40AF; line-height: 1.5;">
                          ⏳ <strong>This code is valid for 5 minutes only and can be used only once.</strong>
                        </p>
                      </div>
                    </div>

                    <div style="text-align: center; margin-top: 24px; font-size: 12px; color: #94A3B8;">
                      <p style="margin: 0;">If you did not request this verification code, please ignore this email.</p>
                      <p style="margin: 4px 0 0 0;">© ${new Date().getFullYear()} Prime Node Automations. All rights reserved.</p>
                    </div>
                  </div>
                `
              });

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true, message: 'Verification code sent to your email.' }));
            } catch (err) {
              console.error('Error sending OTP email:', err);
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Failed to send OTP email: ' + err.message }));
            }
          });
          return;
        }

        if (url === '/api/verify-otp' && req.method === 'POST') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', () => {
            try {
              const { email, otp } = JSON.parse(body || '{}');
              const cleanEmail = (email || '').toLowerCase().trim();
              const cleanOtp = (otp || '').toString().trim();

              res.setHeader('Content-Type', 'application/json');

              const record = otpStore.get(cleanEmail);

              if (!record) {
                res.statusCode = 400;
                return res.end(JSON.stringify({ error: 'No verification code was requested for this email address.' }));
              }

              if (record.used) {
                res.statusCode = 400;
                return res.end(JSON.stringify({ error: 'This verification code has already been used.' }));
              }

              if (Date.now() > record.expiresAt) {
                res.statusCode = 400;
                return res.end(JSON.stringify({ error: 'Verification code has expired (5-minute limit). Please click Resend OTP for a new code.' }));
              }

              if (record.otp !== cleanOtp) {
                res.statusCode = 400;
                return res.end(JSON.stringify({ error: 'Invalid verification code. Please check your email and try again.' }));
              }

              record.used = true;
              return res.end(JSON.stringify({ success: true, message: 'OTP verified successfully.' }));
            } catch (err) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: err.message }));
            }
          });
          return;
        }

        if (url === '/api/send-quote' && req.method === 'POST') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', async () => {
            try {
              const { service, projectName, contactName, contactEmail, contactPhone, detailedDescription, requestId } = JSON.parse(body || '{}');

              if (!contactName || !contactEmail || !contactPhone || !detailedDescription) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'All contact details and description are required.' }));
              }

              const trackingToken = requestId || `req_pn_${Math.random().toString(36).substring(2, 11)}`;

              const transporter = nodemailer.createTransport({
                service: 'gmail',
                auth: {
                  user: 'primenodeautomations@gmail.com',
                  pass: 'abubhwhbcucynqpf'
                }
              });

              await transporter.sendMail({
                from: '"Prime Node Automations Quotes" <primenodeautomations@gmail.com>',
                to: 'bharadwajkolluru555@gmail.com, primenodeautomations@gmail.com',
                replyTo: contactEmail,
                subject: `📋 NEW QUOTE REQUEST [${trackingToken}]: ${service} (${projectName || contactName})`,
                html: `
                  <div style="font-family: 'Inter', -apple-system, sans-serif; max-width: 600px; margin: 0 auto; padding: 28px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #FAF8F5; color: #0F172A;">
                    <div style="text-align: center; margin-bottom: 24px;">
                      <h2 style="font-size: 22px; font-weight: 700; color: #0F172A; margin: 0;">prime node <span style="font-size: 13px; color: #3B82F6; text-transform: uppercase;">AUTOMATIONS</span></h2>
                      <p style="font-size: 14px; color: #64748B; margin-top: 4px;">New Client Service Quote Request (ID: <code style="color:#2563EB;">${trackingToken}</code>)</p>
                    </div>

                    <div style="background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 24px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.04);">
                      <h3 style="font-size: 18px; font-weight: 600; color: #0F172A; margin-top: 0; margin-bottom: 16px; border-bottom: 2px solid #3B82F6; padding-bottom: 8px;">Requested Service Details</h3>
                      
                      <div style="margin-bottom: 12px;">
                        <strong style="color: #475569; font-size: 13px; text-transform: uppercase;">Selected Service:</strong>
                        <div style="font-size: 16px; font-weight: 700; color: #2563EB; margin-top: 2px;">${service || 'Custom Service'}</div>
                      </div>

                      <div style="margin-bottom: 16px;">
                        <strong style="color: #475569; font-size: 13px; text-transform: uppercase;">Project Title:</strong>
                        <div style="font-size: 15px; font-weight: 600; color: #0F172A; margin-top: 2px;">${projectName || 'N/A'}</div>
                      </div>

                      <h4 style="font-size: 15px; font-weight: 600; color: #0F172A; margin-top: 20px; margin-bottom: 12px; border-top: 1px solid #F1F5F9; padding-top: 16px;">Client Contact Information</h4>
                      <table style="width: 100%; font-size: 14px; border-collapse: collapse;">
                        <tr><td style="padding: 6px 0; color: #64748B;">Client Name:</td><td style="padding: 6px 0; font-weight: 600; color: #0F172A;">${contactName}</td></tr>
                        <tr><td style="padding: 6px 0; color: #64748B;">Email Address:</td><td style="padding: 6px 0; font-weight: 600; color: #2563EB;"><a href="mailto:${contactEmail}" style="color: #2563EB; text-decoration: none;">${contactEmail}</a></td></tr>
                        <tr><td style="padding: 6px 0; color: #64748B;">Contact Number:</td><td style="padding: 6px 0; font-weight: 600; color: #0F172A;">${contactPhone}</td></tr>
                      </table>

                      <h4 style="font-size: 15px; font-weight: 600; color: #0F172A; margin-top: 20px; margin-bottom: 12px; border-top: 1px solid #F1F5F9; padding-top: 16px;">Detailed Description of Requested Services</h4>
                      <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; padding: 16px; border-radius: 8px; font-size: 14px; line-height: 1.6; color: #334155; white-space: pre-wrap;">${detailedDescription}</div>
                    </div>

                    <div style="text-align: center; margin-top: 20px; font-size: 12px; color: #94A3B8;">
                      Sent automatically from Prime Node Automations Client Dashboard.
                    </div>
                  </div>
                `
              });

              projectStore.unshift({
                id: trackingToken,
                name: projectName || service || 'New Project',
                service: service || 'Custom Web Application',
                description: detailedDescription || '',
                contactName,
                contactEmail,
                contactPhone,
                status: 'Developing',
                date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
              });

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true, message: 'Quote request sent successfully.', projects: projectStore }));
            } catch (err) {
              console.error('Error sending quote email:', err);
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Failed to send quote email: ' + err.message }));
            }
          });
          return;
        }

        next();
      });
    }
  };
}

export default defineConfig({
  plugins: [otpApiPlugin()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    allowedHosts: true
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        login: resolve(import.meta.dirname, 'login.html'),
        signup: resolve(import.meta.dirname, 'signup.html'),
        dashboard: resolve(import.meta.dirname, 'dashboard.html')
      }
    }
  }
})
