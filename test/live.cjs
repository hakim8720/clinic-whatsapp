// Run manually with GEMINI_API_KEY set. This sends only synthetic inputs to Gemini.
const assert = require("node:assert/strict");
const { clinic } = require("../dist/clinic-data");
const { reply } = require("../dist/conversation");
const test = require("node:test");

test("Arabic clinic reception with the configured Gemini account", { skip: !process.env.GEMINI_API_KEY }, async () => {
  for (const [input, expected] of [
    ["طيب الكشف عامل كام", clinic.price],
    ["المواعيد ايه لو سمحت", clinic.hours],
    ["عايز أحجز", "اسم"],
    ["فين مكان العيادة؟", clinic.address],
    ["الكشف عامل كام لو سمحت", clinic.price]
  ]) {
    const answer = await reply("probe", input);
    assert.ok(answer.includes(expected) && !answer.includes("خدمة العملاء"), input);
  }
});
