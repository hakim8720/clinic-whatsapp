// Run after npm run build with node --test test/conversation.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const { reply } = require("../dist/conversation");
const { clarification } = require("../dist/gemini");

test("Gemini sees the message before routing, with one retry and no lost booking step", async t => {
  process.env.GEMINI_API_KEY = "mock";
  const calls = [];
  const queue = [];
  t.mock.method(global, "fetch", async (_, { body }) => {
    calls.push(JSON.parse(JSON.parse(body).contents[0].parts[0].text));
    const decision = queue.shift();
    if (!decision) return new Response(null, { status: 429 });
    const parts = [{ text: JSON.stringify(decision) }];
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts } }] });
  });
  async function turn(message, step, intent, text, expected, day = "none") {
    queue.push({ intent, text, day });
    assert.match(await reply("A", message), expected);
    assert.deepEqual(calls.at(-1), { step, message });
  }
  await turn("1", "none", "unknown", "ممكن توضح؟", /توضح/);
  await turn("طيب الكشف عامل كام", "none", "price", "الكشف {price}", /300 جنيه/);
  await turn("المواعيد ايه لو سمحت", "none", "hours", "مستنيينك {hours}", /السبت/);
  await turn("عايز أحجز", "none", "book", "اسمك بالكامل؟", /اسم/);
  await turn("فين مكان العيادة؟", "name", "address", "في {address}", /بورسعيد/);
  const count = calls.length;
  assert.equal(await reply("A", "تجربة"), clarification);
  assert.equal(calls.length, count + 2);
  queue.push(null);
  await turn("اسم تجريبي", "name", "answer", "سنك كام؟", /سنك/);
  await turn("٣٢", "age", "answer", "بتعاني من إيه؟", /بتعاني/);
  await turn("صداع", "complaint", "answer", "النهاردة ولا بكرة؟", /بكرة/);
  await turn("بكره", "day", "answer", "{name} {day} {address} {price}", /اسم تجريبي بكرة.*300/, "tomorrow");
  await turn("عايز اكلم حد", "none", "support", "خدمة العملاء {phone}", /011/);
});
