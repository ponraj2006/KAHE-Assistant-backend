
const API_URL = (process.env.KAHE_ASSISTANT_API_URL || "http://127.0.0.1:5000")
  .replace(/\/+$/, "");

async function sendChatMessage(message) {
  const response = await fetch(`${API_URL}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ message })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error || "Failed to contact KAHE Assistant"
    );
  }

  return data;
}

module.exports = { sendChatMessage };
