export async function sendGreeting(to: string) {
  const { WHATSAPP_TOKEN, PHONE_NUMBER_ID } = process.env;
  if (!WHATSAPP_TOKEN || !PHONE_NUMBER_ID) {
    throw new Error("Missing WhatsApp credentials");
  }

  const response = await fetch(`https://graph.facebook.com/v23.0/${PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${WHATSAPP_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: { body: "أهلا بيك في عيادة د. أحمد، تحب تحجز كشف ولا استشارة؟" }
    })
  });

  if (!response.ok) throw new Error(`WhatsApp API error ${response.status}`);
}
