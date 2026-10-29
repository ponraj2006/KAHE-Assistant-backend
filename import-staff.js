/**
 * KAHE Assistant - Import staff details into MongoDB
 *
 * Reads staff records and saves them into the configured staff collection.
 *
 * Usage (run in the backend folder, next to server.js):
 *   node import-staff.js              -> uses staffs.json
 *   node import-staff.js other.json   -> uses another file
 *
 * Rules:
 *  - Entries with "_example": true are skipped (they are only samples).
 *  - Every real entry needs a name. Department and office details are optional.
 *  - "building" and "room" must match the rooms collection (for example
 *    "S Block" and "207") so the staff show up with that room's answer.
 *  - "keywords" is optional: short names that people type, such as ["cse", "cs"].
 *  - "image" is optional: a link, or a file name from the staff-images folder.
 *  - Common MongoDB Compass field names such as "role", "img", and
 *    "Mobile Number" are mapped to the fields used by the assistant.
 *  - Running it again updates existing staff rather than inserting duplicates.
 *
 * Only store contact details that the college publishes officially.
 */

const fs = require("fs");
const path = require("path");
const { MongoClient } = require("mongodb");

require("dotenv").config({ path: path.join(__dirname, ".env") });

/** Trim a value if it is a string, otherwise return an empty string. */
function clean(value) {
  return typeof value === "string" || typeof value === "number"
    ? String(value).trim()
    : "";
}

function normalizedFields(entry) {
  return new Map(
    Object.entries(entry).map(([key, value]) => [
      key.toLowerCase().replace(/[^a-z0-9]/g, ""),
      value
    ])
  );
}

function field(fields, ...names) {
  for (const name of names) {
    const value = fields.get(name.toLowerCase().replace(/[^a-z0-9]/g, ""));
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return undefined;
}

async function main() {
  const fileName = process.argv[2] || "staffs.json";
  let filePath = process.argv[2]
    ? path.resolve(fileName)
    : path.join(__dirname, fileName);

  if (
    process.argv[2] &&
    !path.isAbsolute(fileName) &&
    !fs.existsSync(filePath)
  ) {
    filePath = path.resolve(__dirname, "..", fileName);
  }

  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }

  const entries = JSON.parse(fs.readFileSync(filePath, "utf8"));
  if (!Array.isArray(entries)) {
    throw new Error("The JSON file must contain an array [ ... ] of staff.");
  }

  const operations = [];
  const problems = [];
  let skipped = 0;

  entries.forEach((e, index) => {
    if (!e || typeof e !== "object" || Array.isArray(e)) {
      problems.push(`Entry #${index + 1} must be an object`);
      return;
    }

    // Skip sample rows
    if (e._example === true) {
      skipped++;
      return;
    }

    const fields = normalizedFields(e);
    const name = clean(field(fields, "name", "fullName"));
    const department = clean(field(fields, "department", "dept"));
    const email = clean(field(fields, "email"));

    if (!name) {
      problems.push(`Entry #${index + 1} needs a name`);
      return;
    }
    if (email && !/^\S+@\S+\.\S+$/.test(email)) {
      problems.push(`Entry #${index + 1} (${name}) has an invalid email`);
      return;
    }

    const record = {
      name,
      designation: clean(field(fields, "designation", "role")),
      department,
      building: clean(field(fields, "building", "block")),
      room: clean(field(fields, "room", "roomNumber", "office")),
      email,
      phone: clean(field(fields, "phone", "mobile", "mobileNumber", "contactNumber"))
    };

    const suppliedKeywords = field(fields, "keywords");
    const specialization = clean(field(fields, "specialization", "speciality"));
    const keywords = Array.isArray(suppliedKeywords)
      ? suppliedKeywords.filter(value => typeof value === "string")
      : [];
    if (specialization) keywords.push(...specialization.split(/[,;/|]+/));
    record.keywords = [...new Set(keywords.map(value => value.trim().toLowerCase()).filter(Boolean))];

    const image = clean(field(fields, "image", "img", "photo", "photoUrl", "imageUrl"));
    if (image) record.image = image;

    const metadata = {
      qualification: clean(field(fields, "qualification", "qualifications")),
      teachingExperience: clean(field(fields, "teachingExperience")),
      researchExperience: clean(field(fields, "researchExperience")),
      specialization,
      publications: clean(field(fields, "publications")),
      scopus: clean(field(fields, "scopus")),
      peerReviewed: clean(field(fields, "peerReviewed")),
      phdProduced: clean(field(fields, "phdProduced")),
      phdGuiding: clean(field(fields, "phdGuiding"))
    };
    for (const [key, value] of Object.entries(metadata)) {
      if (value) record[key] = value;
    }

    const filter = email
      ? { name, $or: [{ email }, { Email: email }] }
      : {
          name,
          ...(record.designation
            ? { $or: [{ designation: record.designation }, { role: record.designation }] }
            : {}),
          ...(department ? { department } : {}),
          ...(record.building ? { building: record.building } : {}),
          ...(record.room ? { room: record.room } : {})
        };
    operations.push({
      updateOne: {
        filter,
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
    throw new Error("Nothing to import. Replace the example rows with your real staff.");
  }

  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing from the backend .env file.");
  }
  if (!process.env.DB_NAME) {
    throw new Error("DB_NAME is missing from the backend .env file.");
  }
  const staffCollection = process.env.STAFF_COLLECTION || "staffs";

  const client = new MongoClient(process.env.MONGODB_URI);
  try {
    await client.connect();
    const db = client.db(process.env.DB_NAME);
    const collection = db.collection(staffCollection);
    const result = await collection.bulkWrite(operations);

    console.log(`Database: ${process.env.DB_NAME}`);
    console.log(`Collection: ${staffCollection}`);
    console.log(`Imported: ${operations.length} (new: ${result.upsertedCount}, updated: ${result.modifiedCount})`);
    if (skipped) console.log(`Skipped example rows: ${skipped}`);
    console.log(`${staffCollection} collection now has ${await collection.countDocuments()} documents`);
  } finally {
    await client.close();
  }
}

main().catch(error => {
  console.error("Import failed:", error.message);
  process.exit(1);
});