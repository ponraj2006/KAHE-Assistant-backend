
require("dotenv").config();

const fs = require("fs/promises");
const path = require("path");
const pdf = require("pdf-parse");
const { MongoClient } = require("mongodb");

const client = new MongoClient(process.env.MONGODB_URI);

const DOCUMENTS_DIR = path.join(__dirname, "documents");

async function embedText(text) {
  const response = await fetch(
    `${process.env.OLLAMA_URL}/api/embed`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.EMBED_MODEL,
        input: text
      })
    }
  );

  if (!response.ok) {
    throw new Error(`Embedding failed: ${await response.text()}`);
  }

  const data = await response.json();
  return data.embeddings[0];
}

function splitIntoChunks(text, chunkSize = 1000, overlap = 150) {
  const cleaned = text.replace(/\s+/g, " ").trim();
  const chunks = [];

  for (let start = 0; start < cleaned.length; start += chunkSize - overlap) {
    const chunk = cleaned.slice(start, start + chunkSize).trim();

    if (chunk.length > 0) chunks.push(chunk);
    if (start + chunkSize >= cleaned.length) break;
  }

  return chunks;
}

async function extractText(filePath) {
  const extension = path.extname(filePath).toLowerCase();

  if (extension === ".txt") {
    return fs.readFile(filePath, "utf8");
  }

  if (extension === ".pdf") {
    const buffer = await fs.readFile(filePath);
    const result = await pdf(buffer);
    return result.text;
  }

  return null;
}

async function main() {
  await client.connect();

  const db = client.db(process.env.DB_NAME);
  const chunksCollection = db.collection("document_chunks");

  await fs.mkdir(DOCUMENTS_DIR, { recursive: true });

  const files = await fs.readdir(DOCUMENTS_DIR);
  const supportedFiles = files.filter(file =>
    [".pdf", ".txt"].includes(path.extname(file).toLowerCase())
  );

  if (supportedFiles.length === 0) {
    console.log("No PDF or TXT files found in documents/.");
    return;
  }

  for (const file of supportedFiles) {
    const filePath = path.join(DOCUMENTS_DIR, file);

    console.log(`Reading: ${file}`);
    const text = await extractText(filePath);

    if (!text || !text.trim()) {
      console.log(`No text extracted from ${file}. Skipping.`);
      continue;
    }

    const chunks = splitIntoChunks(text);

    // Remove older chunks for this source before re-indexing it.
    await chunksCollection.deleteMany({ source: file });

    for (let i = 0; i < chunks.length; i++) {
      const embedding = await embedText(chunks[i]);

      await chunksCollection.insertOne({
        source: file,
        chunkIndex: i,
        text: chunks[i],
        embedding,
        createdAt: new Date()
      });

      console.log(`Saved chunk ${i + 1}/${chunks.length}`);
    }

    console.log(`Finished indexing ${file}`);
  }

  console.log("Document ingestion completed.");
}

main()
  .catch(error => {
    console.error("Ingestion error:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await client.close();
  });
