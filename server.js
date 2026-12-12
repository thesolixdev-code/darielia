
require("dotenv").config();

const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "10mb" }));

// Publicar los archivos desde la raíz
app.use(express.static(__dirname));

// Página principal
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// Conectar con Gemini
async function askGemini(model, payload) {
  const allowedModels = [
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-flash-latest"
  ];

  if (!allowedModels.includes(model)) {
    throw new Error("Modelo no permitido");
  }

  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Falta configurar GEMINI_API_KEY");
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY
      },
      body: JSON.stringify(payload)
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error?.message || "Error de Gemini");
  }

  return data;
}

// API de texto
app.post("/api/gemini", async (req, res) => {
  try {
    if (!req.body.contents) {
      return res.status(400).json({
        error: "Falta el contenido del mensaje"
      });
    }

    const model = req.body.model || "gemini-2.5-flash";
    const payload = { ...req.body };
    delete payload.model;

    const result = await askGemini(model, payload);
    res.json(result);

  } catch (error) {
    console.error("Gemini:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// API de imágenes
app.post("/api/gemini-image", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error("Falta configurar GEMINI_API_KEY");
    }

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY
        },
        body: JSON.stringify({
          contents: req.body.contents,
          generationConfig: {
            responseModalities: ["IMAGE"]
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.message || "Error generando imagen");
    }

    res.json(data);

  } catch (error) {
    console.error("Imagen:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`Dariel IA funcionando en el puerto ${PORT}`);
});
