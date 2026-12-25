export type UserRole = "super_admin" | "admin" | "worker";

export type SessionPayload = {
  userId: string;
  role: UserRole;
  email?: string;
  fullName?: string;
  dni?: string;
  exp?: number;
};

const DEFAULT_EXP_SECONDS = 60 * 60 * 24 * 7; // 7 días

const encoder = new TextEncoder();
const decoder = new TextDecoder();

async function getHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(base64Url: string): Uint8Array | null {
  try {
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const padding = base64.length % 4 === 0 ? "" : "=".repeat(4 - (base64.length % 4));
    const binary = atob(base64 + padding);
    const bytes = new Uint8Array(new ArrayBuffer(binary.length));
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function bufferToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> | null {
  if (hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) return null;
  const bytes = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
  }
  return bytes;
}

export type SignPayloadOptions = {
  secret?: string;
  expiresInSeconds?: number;
};

export async function signPayload(
  payload: string | Record<string, unknown>,
  options: SignPayloadOptions = {}
): Promise<string> {
  const secret = options.secret ?? process.env.AUTH_SECRET!;
  const serializedPayload =
    typeof payload === "string"
      ? payload
      : JSON.stringify({
          ...payload,
          exp:
            typeof payload.exp === "number"
              ? payload.exp
              : Math.floor(Date.now() / 1000) + (options.expiresInSeconds ?? DEFAULT_EXP_SECONDS),
        });

  const key = await getHmacKey(secret);
  const payloadBytes = encoder.encode(serializedPayload);
  const signatureBuffer = await crypto.subtle.sign("HMAC", key, payloadBytes);
  const encodedPayload = bytesToBase64Url(payloadBytes);
  return `${encodedPayload}.${bufferToHex(signatureBuffer)}`;
}

export type VerifyResult<T> = {
  valid: boolean;
  expired?: boolean;
  data?: T;
};

export async function verifySignedPayload<T = SessionPayload>(
  signedValue: string,
  secret = process.env.AUTH_SECRET!
): Promise<VerifyResult<T>> {
  const parts = signedValue.split(".");
  if (parts.length !== 2) return { valid: false };

  const [encodedPayload, signatureHex] = parts;
  const signatureBytes = hexToBytes(signatureHex);
  const payloadBytes = base64UrlToBytes(encodedPayload);
  if (!signatureBytes || !payloadBytes) return { valid: false };

  try {
    const rawPayload = decoder.decode(payloadBytes);
    const key = await getHmacKey(secret);
    // crypto.subtle.verify realiza comparación en tiempo constante (previene Timing Attacks)
    const isValid = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes,
      encoder.encode(rawPayload)
    );

    if (!isValid) return { valid: false };

    try {
      const parsed = JSON.parse(rawPayload) as unknown;
      if (
        parsed &&
        typeof parsed === "object" &&
        "exp" in parsed &&
        typeof (parsed as { exp?: unknown }).exp === "number"
      ) {
        const nowSeconds = Math.floor(Date.now() / 1000);
        if (nowSeconds > (parsed as { exp: number }).exp) {
          return { valid: false, expired: true };
        }
      }
      return { valid: true, data: parsed as T };
    } catch {
      return { valid: true, data: rawPayload as unknown as T };
    }
  } catch {
    return { valid: false };
  }
}
