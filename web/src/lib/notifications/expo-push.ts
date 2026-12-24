import { Expo, type ExpoPushMessage } from "expo-server-sdk";
import { env } from "@/env";

export type PushNotificationInput = {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
};

export type PushBatchResult = {
  sentCount: number;
  invalidTokens: string[];
  errors: string[];
};

const expo = new Expo(
  env.EXPO_ACCESS_TOKEN ? { accessToken: env.EXPO_ACCESS_TOKEN } : undefined
);

export async function sendExpoPushBatch(
  messages: PushNotificationInput[]
): Promise<PushBatchResult> {
  const invalidTokens: string[] = [];
  const errors: string[] = [];
  const validMessages: ExpoPushMessage[] = [];

  for (const msg of messages) {
    if (!Expo.isExpoPushToken(msg.to)) {
      invalidTokens.push(msg.to);
      continue;
    }

    validMessages.push({
      to: msg.to,
      sound: "default",
      title: msg.title,
      body: msg.body,
      data: msg.data,
      channelId: "convocatorias",
    });
  }

  let sentCount = 0;
  const chunks = expo.chunkPushNotifications(validMessages);

  for (const chunk of chunks) {
    try {
      const tickets = await expo.sendPushNotificationsAsync(chunk);
      for (let i = 0; i < tickets.length; i++) {
        const ticket = tickets[i];
        if (ticket.status === "ok") {
          sentCount += 1;
        } else {
          const detailError = ticket.details?.error;
          const targetToken = chunk[i]?.to;
          if (detailError === "DeviceNotRegistered" && typeof targetToken === "string") {
            invalidTokens.push(targetToken);
          }
          errors.push(ticket.message ?? detailError ?? "Error desconocido al enviar push");
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error enviando lote de notificaciones";
      errors.push(message);
    }
  }

  return { sentCount, invalidTokens, errors };
}
