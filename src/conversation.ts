import { clinic } from "./clinic-data";
import { clarification, generate, type Decision, type Step } from "./gemini";

type Booking = { answers: string[]; expires: number };
const steps: Step[] = ["name", "age", "complaint", "day"];
const bookings = new Map<string, Booking>();
setInterval(() => {
  for (const [user, booking] of bookings) {
    if (booking.expires <= Date.now()) bookings.delete(user);
  }
}, 60000).unref();

function render(decision: Decision, step: Step, name: string) {
  const { intent, day } = decision;
  const confirming = intent === "answer" && step === "day";
  const text = decision.text.trim();
  if (intent === "answer" && step === "none") throw new Error("invalid");
  if (confirming && !["today", "tomorrow"].includes(day)) throw new Error("invalid");
  if (intent !== "support" && /خدم[ةه] العملاء|هحولك|\{phone\}/.test(text)) throw new Error("invalid");
  if (text.length > 450 || text.split("\n").length > 3 || /\p{N}/u.test(text)) throw new Error("invalid");
  const values = new Map([
    ["price", clinic.price], ["hours", clinic.hours], ["address", clinic.address],
    ["followUp", `الإعادة مجانًا خلال ${clinic.followUpDays} يوم`]
  ]);
  if (intent === "support") values.set("phone", clinic.support);
  if (confirming) {
    values.set("name", name.replace(/\s+/g, " "));
    values.set("day", day === "today" ? "النهاردة" : "بكرة");
  }
  const required = confirming ? ["name", "day", "address", "price"]
    : intent === "support" ? ["phone"]
    : ["price", "hours", "address"].includes(intent) ? [intent] : [];
  if (required.some(field => !text.includes(`{${field}}`))) throw new Error("invalid");
  return text.replace(/\{([^{}]+)\}/g, (_, field) => {
    const value = values.get(field);
    if (!value) throw new Error("invalid");
    return value;
  });
}

export async function reply(user: string, raw: string, report = (_reason: string) => {}) {
  const booking = bookings.get(user);
  const answers = booking && booking.expires > Date.now() ? booking.answers : [];
  const step = steps[answers.length] ?? "none";
  const current: Step = booking && booking.expires > Date.now() ? step : "none";
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const decision = await generate(raw, current);
      const text = render(decision, current, answers[0] ?? "");
      report(decision.intent);
      // Commit once, only after the model's response has passed validation.
      if (decision.intent === "support" || (decision.intent === "answer" && current === "day")) {
        bookings.delete(user);
      } else if (decision.intent === "book" || decision.intent === "answer") {
        const updated = decision.intent === "answer" ? [...answers, raw.trim().slice(0, 500)] : answers;
        bookings.set(user, { answers: updated, expires: Date.now() + 1800000 });
      }
      return text;
    } catch (error) {
      const reason = error instanceof Error && /^(missing-key|http-\d+|empty|invalid)$/.test(error.message)
        ? error.message : "request-failed";
      report(error instanceof Error && error.name === "TimeoutError" ? "timeout" : reason);
      console.warn("Gemini attempt failed", { attempt, reason });
      if (attempt === 1) await new Promise(resolve => setTimeout(resolve, 400));
    }
  }
  return clarification;
}
