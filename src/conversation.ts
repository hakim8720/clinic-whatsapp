import { compose } from "./gemini";
import { clinic } from "./clinic-data";

const menu = `أهلاً بيك في ${clinic.shortName} 👋
معاك المساعد الذكي لدكتور ${clinic.doctor.replace(/^د\. /, "")}
اختار من القايمة:
1️⃣ حجز كشف جديد
2️⃣ مواعيد العيادة والعنوان
3️⃣ أسعار الكشف والاعادة
4️⃣ التكلم مع خدمة العملاء`;
const support = `هحولك لخدمة العملاء، وهيرد عليك حد من العيادة في أقرب وقت، أو كلمنا على ${clinic.support}`;
const questions = [
  "اسمك بالكامل ايه؟",
  "سنك كام؟",
  "بتعاني من ايه؟",
  "تحب تحجز امتى؟ (النهاردة / بكرة)"
];
const steps = ["name", "age", "complaint", "day"] as const;
function ask(step: number) {
  return compose(steps[step], questions[step]);
}

const greeting = /^(hi+|hey+|hello+|good (morning|evening|afternoon)|هاي|هلا|اهلين|اهلا( وسهلا)?|مرحبا|سلام|السلام عليكم( ورحمة الله( وبركاته)?)?|وعليكم السلام|صباح (الخير|النور)|مساء (الخير|النور)|ازيك|👋)$/u;

type Booking = { answers: string[]; expires: number };
const bookings = new Map<string, Booking>();
setInterval(() => {
  for (const [user, booking] of bookings) {
    if (booking.expires <= Date.now()) bookings.delete(user);
  }
}, 60000).unref();

export function reply(user: string, raw: string) {
  const text = raw.trim();
  const input = text.toLowerCase().replace(/[أإآ]/g, "ا").replace(/[ً-ْـ\uFE0F\u20E3]/g, "")
    .replace(/[٠-٩]/g, n => String(n.charCodeAt(0) - 1632))
    .replace(/[!؟?،,.👋]+$/u, "").trim() || text;
  if (greeting.test(input)) {
    bookings.delete(user);
    return compose("menu", menu);
  }
  const booking = bookings.get(user);
  if (input === "4" && booking?.answers.length !== 1) {
    bookings.delete(user);
    return compose("support", support);
  }
  if (booking && booking.expires > Date.now()) {
    const step = booking.answers.length;
    let answer = text;
    if (step === 1) {
      const age = input.match(/^(\d{1,3})(?:\s*(?:سنة|سنه|سنين|عام))?$/);
      if (!age || +age[1] < 1 || +age[1] > 120) return ask(1);
      answer = age[1];
    }
    if (step === 3) {
      if (/^(النهارده|النهاردة|اليوم|today)$/.test(input)) answer = "النهاردة";
      else if (/^(بكرة|بكره|غدا|tomorrow)$/.test(input)) answer = "بكرة";
      else return ask(3);
    }
    if (!answer || answer.length > 500) return ask(step);
    booking.answers.push(answer);
    booking.expires = Date.now() + 1800000;
    if (step < 3) return ask(step + 1);
    bookings.delete(user);
    return compose("confirm", `تم تأكيد حجزك التجريبي يا ${booking.answers[0]} ✅
اليوم: ${answer}
العنوان: ${clinic.address}
سعر الكشف: ${clinic.price}`, booking.answers[0].replace(/\s+/g, " "), answer);
  }
  const choice = /حجز|احجز|كشف جديد/.test(input) ? "1"
    : /مواعيد|عنوان|مكانكم|فين|فاتحين|شغالين/.test(input) ? "2"
    : /سعر|اسعار|بكام|اعادة|اعاده|تكلفة/.test(input) ? "3"
    : /خدمة العملاء|خدمه العملاء|اكلم حد/.test(input) ? "4" : input;
  switch (choice) {
    case "1":
      bookings.set(user, { answers: [], expires: Date.now() + 1800000 });
      return ask(0);
    case "2": return compose("hours", `${clinic.name}\nالمواعيد: ${clinic.hours}\nالعنوان: ${clinic.address}`);
    case "3": return compose("price", `كشف ${clinic.price}، اعادة مجانًا خلال ${clinic.followUpDays} يوم.`);
    case "4": return compose("support", support);
    default: return compose("unknown", support);
  }
}
