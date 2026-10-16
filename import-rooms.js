/**
 * KAHE Assistant - Import campus rooms/locations into MongoDB
 *
 * Reads rooms.json and saves every entry into the "rooms" collection.
 *
 * Usage (run in the backend folder, next to server.js):
 *   node import-rooms.js              -> uses rooms.json
 *   node import-rooms.js other.json   -> uses another file
 *
 * Rules:
 *  - Entries with "_example": true are skipped (they are only samples).
 *  - Every real entry needs: building, room, valid latitude and longitude.
 *  - Running it again updates existing rooms (matched by building + room),
 *    so it never creates duplicates.
 */

require("dotenv").config();

const fs = require("fs");
const path = require("path");
const { MongoClient } = require("mongodb");

async function main() {
  const fileName = process.argv[2] || "rooms.json";
  const filePath = path.resolve(fileName);

  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }

  const entries = JSON.parse(fs.readFileSync(filePath, "utf8"));
  if (!Array.isArray(entries)) {
    throw new Error("The JSON file must contain an array [ ... ] of rooms.");
  }

  const operations = [];
  const problems = [];
  let skipped = 0;

  entries.forEach((e, index) => {
    // Skip sample rows
    if (e._example) {
      skipped++;
      return;
    }

    // Validate each real entry
    const ok =
      typeof e.building === "string" && e.building.trim() &&
      typeof e.room === "string" && e.room.trim() &&
      Number.isFinite(e.latitude) && e.latitude >= -90 && e.latitude <= 90 &&
      Number.isFinite(e.longitude) && e.longitude >= -180 && e.longitude <= 180 &&
      !(e.latitude === 0 && e.longitude === 0); // 0,0 means "not filled in"

    if (!ok) {
      problems.push(`Entry #${index + 1} (${e.building || "?"} / ${e.room || "?"}) is missing a field or has invalid coordinates`);
      return;
    }

    const record = {
      building: e.building.trim(),
      room: e.room.trim(),
      department: typeof e.department === "string" ? e.department.trim() : "",
      floor: e.floor ?? null,
      latitude: e.latitude,
      longitude: e.longitude,
      verified: true
    };

    operations.push({
      updateOne: {
        filter: { building: record.building, room: record.room },
        update: { $set: record },
        upsert: true
      }
    });
  });

  if (problems.length) {
    console.log("Problems found (these entries were NOT imported):");
    problems.forEach(p => console.log("  - " + p));
  }

  if (operations.length === 0) {
    throw new Error("Nothing to import. Replace the example rows with your real rooms.");
  }

  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();

  try {
    const db = client.db(process.env.DB_NAME);
    const result = await db.collection("rooms").bulkWrite(operations);

    console.log(`Database: ${process.env.DB_NAME}`);
    console.log(`Imported: ${operations.length} (new: ${result.upsertedCount}, updated: ${result.modifiedCount})`);
    if (skipped) console.log(`Skipped example rows: ${skipped}`);
    console.log(`rooms collection now has ${await db.collection("rooms").countDocuments()} documents`);
  } finally {
    await client.close();
  }
}

main().catch(error => {
  console.error("Import failed:", error.message);
  process.exit(1);
});
