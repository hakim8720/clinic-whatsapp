const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN?.trim().replace(/^\[(.*)\]$/, "$1").trim();
const id = process.env.PHONE_NUMBER_ID?.trim();
export const PHONE_NUMBER_ID = id && /^\d+$/.test(id) ? id : undefined;

console.log("WhatsApp configuration", {
  tokenPresent: Boolean(WHATSAPP_TOKEN),
  phoneIdNumeric: Boolean(PHONE_NUMBER_ID)
});

export async function sendText(to: string, response: Promise<string>) {
  const body = await response;
  return sendMessage(to, {
    type: "text",
    text: { body }
  });
}

export function sendHelloWorld(to: string) {
  return sendMessage(to, {
    type: "template",
    template: { name: "hello_world", language: { code: "en_US" } }
  });
}

async function sendMessage(to: string, message: object) {
  if (!WHATSAPP_TOKEN || !PHONE_NUMBER_ID) {
    throw new Error("Missing WhatsApp credentials");
  }

  const response = await fetch(`https://graph.facebook.com/v23.0/${PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    headers: {
      Authorization: `Bearer ${WHATSAPP_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      ...message
    })
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const code = data?.error?.code;
    console.error("WhatsApp API rejected reply", {
      status: response.status, code: typeof code === "number" ? code : null
    });
    throw new Error("Send failed");
  }
  console.log("WhatsApp API accepted reply");
}
