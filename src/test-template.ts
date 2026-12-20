import { createHash } from "node:crypto";
import { Router, urlencoded } from "express";
import { PHONE_NUMBER_ID, sendHelloWorld } from "./whatsapp";

const test = Router();
// Bind a random secret to this sender ID and recipient without publishing either.
const allowed = "9cc6254e63314561ecd9a767588d4cdeef82a9df0c9187d4c45fb9e21ad6de9d";
const expires = Date.parse("2026-12-22T02:00:00Z");
let used = false;

test.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.set("Content-Security-Policy", "default-src 'none'; form-action 'self'; frame-ancestors 'none'");
  if (Date.now() >= expires || used) {
    res.status(410).send("Test expired or already attempted.");
    return;
  }
  next();
});

test.get("/", (_req, res) => {
  res.send(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>WhatsApp test</title><h1>Send hello_world</h1>
    <form method="post" autocomplete="off">
      <p><label>Recipient with country code <input name="to" type="tel" required></label></p>
      <p><label>Test code <input name="key" type="password" required></label></p>
      <button>Send hello_world once</button>
    </form>`);
});

test.post("/", urlencoded({ extended: false, limit: "1kb" }), async (req, res) => {
  const to = String(req.body?.to ?? "").trim().replace(/^\+/, "");
  const key = String(req.body?.key ?? "").trim();
  const digest = createHash("sha256").update(JSON.stringify([key, PHONE_NUMBER_ID, to])).digest("hex");
  if (digest !== allowed) {
    res.status(403).send("Check test code, recipient and configured PHONE_NUMBER_ID.");
    return;
  }
  if (used || Date.now() >= expires) {
    res.sendStatus(410);
    return;
  }
  used = true;
  try {
    await sendHelloWorld(to);
    res.send("Meta accepted hello_world. Check WhatsApp for delivery.");
  } catch {
    res.status(502).send("Send could not be confirmed. Check Railway logs for the Meta error code.");
  }
});

export default test;
