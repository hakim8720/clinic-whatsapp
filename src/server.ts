import { setDefaultResultOrder } from "node:dns";
setDefaultResultOrder("ipv4first");
import { clinic } from "./clinic-data";
import { reply } from "./conversation";
import "dotenv/config";
import express from "express";
import webhook from "./webhook";
import testTemplate from "./test-template";

const app = express();
app.use("/test/hello-world", testTemplate);
app.post("/webhook/whatsapp", (req, res, next) => {
  console.log("POST /webhook/whatsapp received", { json: Boolean(req.is("application/json")) });
  res.on("finish", () => console.log("POST /webhook/whatsapp completed", res.statusCode));
  next();
});
app.use("/webhook/whatsapp", express.json({ limit: "3mb" }), webhook);
const webhookError: express.ErrorRequestHandler = (err, _req, res, _next) => {
  const status = err.status === 413 ? 413 : err.status === 400 ? 400 : 500;
  console.error("Webhook processing error", status);
  res.sendStatus(status);
};
app.use("/webhook/whatsapp", webhookError);
const port = Number(process.env.PORT || 3000);
// Probe once on startup, independently of webhook availability.
let aiStartup = "pending";
async function probe() {
  const checks: [string, string][] = [
    ["طيب الكشف عامل كام", clinic.price],
    ["المواعيد ايه لو سمحت", clinic.hours],
    ["عايز أحجز", "اسم"],
    ["فين مكان العيادة؟", clinic.address],
    ["الكشف عامل كام لو سمحت", clinic.price]
  ];
  const results: string[] = [];
  for (const [input, expected] of checks) {
    if (results.length) await new Promise(resolve => setTimeout(resolve, 12000));
    let reason = "fail";
    const output = await reply("probe", input, value => { reason = value; });
    results.push(output.includes(expected) && !output.includes("خدمة العملاء") ? "pass" : reason);
    aiStartup = results.join("-");
  }
}
void probe();
app.get("/health", (_req, res) => {
  res.set("X-AI-Startup", aiStartup).sendStatus(200);
});
app.listen(port, "0.0.0.0", () => console.log(`Listening on port ${port}`));
