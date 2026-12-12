require("dotenv").config();
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GEMINI_API_KEY;

app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.join(__dirname, "public")));

const allowedModels = new Set([
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-flash-latest"
]);

async function callGemini(model, payload) {
  if (!API_KEY) {
    const error = new Error("Falta configurar GEMINI_API_KEY en el archivo .env");
    error.status = 500;
    throw error;
  }
  if (!allowedModels.has(model)) {
    const error = new Error("Modelo no permitido");
    error.status = 400;
    throw error;
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": API_KEY
      },
      body: JSON.stringify(payload)
    }
  );

  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data?.error?.message || "Error al contactar Gemini");
    error.status = response.status;
    throw error;
  }
  return data;
}

app.post("/api/gemini", async (req, res) => {
  try {
    if (!req.body || !Array.isArray(req.body.contents)) {
      return res.status(400).json({ error: "El campo contents es obligatorio." });
    }
    const model = req.body.model || "gemini-2.5-flash";
    const payload = { ...req.body };
    delete payload.model;
    const result = await callGemini(model, payload);
    res.json(result);
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

app.post("/api/gemini-image", async (req, res) => {
  try {
    if (!API_KEY) {
      return res.status(500).json({ error: "Falta configurar GEMINI_API_KEY en .env" });
    }
    const prompt = String(req.body?.prompt || "").trim();
    if (!prompt) return res.status(400).json({ error: "Escribe una descripción para la imagen." });

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": API_KEY
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseModalities: ["IMAGE"] }
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || "No se pudo generar la imagen."
      });
    }

    const parts = data?.candidates?.[0]?.content?.parts || [];
    const imagePart = parts.find(part => part.inlineData?.data);
    if (!imagePart) return res.status(502).json({ error: "Gemini no devolvió una imagen." });

    res.json({
      image: `data:${imagePart.inlineData.mimeType || "image/png"};base64,${imagePart.inlineData.data}`
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Dariel IA está disponible en http://localhost:${PORT}`);
});
