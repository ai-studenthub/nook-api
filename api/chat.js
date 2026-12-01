// Chatbot backend for Vercel (serverless function). URL: https://YOUR-PROJECT.vercel.app/api/chat
module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", process.env.ALLOWED_ORIGIN || "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });

  try {
    const { messages = [], catalog = [] } = req.body || {};
    const history = messages.slice(-10).map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: String(m.content).slice(0, 1000) }],
    }));
    if (!history.length || history[history.length - 1].role !== "user")
      return res.status(400).json({ error: "Last message must be from the user." });

    const system =
      "You are the friendly shopping assistant for Nook, an online store. " +
      "Answer ONLY using this live catalog (JSON): " + JSON.stringify(catalog).slice(0, 8000) +
      "\nBe concise (max 3 sentences), give exact prices, mention low stock, never invent products. " +
      "If asked about anything unrelated to the store, politely steer back.";

    const r = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: history,
          generationConfig: { maxOutputTokens: 600, thinkingConfig: { thinkingBudget: 0 } },
        }),
      }
    );
    const data = await r.json();
    if (!r.ok) return res.status(502).json({ error: data.error?.message || "AI error" });
    res.json({ reply: data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "" });
  } catch (e) {
    res.status(500).json({ error: "Server error" });
  }
};
