import { Router } from "express";
import { PHONE_NUMBER_ID, sendGreeting } from "./whatsapp";

const webhook = Router();

webhook.get("/", (req, res) => {
  const token = process.env.VERIFY_TOKEN;
  const challenge = req.query["hub.challenge"];
  if (token && req.query["hub.mode"] === "subscribe" &&
      req.query["hub.verify_token"] === token && typeof challenge === "string") {
    res.type("text").send(challenge);
    return;
  }
  res.sendStatus(403);
});

webhook.post("/", async (req, res) => {
  let messages = 0;
  let statuses = 0;
  let replies = 0;
  for (const entry of req.body?.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      statuses += value?.statuses?.length ?? 0;
      const incomingId = value?.metadata?.phone_number_id;
      if (incomingId && incomingId !== PHONE_NUMBER_ID) {
        console.warn("Webhook phone ID differs from PHONE_NUMBER_ID, skipping");
        continue;
      }
      for (const message of value?.messages ?? []) {
        messages++;
        const body = message.text?.body;
        if (message.type !== "text" || typeof body !== "string" || !message.from) continue;
        const greeting = body.trim().toLowerCase();
        if (greeting !== "السلام عليكم" && greeting !== "hi") continue;
        try {
          await sendGreeting(message.from);
          replies++;
        } catch {
          console.error("Greeting failed. Check WhatsApp configuration and API logs");
          res.sendStatus(502);
          return;
        }
      }
    }
  }
  console.log("Webhook processed", { messages, statuses, replies });
  res.sendStatus(200);
});

export default webhook;
