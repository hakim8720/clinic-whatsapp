import { Router } from "express";
import { sendGreeting } from "./whatsapp";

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
  for (const entry of req.body?.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const message of change.value?.messages ?? []) {
        if (message.type === "text" && message.text?.body === "السلام عليكم" && message.from) {
          await sendGreeting(message.from);
        }
      }
    }
  }
  res.sendStatus(200);
});

export default webhook;
