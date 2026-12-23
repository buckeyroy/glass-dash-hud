export type EmailConfig = {
  host: string;
  port: number;
  user: string;
  pass: string;
  tls: boolean;
};

export type DropboxConfig = {
  accessToken: string;
};

export type GoogleCloudConfig = {
  serviceAccountJson: string;
};

export type WhatsAppConfig = {
  phoneNumberId: string;
  accessToken: string;
};

export type HuggingFaceConfig = {
  token: string;
};

function env(key: string): string | undefined {
  return process.env[key];
}

function truthy(value: string | undefined): value is string {
  return Boolean(value && value.trim());
}

export function readEmailConfig(): EmailConfig | null {
  const host = env("EMAIL_IMAP_HOST");
  const port = env("EMAIL_IMAP_PORT");
  const user = env("EMAIL_IMAP_USER");
  const pass = env("EMAIL_IMAP_PASS");
  if (!truthy(host) || !truthy(user) || !truthy(pass)) return null;
  return {
    host,
    port: Number.parseInt(port ?? "993", 10) || 993,
    user,
    pass,
    tls: env("EMAIL_IMAP_TLS") !== "false",
  };
}

export function readDropboxConfig(): DropboxConfig | null {
  const accessToken = env("DROPBOX_ACCESS_TOKEN");
  if (!truthy(accessToken)) return null;
  return { accessToken };
}

export function readGoogleCloudConfig(): GoogleCloudConfig | null {
  const serviceAccountJson = env("GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON");
  if (!truthy(serviceAccountJson)) return null;
  return { serviceAccountJson };
}

export function readWhatsAppConfig(): WhatsAppConfig | null {
  const phoneNumberId = env("WHATSAPP_PHONE_NUMBER_ID");
  const accessToken = env("WHATSAPP_ACCESS_TOKEN");
  if (!truthy(phoneNumberId) || !truthy(accessToken)) return null;
  return { phoneNumberId, accessToken };
}

export function readHuggingFaceConfig(): HuggingFaceConfig | null {
  const token = env("HF_TOKEN") ?? env("HUGGINGFACE_HUB_TOKEN");
  if (!truthy(token)) return null;
  return { token: token.trim() };
}

export type ConnectionStatus =
  | { ok: true; configured: true }
  | { ok: false; configured: false; reason: "not-configured" }
  | { ok: false; configured: true; reason: string };

export function notConfigured(): ConnectionStatus {
  return { ok: false, configured: false, reason: "not-configured" };
}

export function connected(): ConnectionStatus {
  return { ok: true, configured: true };
}

export function connectionError(reason: string): ConnectionStatus {
  return { ok: false, configured: true, reason };
}
