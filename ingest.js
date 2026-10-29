/**
 * KAHE Assistant - Document ingestion script
 *
 * What it does:
 *  1. Reads a text file (default: college-info.txt)
 *  2. Splits it into small chunks (about 500 characters each)
 *  3. Creates an embedding for every chunk using Ollama (EMBED_MODEL from .env)
 *  4. Saves the chunks into the "document_chunks" collection in MongoDB
 *
 * Usage (run inside the backend folder, same place as server.js):
 *   node ingest.js                    -> uses college-info.txt
 *   node ingest.js my-other-file.txt  -> uses another file
 *
 * Safe to run again: old chunks from the same file are deleted first,
 * so you will not get duplicates.
 *
 * After running it, restart server.js (or call POST /api/admin/reload-chunks).
 */

const fs = require("fs");
const path = require("path");
const { MongoClient } = require("mongodb");

require("dotenv").config({ path: path.join(__dirname, ".env") });

// Target size of each chunk in characters. Small chunks work best for small LLMs.
const CHUNK_SIZE = 500;

// How many chunks we embed in one Ollama request.
const BATCH_SIZE = 10;

/**
 * Split text into chunks.
 * Strategy: split by blank lines (paragraphs), then pack paragraphs together
 * until a chunk is about CHUNK_SIZE characters. Very long paragraphs are split
 * further by sentence or line.
 */
function chunkText(text) {
  // Normalize Windows line endings and split into paragraphs
  const paragraphs = text
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(Boolean);

  // Break any paragraph that is longer than CHUNK_SIZE into smaller pieces
  const pieces = [];
  for (const p of paragraphs) {
    if (p.length <= CHUNK_SIZE) {
      pieces.push(p);
      continue;
    }
    const parts = p.split(/(?<=[.!?])\s+|\n/).filter(Boolean);
    let current = "";
    for (const part of parts) {
      if ((current + " " + part).length > CHUNK_SIZE && current) {
        pieces.push(current.trim());
        current = part;
      } else {
        current += (current ? " " : "") + part;
      }
    }
    if (current.trim()) pieces.push(current.trim());
  }

  // Pack small pieces together so chunks are not too tiny
  const chunks = [];
  let buffer = "";
  for (const piece of pieces) {
    if ((buffer + "\n\n" + piece).length > CHUNK_SIZE && buffer) {
      chunks.push(buffer.trim());
      buffer = piece;
    } else {
      buffer += (buffer ? "\n\n" : "") + piece;
    }
  }
  if (buffer.trim()) chunks.push(buffer.trim());

  return chunks;
}

/**
 * Get embeddings for a list of texts in one request.
 * Ollama's /api/embed accepts an array and returns one vector per text.
 */
async function embedBatch(texts) {
  const response = await fetch(`${process.env.OLLAMA_URL}/api/embed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.EMBED_MODEL,
      input: texts
    })
  });

  if (!response.ok) {
    throw new Error(`Embedding error: ${await response.text()}`);
  }

  const result = await response.json();
  return result.embeddings;
}

async function main() {
  // Which file to ingest
  const fileName = process.argv[2] || "college-info.txt";
  const filePath = process.argv[2]
    ? path.resolve(fileName)
    : path.join(__dirname, fileName);

  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }

  // 1. Read and chunk the file
  const text = fs.readFileSync(filePath, "utf8");
  const chunks = chunkText(text);
  console.log(`File: ${fileName}`);
  console.log(`Created ${chunks.length} chunks`);

  if (chunks.length === 0) {
    throw new Error("The file is empty, nothing to ingest.");
  }

  // 2. Create embeddings in batches
  const records = [];
  for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
    const batch = chunks.slice(i, i + BATCH_SIZE);
    const embeddings = await embedBatch(batch);

    batch.forEach((chunkText, j) => {
      records.push({
        source: path.basename(fileName), // shown as the source in chat answers
        chunkIndex: i + j,
        text: chunkText,
        embedding: embeddings[j]
      });
    });

    console.log(`Embedded ${Math.min(i + BATCH_SIZE, chunks.length)} / ${chunks.length}`);
  }

  // 3. Save to MongoDB
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();

  try {
    const db = client.db(process.env.DB_NAME);
    const collection = db.collection("document_chunks");

    // Remove old chunks from this same file so re-running does not duplicate
    const deleted = await collection.deleteMany({ source: path.basename(fileName) });
    if (deleted.deletedCount) {
      console.log(`Removed ${deleted.deletedCount} old chunks from this file`);
    }

    await collection.insertMany(records);

    const total = await collection.countDocuments();
    console.log(`Saved ${records.length} chunks to database "${process.env.DB_NAME}"`);
    console.log(`document_chunks now has ${total} documents in total`);
    console.log(`Embedding size: ${records[0].embedding.length}`);
  } finally {
    await client.close();
  }

  console.log("Done. Now restart server.js and test /api/debug again.");
}

main().catch(error => {
  console.error("Ingestion failed:", error.message);
  process.exit(1);
});