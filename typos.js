/* ------------------------------------------------------------------ */
/* Spelling data used by server.js                                     */
/* Add more entries whenever you notice a new mistake.                 */
/* ------------------------------------------------------------------ */

// Exact fixes: wrong spelling -> correct word (keys must be lowercase).
const TYPO_FIXES = {
  tean: "dean", deen: "dean", dian: "dean",
  coures: "courses", cource: "courses", cources: "courses", couse: "courses", corse: "courses", courese: "courses",
  colage: "college", collage: "college", collge: "college",
  admision: "admission", admisson: "admission", addmission: "admission", admissons: "admissions",
  fess: "fees", hostal: "hostel", hostle: "hostel",
  libary: "library", libraray: "library",
  placment: "placement", placments: "placements",
  scholorship: "scholarship", scolarship: "scholarship", scholarhip: "scholarship",
  deparment: "department", depatment: "department", departmnt: "department",
  chancelor: "chancellor", chanceller: "chancellor", chancellar: "chancellor",
  registrer: "registrar", registerar: "registrar", registar: "registrar", registrat: "registrar", regitrar: "registrar",
  faculity: "faculty", facluty: "faculty",
  tution: "tuition", eligibilty: "eligibility", silabus: "syllabus", campas: "campus"
};

// Words the assistant is expected to be asked about. Fuzzy matching snaps near-misses to these.
const DOMAIN_TERMS = new Set([
  "registrar", "chancellor", "chairman", "principal", "director", "secretary", "controller",
  "examination", "examinations", "department", "departments", "faculty", "professor", "proctor",
  "admission", "admissions", "scholarship", "scholarships", "placement", "placements",
  "hostel", "library", "campus", "canteen", "cafeteria", "transport", "laboratory",
  "syllabus", "curriculum", "semester", "timetable", "internship", "convocation",
  "eligibility", "tuition", "courses", "course", "college", "accreditation", "affiliation",
  "research", "sports", "warden", "dean", "vice", "management", "trustee", "trustees"
]);

// Valid words we must never "correct".
const COMMON_WORDS = new Set([
  "register", "which", "where", "about", "please", "there", "their", "these", "those", "would",
  "could", "should", "after", "before", "other", "apply", "contact", "address", "number",
  "details", "email", "phone", "office", "students", "student", "timing", "timings"
]);

module.exports = { TYPO_FIXES, DOMAIN_TERMS, COMMON_WORDS };
