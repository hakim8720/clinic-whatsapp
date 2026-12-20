import { clinic } from "./clinic-data";

const tasks = {
  menu: "رحب باسم العيادة والدكتور واعرض أربع اختيارات مرقمة 1 حجز، 2 مواعيد وعنوان، 3 أسعار وإعادة، 4 خدمة العملاء في ثلاثة سطور.",
  name: "اسأل عن الاسم بالكامل فقط.",
  age: "اسأل عن السن فقط.",
  complaint: "اسأل بلطف عن الشكوى فقط.",
  day: "اسأل يفضل النهاردة ولا بكرة فقط.",
  hours: "اذكر المواعيد والعنوان كاملين باستخدام {hours} و{address}.",
  price: "اذكر سعر الكشف {price} وشروط الإعادة {followUp}.",
  support: "اقترح التواصل مع خدمة العملاء على {phone}.",
  unknown: "قول هتأكدلك من العيادة واقترح التواصل على {phone}.",
  confirm: "أكد الحجز التجريبي بالاسم {name} واليوم {day} والعنوان {address} والسعر {price}."
};

type Intent = keyof typeof tasks;
const required: Record<Intent, RegExp[]> = {
  menu: [/1.*حجز/, /2.*(عنوان|مواعيد)/, /3.*(سعر|سعار|كشف)/, /4.*(خدم|عملاء)/],
  name: [/اسم/, /كامل/], age: [/سن|عمر/], complaint: [/شكوى|شكوت|بتعاني|تعب|حس|مضايق|وجع|مشكل/],
  day: [/النهارد/, /بكر/], hours: [/\{hours\}/, /\{address\}/],
  price: [/\{price\}/, /\{followUp\}/], support: [/\{phone\}/],
  unknown: [/هتأكدلك من العيادة/, /\{phone\}/],
  confirm: [/تجريب/, /\{name\}/, /\{day\}/, /\{address\}/, /\{price\}/]
};

const instructions = `أنت موظف استقبال ودود وشاطر. اكتب رد واتساب بالعامية المصرية في سطر إلى ثلاثة قصيرة.
مرجعك الوحيد: ${JSON.stringify(clinic)}
لا تخترع أي معلومة أو سعر أو ميعاد، ولا تقدم نصيحة طبية. لو مش عارف قول "هتأكدلك من العيادة".
اكتب الرموز بين الأقواس المعقوفة كما هي، السيرفر هيستبدلها بالبيانات الصحيحة. متكتبش أرقام إلا ترقيم القائمة.
في خطوات الحجز اسأل سؤال واحد فقط. ارجع نص الرد فقط بدون تنسيق إضافي.`;

export async function compose(intent: Intent, fallback: string, name = "", day = "", report = (_status: string) => {}) {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) { report("missing-key"); return fallback; }
  const model = "gemini-3.6-flash";
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      signal: AbortSignal.timeout(fallback ? 12000 : 30000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instructions }] },
        contents: [{ role: "user", parts: [{ text: tasks[intent] }] }],
        generationConfig: { temperature: 0.65, thinkingConfig: { thinkingLevel: "low" } }
      })
    });
    if (!response.ok) {
      report("http-" + response.status);
      console.warn("Gemini fallback HTTP", response.status);
      return fallback;
    }
    const candidate = (await response.json()).candidates?.[0];
    const text: string = candidate?.content?.parts?.filter((p: {thought?: boolean}) => !p.thought)
      .map((p: {text?: string}) => p.text).join("").trim() || "";
    const values: Record<string, string> = {
      name, day, hours: clinic.hours, address: clinic.address, price: clinic.price,
      phone: clinic.support, followUp: `الإعادة مجانًا خلال ${clinic.followUpDays} يوم`
    };
    const invalidSlot = [...text.matchAll(/\{([^{}]*)\}/g)].some(([slot]) => !tasks[intent].includes(slot));
    if (candidate?.finishReason !== "STOP" || !/[ء-ي]/.test(text) || text.length > 350 ||
        text.split("\n").length > 3 || invalidSlot || !required[intent].every(r => r.test(text)) ||
        (intent === "menu" ? text.match(/\p{N}/gu)?.join("") !== "1234" : /\p{N}/u.test(text)) ||
        (text.match(/[؟?]/g)?.length ?? 0) > 1) {
      report("invalid-response");
      console.warn("Gemini fallback: invalid response");
      return fallback;
    }
    console.log("Gemini response accepted");
    return text.replace(/\{(\w+)\}/g, (_, field) => values[field]);
  } catch (error) {
    const cause = (error as {cause?: {code?: string}})?.cause?.code;
    report(error instanceof Error && error.name === "TimeoutError" ? "timeout" :
      cause && /^[A-Z_]+$/.test(cause) ? cause : "request-failed");
    console.warn("Gemini fallback: request failed");
    return fallback;
  }
}
