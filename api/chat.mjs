
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "OpenAI API key is not configured."
    });
  }

  try {
    const { messages } = req.body || {};

    if (
      !Array.isArray(messages) ||
      messages.length === 0 ||
      messages.length > 20
    ) {
      return res.status(400).json({
        error: "Invalid conversation."
      });
    }

    const input = messages.map((item, index) => {
      if (
        !item ||
        !["user", "assistant"].includes(item.role) ||
        typeof item.text !== "string" ||
        item.text.length > 10000
      ) {
        throw new Error("Invalid message format.");
      }

      const content = [];

      if (item.text.trim()) {
        content.push({
          type: "input_text",
          text: item.text
        });
      }

      if (item.image) {
        if (
          item.role !== "user" ||
          index !== messages.length - 1 ||
          typeof item.image !== "string" ||
          !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(item.image) ||
          item.image.length > 3500000
        ) {
          throw new Error("Invalid or oversized image.");
        }

        content.push({
          type: "input_image",
          image_url: item.image,
          detail: "auto"
        });
      }

      return {
        role: item.role,
        content
      };
    });

    const response = await fetch(
      "https://api.openai.com/v1/responses",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: "gpt-6.2-astra",
          instructions:
            "You are MATRIX, a helpful, friendly AI assistant. Give clear, accurate and useful answers.",
          input,
          max_output_tokens: 2000
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("OpenAI API error:", data);

      return res.status(502).json({
        error: "The AI service could not complete your request."
      });
    }

    let reply = data.output_text || "";

    if (!reply && Array.isArray(data.output)) {
      reply = data.output
        .flatMap(item => item.content || [])
        .filter(item => item.type === "output_text")
        .map(item => item.text)
        .join("\n");
    }

    if (!reply) {
      reply = "I couldn't generate a response. Please try again.";
    }

    return res.status(200).json({ reply });

  } catch (error) {
    console.error("Backend error:", error);

    return res.status(400).json({
      error: error.message || "Something went wrong."
    });
  }
}
