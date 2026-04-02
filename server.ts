import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import axios from "axios";
import http from "http";
import admin from "firebase-admin";
import fs from "fs";
import multer from "multer";
import * as dotenv from "dotenv";

import { getFirestore } from "firebase-admin/firestore";

dotenv.config({ path: ".env" });
dotenv.config({ path: ".env.local", override: true });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Firebase Admin
const firebaseConfigPath = path.join(process.cwd(), 'firebase-applet-config.json');
let db: any;

const normalizePhoneDigits = (value: any) => String(value || "").replace(/\D/g, "");

const phonesMatch = (left: any, right: any) => {
  const normalizedLeft = normalizePhoneDigits(left);
  const normalizedRight = normalizePhoneDigits(right);
  if (!normalizedLeft || !normalizedRight) return false;
  return normalizedLeft === normalizedRight || normalizedLeft.endsWith(normalizedRight) || normalizedRight.endsWith(normalizedLeft);
};

const normalizeCallEventToken = (value: any) => String(value || "").toLowerCase().replace(/[\s-]+/g, "_");

const getFirebaseAdminCredential = () => {
  const normalizeServiceAccount = (serviceAccount: any) => {
    if (serviceAccount?.private_key) {
      serviceAccount.private_key = String(serviceAccount.private_key).replace(/\\n/g, "\n");
    }
    return serviceAccount;
  };

  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const serviceAccountPath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS;

  if (serviceAccountJson) {
    try {
      return admin.credential.cert(normalizeServiceAccount(JSON.parse(serviceAccountJson)));
    } catch (error) {
      console.error("Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON:", error);
    }
  }

  if (serviceAccountPath) {
    try {
      if (!fs.existsSync(serviceAccountPath)) {
        console.error(`Firebase service account file not found: ${serviceAccountPath}`);
        return null;
      }

      const serviceAccount = normalizeServiceAccount(JSON.parse(fs.readFileSync(serviceAccountPath, "utf8")));
      return admin.credential.cert(serviceAccount);
    } catch (error) {
      console.error("Failed to load Firebase service account file:", error);
    }
  }

  return null;
};

const firebaseAdminCredential = getFirebaseAdminCredential();

if (fs.existsSync(firebaseConfigPath)) {
  const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));
  const app = admin.initializeApp({
    projectId: firebaseConfig.projectId,
    ...(firebaseAdminCredential ? { credential: firebaseAdminCredential } : {})
  });
  db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  console.log(
    firebaseAdminCredential
      ? "Firebase Admin initialized with explicit service account credentials."
      : "Firebase Admin initialized without explicit credentials. Set FIREBASE_SERVICE_ACCOUNT_PATH or GOOGLE_APPLICATION_CREDENTIALS if webhook-side Firestore access fails."
  );
} else {
  const app = admin.initializeApp(
    firebaseAdminCredential
      ? { credential: firebaseAdminCredential }
      : undefined
  );
  db = admin.firestore(app);
}

const extractInboundWhatsappEvents = (body: any) => {
  const events: Array<{
    entryId?: string;
    changeField?: string;
    message: any;
    contact: any;
    metadata: any;
  }> = [];

  for (const entry of body?.entry || []) {
    for (const change of entry?.changes || []) {
      const value = change?.value;
      const metadata = value?.metadata;
      const contacts = Array.isArray(value?.contacts) ? value.contacts : [];
      const messages = Array.isArray(value?.messages) ? value.messages : [];
      const calls = Array.isArray(value?.calls) ? value.calls : [];

      for (const message of messages) {
        const matchingContact = contacts.find((contact: any) => contact?.wa_id === message?.from) || contacts[0] || null;
        events.push({
          entryId: entry?.id,
          changeField: change?.field,
          message,
          contact: matchingContact,
          metadata
        });
      }

      for (const call of calls) {
        const businessNumber = metadata?.display_phone_number || "";
        const callFrom = call?.from || "";
        const callTo = call?.to || "";
        const matchingContact =
          contacts.find((contact: any) => phonesMatch(contact?.wa_id, callFrom) || phonesMatch(contact?.wa_id, callTo)) ||
          contacts[0] ||
          null;
        const participantWaId =
          matchingContact?.wa_id ||
          (phonesMatch(callFrom, businessNumber) ? callTo : "") ||
          (phonesMatch(callTo, businessNumber) ? callFrom : "") ||
          call?.wa_id ||
          callFrom ||
          callTo ||
          "";
        events.push({
          entryId: entry?.id,
          changeField: change?.field,
          message: {
            ...call,
            id: call?.id || `wa-call-${participantWaId || Date.now()}`,
            from: participantWaId,
            timestamp: call?.timestamp || Math.floor(Date.now() / 1000).toString(),
            type: "call",
            call,
          },
          contact: matchingContact,
          metadata
        });
      }
    }
  }

  return events;
};

const getWebhookCallLabel = (direction: "incoming" | "outgoing", status: "ringing" | "missed" | "ongoing" | "ended" | "failed") => {
  if (status === "missed") return direction === "incoming" ? "Missed voice call" : "Missed outgoing call";
  if (status === "ringing") return direction === "incoming" ? "Incoming voice call" : "Outgoing voice call";
  if (status === "failed") return direction === "incoming" ? "Incoming call failed" : "Outgoing call failed";
  if (status === "ended") return direction === "incoming" ? "Completed incoming call" : "Completed outgoing call";
  return direction === "incoming" ? "Incoming voice call" : "Outgoing voice call";
};

const inferWebhookCallDirection = (message: any, contact: any, metadata: any): "incoming" | "outgoing" => {
  const callPayload = message?.call || message || {};
  const contactWaId = contact?.wa_id || "";
  const callFrom = callPayload?.from || message?.from || "";
  const callTo = callPayload?.to || message?.to || "";
  const businessNumber = metadata?.display_phone_number || "";
  const directionHints = `${callPayload?.direction || ""} ${message?.direction || ""}`.toLowerCase();
  const directionToken = normalizeCallEventToken(callPayload?.direction || message?.direction || "");

  if (directionToken === "user_initiated") {
    return "incoming";
  }

  if (directionToken === "business_initiated") {
    return "outgoing";
  }

  if (contactWaId) {
    if (phonesMatch(callFrom, contactWaId) && !phonesMatch(callTo, contactWaId)) {
      return "incoming";
    }
    if (phonesMatch(callTo, contactWaId) && !phonesMatch(callFrom, contactWaId)) {
      return "outgoing";
    }
  }

  if (businessNumber) {
    if (phonesMatch(callTo, businessNumber) && !phonesMatch(callFrom, businessNumber)) {
      return "incoming";
    }
    if (phonesMatch(callFrom, businessNumber) && !phonesMatch(callTo, businessNumber)) {
      return "outgoing";
    }
  }

  return /outgoing|dialed|agent/.test(directionHints) ? "outgoing" : "incoming";
};

const inferWebhookCallStatus = (
  message: any,
  direction: "incoming" | "outgoing",
  lowerText: string,
  structuredMeta: string
): "ringing" | "missed" | "ongoing" | "ended" | "failed" => {
  const callPayload = message?.call || message || {};
  const eventToken = normalizeCallEventToken(callPayload?.event || message?.event || "");
  const statusText = [
    callPayload?.status,
    callPayload?.direction,
    callPayload?.event,
    message?.status,
    message?.direction,
    message?.event,
    lowerText,
    structuredMeta
  ].filter(Boolean).join(" ").toLowerCase();

  if (["timeout", "missed", "no_answer", "not_answered", "unanswered"].includes(eventToken) || /missed|unanswered|not answered|no answer|timeout/.test(statusText)) {
    return "missed";
  }

  if (["connect", "pre_accept", "offer", "ringing", "invite", "alerting", "user_initiated"].includes(eventToken) || /ringing|offer|incoming|user initiated/.test(statusText)) {
    return "ringing";
  }

  if (["accept", "accepted", "answer", "answered", "ongoing", "connected"].includes(eventToken) || /accepted|answered|ongoing|in progress/.test(statusText)) {
    return "ongoing";
  }

  if (["reject", "rejected", "decline", "declined", "busy", "unavailable", "failed", "fail"].includes(eventToken) || /failed|declined|rejected|busy|unavailable/.test(statusText)) {
    return direction === "incoming" ? "missed" : "failed";
  }

  if (["terminate", "terminated", "hangup", "hang_up", "end", "ended", "disconnect", "disconnected", "complete", "completed", "finish", "finished"].includes(eventToken) || /ended|completed|finished|disconnect|hangup|terminated/.test(statusText)) {
    return "ended";
  }

  return "ringing";
};

const inferCallInfoFromWebhookMessage = (message: any, contact: any, metadata: any) => {
  const lowerText = [
    message?.text?.body,
    message?.button?.text,
    message?.interactive?.button_reply?.title,
    message?.interactive?.list_reply?.title,
    message?.caption,
    message?.system?.body,
    message?.call?.status,
    message?.call?.direction,
    message?.call?.event,
    message?.event,
    message?.unsupported?.title,
    message?.unsupported?.description,
    Array.isArray(message?.errors)
      ? message.errors.map((error: any) => `${error?.title || ""} ${error?.message || ""}`.trim()).join(" ")
      : ""
  ].filter(Boolean).join(" ").toLowerCase();

  const structuredMeta = JSON.stringify({
    type: message?.type,
    call: message?.call,
    system: message?.system,
    unsupported: message?.unsupported,
    errors: message?.errors
  }).toLowerCase();

  const explicitCall =
    String(message?.type || "").toLowerCase() === "call" ||
    Boolean(message?.call);
  const keywordCall = /(missed voice call|incoming voice call|outgoing voice call|voice call|video call|missed call|incoming call|outgoing call)/.test(lowerText);
  const unsupportedCall = String(message?.type || "").toLowerCase() === "unsupported" && /call/.test(structuredMeta);

  if (!(explicitCall || keywordCall || unsupportedCall)) {
    return null;
  }

  const direction = inferWebhookCallDirection(message, contact, metadata);
  const status = inferWebhookCallStatus(message, direction, lowerText, structuredMeta);

  return {
    direction,
    status,
    label: getWebhookCallLabel(direction, status),
    mode: "voice" as const
  };
};

const GRAPH_VERSION = process.env.META_GRAPH_VERSION || "v21.0";
const APP_URL = (process.env.APP_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const INSTAGRAM_APP_ID = process.env.INSTAGRAM_APP_ID || process.env.FACEBOOK_APP_ID || "";
const INSTAGRAM_APP_SECRET = process.env.INSTAGRAM_APP_SECRET || process.env.FACEBOOK_APP_SECRET || "";
const INSTAGRAM_OAUTH_SCOPES = [
  "instagram_basic",
  "instagram_manage_messages",
  "pages_manage_metadata",
  "pages_show_list",
];
const instagramAuthStates = new Map<string, { userId: string; createdAt: number }>();

const base64UrlEncode = (value: string) =>
  Buffer.from(value, "utf8").toString("base64url");

const base64UrlDecode = (value: string) =>
  Buffer.from(value, "base64url").toString("utf8");

const createInstagramState = (userId: string) => {
  const nonce = Math.random().toString(36).slice(2);
  const state = base64UrlEncode(JSON.stringify({ userId, nonce, createdAt: Date.now() }));
  instagramAuthStates.set(state, { userId, createdAt: Date.now() });
  return state;
};

const consumeInstagramState = (rawState?: string | null) => {
  if (!rawState) return null;
  const stateRecord = instagramAuthStates.get(rawState);
  if (!stateRecord) return null;
  instagramAuthStates.delete(rawState);
  if (Date.now() - stateRecord.createdAt > 15 * 60 * 1000) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(rawState));
    if (parsed?.userId !== stateRecord.userId) {
      return null;
    }
    return stateRecord.userId;
  } catch {
    return null;
  }
};

const buildInstagramRedirectUrl = (status: "success" | "error", message: string) =>
  `${APP_URL}/whatsapp?tab=channel_status&channel=instagram&ig_status=${encodeURIComponent(status)}&ig_message=${encodeURIComponent(message)}`;

const exchangeInstagramCodeForUserToken = async (code: string) => {
  const response = await axios.get("https://graph.facebook.com/oauth/access_token", {
    params: {
      client_id: INSTAGRAM_APP_ID,
      client_secret: INSTAGRAM_APP_SECRET,
      redirect_uri: `${APP_URL}/api/ig/auth/callback`,
      code,
    },
  });

  return response.data?.access_token as string;
};

const exchangeForLongLivedUserToken = async (shortLivedToken: string) => {
  const response = await axios.get(`https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token`, {
    params: {
      grant_type: "fb_exchange_token",
      client_id: INSTAGRAM_APP_ID,
      client_secret: INSTAGRAM_APP_SECRET,
      fb_exchange_token: shortLivedToken,
    },
  });

  return {
    accessToken: response.data?.access_token as string,
    expiresIn: response.data?.expires_in as number | undefined,
  };
};

const findInstagramPageConnection = async (userToken: string) => {
  const pagesResponse = await axios.get(`https://graph.facebook.com/${GRAPH_VERSION}/me/accounts`, {
    params: {
      access_token: userToken,
      fields: "id,name,access_token,instagram_business_account{id,username,name,profile_picture_url}",
      limit: 50,
    },
  });

  const pages = Array.isArray(pagesResponse.data?.data) ? pagesResponse.data.data : [];
  const connectedPage = pages.find((page: any) => page.instagram_business_account?.id);

  if (!connectedPage) {
    return null;
  }

  return {
    pageId: connectedPage.id as string,
    pageName: connectedPage.name as string,
    pageAccessToken: connectedPage.access_token as string,
    instagramAccountId: connectedPage.instagram_business_account.id as string,
    instagramUsername: connectedPage.instagram_business_account.username as string | undefined,
    instagramName: connectedPage.instagram_business_account.name as string | undefined,
    instagramProfilePictureUrl: connectedPage.instagram_business_account.profile_picture_url as string | undefined,
  };
};

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = Number(process.env.PORT || 3000);
  const multipartUpload = multer({ storage: multer.memoryStorage() });

  // WebSocket Server
  const wss = new WebSocketServer({ noServer: true });
  const clients = new Set<WebSocket>();
  const clientSessions = new Map<WebSocket, { userId?: string; phoneNumberId?: string }>();
  const sendSocketJson = (client: WebSocket, payload: any) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(payload));
    }
  };

  const sendCallDiagnostic = (
    sessions: Array<[WebSocket, { userId?: string; phoneNumberId?: string }]>,
    payload: Record<string, any>
  ) => {
    sessions.forEach(([client]) => {
      sendSocketJson(client, {
        type: "call_diagnostics",
        payload: {
          timestamp: Date.now(),
          ...payload,
        },
      });
    });
  };

  wss.on("connection", (ws) => {
    clients.add(ws);
    clientSessions.set(ws, {});
    console.log("New WebSocket client connected");

    ws.on("message", (rawMessage) => {
      try {
        const payload = JSON.parse(String(rawMessage || ""));
        if (payload?.type === "register_dashboard") {
          const nextSession = {
            userId: typeof payload.userId === "string" && payload.userId ? payload.userId : undefined,
            phoneNumberId: typeof payload.phoneNumberId === "string" && payload.phoneNumberId ? payload.phoneNumberId : undefined,
          };
          clientSessions.set(ws, nextSession);
          sendSocketJson(ws, {
            type: "call_diagnostics",
            payload: {
              kind: "socket_registration",
              timestamp: Date.now(),
              userId: nextSession.userId || null,
              phoneNumberId: nextSession.phoneNumberId || null,
              note: "Dashboard registered for live call routing.",
            },
          });
        }
      } catch {
        // Ignore non-JSON client messages.
      }
    });

    ws.on("close", () => {
      clients.delete(ws);
       clientSessions.delete(ws);
      console.log("WebSocket client disconnected");
    });
  });

  server.on("upgrade", (request, socket, head) => {
    const pathname = new URL(request.url || "", `http://${request.headers.host}`).pathname;
    if (pathname === "/ws") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  app.use(express.json());

  app.get("/api/ig/auth/start", async (req, res) => {
    const userId = typeof req.query.uid === "string" ? req.query.uid : "";

    if (!INSTAGRAM_APP_ID || !INSTAGRAM_APP_SECRET) {
      return res.status(500).json({ error: "Instagram app credentials are not configured on the server." });
    }

    if (!userId) {
      return res.status(400).json({ error: "Missing uid query parameter." });
    }

    const authUrl = new URL(`https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth`);
    authUrl.searchParams.set("client_id", INSTAGRAM_APP_ID);
    authUrl.searchParams.set("redirect_uri", `${APP_URL}/api/ig/auth/callback`);
    authUrl.searchParams.set("scope", INSTAGRAM_OAUTH_SCOPES.join(","));
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("state", createInstagramState(userId));

    return res.redirect(authUrl.toString());
  });

  app.get("/api/ig/auth/callback", async (req, res) => {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const errorReason = typeof req.query.error_reason === "string" ? req.query.error_reason : "";
    const errorDescription = typeof req.query.error_description === "string" ? req.query.error_description : "";
    const userId = consumeInstagramState(typeof req.query.state === "string" ? req.query.state : null);

    if (errorReason || errorDescription) {
      return res.redirect(buildInstagramRedirectUrl("error", errorDescription || errorReason || "Instagram connection was cancelled."));
    }

    if (!userId) {
      return res.redirect(buildInstagramRedirectUrl("error", "Instagram login session expired. Please try again."));
    }

    if (!code) {
      return res.redirect(buildInstagramRedirectUrl("error", "Instagram login did not return an authorization code."));
    }

    try {
      const shortLivedToken = await exchangeInstagramCodeForUserToken(code);
      const longLivedToken = await exchangeForLongLivedUserToken(shortLivedToken);
      const connection = await findInstagramPageConnection(longLivedToken.accessToken);

      if (!connection) {
        return res.redirect(buildInstagramRedirectUrl("error", "No Instagram Business account was found on the connected Facebook Pages."));
      }

      await db.collection("users").doc(userId).set({
        channelConnections: {
          instagram: true,
        },
        instagramConnection: {
          connected: true,
          appId: INSTAGRAM_APP_ID,
          pageId: connection.pageId,
          pageName: connection.pageName,
          pageAccessToken: connection.pageAccessToken,
          userAccessToken: longLivedToken.accessToken,
          userTokenExpiresIn: longLivedToken.expiresIn || null,
          instagramAccountId: connection.instagramAccountId,
          instagramUsername: connection.instagramUsername || null,
          instagramName: connection.instagramName || null,
          instagramProfilePictureUrl: connection.instagramProfilePictureUrl || null,
          scopes: INSTAGRAM_OAUTH_SCOPES,
          connectedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        toolSetup: {
          instagram: true,
        },
      }, { merge: true });

      return res.redirect(buildInstagramRedirectUrl("success", "Instagram Business account connected successfully."));
    } catch (error: any) {
      console.error("Instagram OAuth callback failed:", error.response?.data || error.message);
      return res.redirect(buildInstagramRedirectUrl("error", "Instagram connection failed. Please verify your Meta app permissions and try again."));
    }
  });

  app.post("/api/webhooks/test", async (req, res) => {
    const { webhookUrl, payload } = req.body || {};

    if (!webhookUrl || typeof webhookUrl !== "string") {
      return res.status(400).json({ success: false, message: "A valid webhook URL is required." });
    }

    try {
      const parsedUrl = new URL(webhookUrl);
      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        return res.status(400).json({ success: false, message: "Webhook URL must start with http:// or https://." });
      }
    } catch {
      return res.status(400).json({ success: false, message: "Webhook URL is not valid." });
    }

    const samplePayload = payload || {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "1234567890",
          changes: [
            {
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "1234567890",
                  phone_number_id: "1234567890"
                },
                contacts: [
                  {
                    profile: {
                      name: "Test User"
                    },
                    wa_id: "1234567890"
                  }
                ],
                messages: [
                  {
                    from: "1234567890",
                    id: "wamid.test.webhook",
                    timestamp: Math.floor(Date.now() / 1000).toString(),
                    text: {
                      body: "This is a test message from Visionary Webhook Tester."
                    },
                    type: "text"
                  }
                ]
              },
              field: "messages"
            }
          ]
        }
      ]
    };

    try {
      const response = await axios.post(webhookUrl, samplePayload, {
        headers: {
          "Content-Type": "application/json"
        },
        timeout: 10000,
        validateStatus: () => true
      });

      const success = response.status >= 200 && response.status < 300;
      return res.status(success ? 200 : 502).json({
        success,
        status: response.status,
        message: `Destination responded with ${response.status} ${response.statusText}`
      });
    } catch (error: any) {
      return res.status(502).json({
        success: false,
        message: error.code === "ECONNABORTED"
          ? "Webhook test timed out after 10 seconds."
          : (error.message || "Failed to reach webhook URL")
      });
    }
  });

  // Webhook for WhatsApp
  app.get(["/api/wa/webhook", "/api/whatsapp/webhook", "/webhook"], (req, res) => {
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];
    const expectedToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || "whatsapp_webhook_token_123";

    console.log(`Webhook Verification Request - Mode: ${mode}, Token: ${token}, Expected: ${expectedToken}`);

    if (mode && token) {
      if (mode === "subscribe" && token === expectedToken) {
        console.log("WEBHOOK_VERIFIED successfully");
        res.status(200).send(challenge);
      } else {
        console.error("WEBHOOK_VERIFICATION_FAILED - Token mismatch");
        res.sendStatus(403);
      }
    } else {
      res.status(400).send("Missing mode or token");
    }
  });

  app.post(["/api/wa/webhook", "/api/whatsapp/webhook", "/webhook"], async (req, res) => {
    const body = req.body;
    console.log("Incoming WhatsApp Webhook:", JSON.stringify(body, null, 2));
    res.sendStatus(200); // Respond to Meta immediately to avoid timeouts

    if (body.object !== "whatsapp_business_account") {
      return;
    }

    const inboundEvents = extractInboundWhatsappEvents(body);

    if (!inboundEvents.length) {
      console.log("Webhook received, but no inbound messages were found in the payload.");
      return;
    }

    for (const event of inboundEvents) {
      const { message, contact, metadata } = event;
      const callInfo = inferCallInfoFromWebhookMessage(message, contact, metadata);

      const messageText =
        callInfo?.label ||
        message?.text?.body ||
        message?.button?.text ||
        message?.interactive?.button_reply?.title ||
        message?.interactive?.list_reply?.title ||
        message?.caption ||
        "Media/Unsupported Message";
      const messageTimestamp = Number.parseInt(String(message?.timestamp || Date.now()), 10);
      const normalizedTimestamp = Number.isNaN(messageTimestamp)
        ? Date.now()
        : messageTimestamp < 10_000_000_000
          ? messageTimestamp * 1000
          : messageTimestamp;
      const targetPhoneNumberId = String(metadata?.phone_number_id || "");

      if (!targetPhoneNumberId) {
        console.warn("Inbound message received without metadata.phone_number_id. Skipping user routing.");
        continue;
      }

      const payload = {
        type: "whatsapp_message",
        payload: {
          from: message?.from,
          text: messageText,
          timestamp: normalizedTimestamp,
          name: contact?.profile?.name || message?.from,
          id: message?.id,
          callInfo,
          callId: message?.call?.id || message?.id,
          callPayload: message?.call || (callInfo ? message : null),
          phoneNumberId: targetPhoneNumberId,
          businessNumber: metadata?.display_phone_number || ""
        }
      };

      const matchingClientSessions = Array.from(clientSessions.entries())
        .filter(([, session]) => session.phoneNumberId === targetPhoneNumberId);
      const routedUserIds = new Set<string>(matchingClientSessions.map(([, session]) => session.userId || "").filter(Boolean));
      let firestoreUsers: any[] = [];

      try {
        const usersSnapshot = await db.collection("users")
          .where("whatsappCredentials.phoneNumberId", "==", targetPhoneNumberId)
          .limit(10)
          .get();

        firestoreUsers = usersSnapshot.docs;
        firestoreUsers.forEach((userDoc) => routedUserIds.add(userDoc.id));
      } catch (err) {
        console.error("Error looking up inbound WhatsApp route in Firestore:", err);
      }

      if (!firestoreUsers.length && !matchingClientSessions.length) {
        console.warn(`Inbound message received for phone_number_id=${targetPhoneNumberId}, but no matching user workspace was found.`);
        continue;
      }

      if (matchingClientSessions.length) {
        sendCallDiagnostic(matchingClientSessions, {
          kind: "webhook_route",
          phoneNumberId: targetPhoneNumberId,
          businessNumber: metadata?.display_phone_number || "",
          callId: message?.call?.id || message?.id || null,
          callEvent: message?.call?.event || message?.event || null,
          callDirection: callInfo?.direction || null,
          callStatus: callInfo?.status || null,
          webhookDirection: message?.call?.direction || message?.direction || null,
          webhookStatus: message?.call?.status || message?.status || null,
          contactName: contact?.profile?.name || message?.from || "",
          contactPhone: message?.from || "",
          matchedClientSessions: matchingClientSessions.length,
          matchedFirestoreUsers: firestoreUsers.length,
          routedUserIds: Array.from(routedUserIds),
          note: firestoreUsers.length
            ? "Incoming call webhook reached this dashboard and matched a workspace route."
            : "Incoming call webhook reached this dashboard through live phone-number routing.",
        });
      }

      try {
        for (const userDoc of firestoreUsers) {
          const userData = userDoc.data();
          const userId = userDoc.id;
          const callLogId = message?.call?.id || message?.id || `call-${normalizedTimestamp}`;

          if (callInfo) {
            await db.collection("users").doc(userId).collection("callLogs").doc(callLogId).set({
              id: callLogId,
              callId: callLogId,
              contactName: contact?.profile?.name || message?.from || "",
              contactPhone: message?.from || "",
              direction: callInfo.direction,
              status: callInfo.status,
              label: callInfo.label,
              startedAt: normalizedTimestamp,
              ...(callInfo.status !== "ringing" ? { endedAt: normalizedTimestamp, durationSeconds: 0 } : {}),
              phoneNumberId: targetPhoneNumberId,
              businessPhoneNumber: metadata?.display_phone_number || "",
              source: "webhook",
              participants: [contact?.profile?.name || message?.from || ""],
              session: message?.call?.session || message?.session || null,
              rawCallPayload: message?.call || message
            }, { merge: true });
          }

          await db.collection("users").doc(userId).collection("messages").add({
            from: message?.from || "",
            to: metadata?.display_phone_number || "",
            text: messageText,
            timestamp: normalizedTimestamp,
            direction: "inbound",
            status: "RECEIVED",
            name: contact?.profile?.name || message?.from || "",
            phoneNumberId: targetPhoneNumberId,
            whatsappId: message?.id || "",
            ...(callInfo ? { messageKind: "call", callInfo, callPayload: message?.call || message } : {}),
            rawPayload: body
          });

          if (userData.webhookUrl) {
            axios.post(userData.webhookUrl, body, { timeout: 5000 }).catch((error) => {
              console.error(`Forwarding failed for ${userId}:`, error.message);
            });
          }
        }
      } catch (err) {
        console.error("Error routing inbound WhatsApp message:", err);
      }

      if (matchingClientSessions.length) {
        for (const [client, session] of matchingClientSessions) {
          sendSocketJson(client, { ...payload, targetUserId: session.userId || null });
        }
      } else {
        routedUserIds.forEach((userId) => {
          clients.forEach((client) => {
            sendSocketJson(client, { ...payload, targetUserId: userId });
          });
        });
      }
    }
  });

  app.post("/api/wa/upload-handle", multipartUpload.single("file"), async (req, res) => {
    const accessToken = req.headers.authorization?.replace("Bearer ", "") || process.env.WHATSAPP_CLOUD_API_ACCESS_TOKEN;
    const appId = String(req.body?.app_id || process.env.FACEBOOK_APP_ID || process.env.INSTAGRAM_APP_ID || "");
    const file = req.file;

    if (!accessToken) {
      return res.status(401).json({ error: "No WhatsApp access token provided" });
    }

    if (!appId) {
      return res.status(400).json({ error: "Missing Meta app ID for upload handle generation" });
    }

    if (!file) {
      return res.status(400).json({ error: "No file provided" });
    }

    try {
      const startResponse = await axios.post(`https://graph.facebook.com/${GRAPH_VERSION}/${appId}/uploads`, null, {
        params: {
          file_name: file.originalname,
          file_length: file.size,
          file_type: file.mimetype || "application/octet-stream"
        },
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      });

      const uploadSessionId = startResponse.data?.id;
      if (!uploadSessionId) {
        return res.status(502).json({ error: "Failed to create Meta upload session" });
      }

      const uploadResponse = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${uploadSessionId}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          file_offset: "0",
          "Content-Type": "application/octet-stream"
        },
        body: file.buffer
      });

      const uploadText = await uploadResponse.text();
      const uploadData = uploadText ? JSON.parse(uploadText) : {};

      if (!uploadResponse.ok) {
        return res.status(uploadResponse.status).json(uploadData);
      }

      if (!uploadData?.h) {
        return res.status(502).json({ error: "Meta upload completed but no handle was returned" });
      }

      return res.json({ handle: uploadData.h });
    } catch (error: any) {
      console.error("WhatsApp Upload Handle Error:", error.response?.data || error.message);
      return res.status(error.response?.status || 500).json(error.response?.data || { error: error.message });
    }
  });

  // Proxy for WhatsApp Cloud API
  app.all("/api/wa/*", async (req, res) => {
    const targetPath = req.params[0];
    const accessToken = req.headers.authorization?.replace("Bearer ", "") || process.env.WHATSAPP_CLOUD_API_ACCESS_TOKEN;
    
    if (!accessToken) {
      return res.status(401).json({ error: "No WhatsApp access token provided" });
    }

    try {
      const url = `https://graph.facebook.com/v21.0/${targetPath}`;
      const contentTypeHeader = typeof req.headers["content-type"] === "string" ? req.headers["content-type"] : "";
      const isMultipartRequest = contentTypeHeader.includes("multipart/form-data");

      if (isMultipartRequest) {
        await new Promise<void>((resolve, reject) => {
          multipartUpload.any()(req, res, (error) => {
            if (error) {
              reject(error);
              return;
            }
            resolve();
          });
        });

        const formData = new FormData();
        const bodyFields = req.body || {};

        Object.entries(bodyFields).forEach(([key, value]) => {
          if (Array.isArray(value)) {
            value.forEach((entry) => formData.append(key, String(entry)));
            return;
          }
          if (value != null) {
            formData.append(key, String(value));
          }
        });

        const files = Array.isArray(req.files) ? req.files as Express.Multer.File[] : [];
        files.forEach((file) => {
          formData.append(
            file.fieldname,
            new Blob([file.buffer], { type: file.mimetype || "application/octet-stream" }),
            file.originalname
          );
        });

        const multipartResponse = await fetch(url, {
          method: req.method,
          headers: {
            Authorization: `Bearer ${accessToken}`
          },
          body: formData
        });

        const responseText = await multipartResponse.text();
        const responseData = responseText ? JSON.parse(responseText) : {};
        return res.status(multipartResponse.status).json(responseData);
      }

      const response = await axios({
        method: req.method,
        url,
        data: req.body,
        params: req.query,
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        },
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
      });
      res.status(response.status).json(response.data);
    } catch (error: any) {
      console.error("WhatsApp Proxy Error:", error.response?.data || error.message);
      res.status(error.response?.status || 500).json(error.response?.data || { error: error.message });
    }
  });

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
