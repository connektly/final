<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Visionary CRM & Connect

This project runs as a standalone React + Vite + Express application for WhatsApp operations, CRM workflows, onboarding, and internal dashboards.

## Run Locally

Prerequisites: Node.js

1. Install dependencies:
   `npm install`
2. Configure the required values in your local env file:
   `WHATSAPP_CLOUD_API_ACCESS_TOKEN`
   `WHATSAPP_PHONE_NUMBER_ID`
   `WHATSAPP_BUSINESS_ACCOUNT_ID`
   `WHATSAPP_WEBHOOK_VERIFY_TOKEN`
3. Start the app:
   `npm run dev`
4. Open:
   `http://127.0.0.1:3000`

## Deploy On Render

This repo can be deployed as a single Node web service on Render. The Express server serves both the webhook endpoints and the built frontend.

Files included for Render:
- `render.yaml`
- `package.json` with `npm run start`

Recommended Render setup:
1. Create a new Web Service from this repo.
2. Render should detect `render.yaml` automatically.
3. Set these environment variables in Render:
   `APP_URL`
   `WHATSAPP_WEBHOOK_VERIFY_TOKEN`
   `WHATSAPP_CLOUD_API_ACCESS_TOKEN`
   `WHATSAPP_PHONE_NUMBER_ID`
   `WHATSAPP_BUSINESS_ACCOUNT_ID`
   `FIREBASE_SERVICE_ACCOUNT_JSON`
4. Deploy the service.
5. Use your Render URL as the Meta webhook callback:
   `https://<your-render-domain>/api/wa/webhook`
6. In the Meta app webhook configuration, make sure the WhatsApp subscription includes the `calls` field in addition to standard message events.

Notes:
- The production server uses `PORT` from Render automatically.
- Health check endpoint: `/api/health`
- For inbound WhatsApp replies and live call events to appear in the app, the Render service must point to the same Firebase project/database used by the frontend and have Firebase Admin credentials available through `FIREBASE_SERVICE_ACCOUNT_JSON` or `FIREBASE_SERVICE_ACCOUNT_PATH`.
