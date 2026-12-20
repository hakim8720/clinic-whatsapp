import { Router } from "express";
import { reply } from "./conversation";
import { PHONE_NUMBER_ID, sendText } from "./whatsapp";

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

const seen = new Map<string, number>();
const pending = new Map<string, Promise<void>>();
setInterval(() => {
  for (const [id, expires] of seen) {
    if (expires > Date.now()) break;
    seen.delete(id);
  }
}, 60000).unref();

function enqueue(user: string, id: string, body: string) {
  if (seen.has(id)) return;
  seen.set(id, Date.now() + 7 * 86400000);
  const previous = pending.get(user) ?? Promise.resolve();
  const task = previous.then(() => sendText(user, reply(user, body)))
    .catch(() => console.error("WhatsApp reply failed"))
    .finally(() => {
      if (pending.get(user) === task) pending.delete(user);
    });
  pending.set(user, task);
}

webhook.post("/", (req, res) => {
  res.once("finish", () => {
    let messages = 0;
    let statuses = 0;
    for (const entry of Array.isArray(req.body?.entry) ? req.body.entry : []) {
      for (const change of Array.isArray(entry?.changes) ? entry.changes : []) {
        const value = change?.value;
        if (Array.isArray(value?.statuses)) statuses += value.statuses.length;
        if (!Array.isArray(value?.messages)) continue;
        const incomingId = value.metadata?.phone_number_id;
        if (incomingId && incomingId !== PHONE_NUMBER_ID) {
          console.warn("Webhook phone ID mismatch");
          continue;
        }
        for (const message of value.messages) {
          if (typeof message?.id !== "string" || !message.id ||
              typeof message.from !== "string" || !message.from) continue;
          messages++;
          const body = message.type === "text" ? message.text?.body : "";
          enqueue(message.from, message.id, typeof body === "string" ? body : "");
        }
      }
    }
    console.log("Webhook processed", { messages, statuses });
  });
  res.sendStatus(200);
});

export default webhook;
