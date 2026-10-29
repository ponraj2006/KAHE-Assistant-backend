// shared/aliasMap.js

const ALIAS_MAP = Object.freeze({
  // Institution / brand
  "kahe": "Karpagam Academy of Higher Education",
  "karpagam": "Karpagam Academy of Higher Education",
  "karpagam academy": "Karpagam Academy of Higher Education",
  "karpagam academy of higher education": "Karpagam Academy of Higher Education",
  "karpagam university": "Karpagam Academy of Higher Education",
  "kahedu": "Karpagam Academy of Higher Education",
  "kahedu.edu.in": "Karpagam Academy of Higher Education",
  "kct": "Karpagam Charity Trust",
  "deemed university": "Deemed to be University",
  "deemed to be university": "Deemed to be University",

  // Leadership / governance
  "president": "President",
  "vc": "Vice Chancellor",
  "vice chancellor": "Vice Chancellor",
  "registrar": "Registrar",
  "dean": "Dean",
  "dsa": "Dean Student Affairs",
  "dean student affairs": "Dean Student Affairs",
  "director research": "Director Research",
  "research director": "Director Research",
  "ipr head": "Head IPR Centre",
  "head ipr": "Head IPR Centre",
  "head of ipr": "Head IPR Centre",
  "vasanthakumar": "Dr. R. Vasanthakumar",
  "venkatachalapathy": "Dr. B. Venkatachalapathy",
  "pradeep": "Dr. B. V. Pradeep",
  "tamilarasi": "Dr. P. Tamilarasi",
  "sridhar": "Lt. Dr. K. P. Sridhar",
  "hariprasath": "Dr. L. Hariprasath",

  // Vision / mission
  "vision": "Vision",
  "mission": "Mission",
  "core values": "Core Values",

  // Accreditation / ranking
  "naac": "NAAC",
  "naac a+": "NAAC A+",
  "nirf": "NIRF",
  "nirf 2025": "NIRF Ranking 2025",
  "nirf ranking": "NIRF Ranking",
  "iso": "ISO",
  "iso 9001": "ISO 9001:2015",
  "iso 14001": "ISO 14001:2015",
  "ugc": "UGC",
  "aicte": "AICTE",
  "coa": "Council of Architecture",
  "pci": "Pharmacy Council of India",
  "aiu": "Association of Indian Universities",
  "dsir": "DSIR",
  "siro": "DSIR Recognized Research Institution (SIRO)",
  "iic": "Institution Innovation Council",
  "mhrd": "MHRD",
  "cpcsea": "CPCSEA",
  "dst-fist": "DST-FIST",

  // Strength
  "students": "Students",
  "student strength": "Student and Staff Strength",
  "staff": "Teaching and Non-Teaching Staff",
  "staffs": "Teaching and Non-Teaching Staff",
  "teaching staff": "Teaching and Non-Teaching Staff",
  "non teaching staff": "Teaching and Non-Teaching Staff",
  "faculty": "Faculty Members",
  "faculty members": "Faculty Members",
  "faculties": "Faculties",
  "doctorates": "Doctorates and Post-Doctoral Fellows",

  // Faculties
  "foe": "Faculty of Engineering",
  "faculty of engineering": "Faculty of Engineering",
  "fascm": "Faculty of Arts, Science, Commerce and Management",
  "faculty of arts science commerce and management": "Faculty of Arts, Science, Commerce and Management",
  "fop": "Faculty of Pharmacy",
  "faculty of pharmacy": "Faculty of Pharmacy",
  "fadp": "Faculty of Architecture Design and Planning",
  "faculty of architecture design and planning": "Faculty of Architecture Design and Planning",
  "ahs": "Faculty of Allied Health Sciences",
  "allied health": "Faculty of Allied Health Sciences",
  "allied health sciences": "Faculty of Allied Health Sciences",
  "performing arts": "Faculty of Performing Arts",
  "faculty of performing arts": "Faculty of Performing Arts",

  // Departments / disciplines
  "cs": "Computer Science",
  "computer science": "Computer Science",
  "computer science department": "Computer Science Department",
  "cs department": "Computer Science Department",
  "cs dept": "Computer Science Department",
  "cs hod": "Computer Science Head of Department",
  "cse": "Computer Science and Engineering",
  "cse department": "Computer Science and Engineering Department",
  "cse dept": "Computer Science and Engineering Department",
  "cse hod": "Computer Science and Engineering Head of Department",
  "computer science and engineering": "Computer Science and Engineering",
  "it": "Information Technology",
  "information technology": "Information Technology",
  "it department": "Information Technology Department",
  "it dept": "Information Technology Department",
  "it hod": "Information Technology Head of Department",
  "it department hod": "Information Technology Head of Department",
  "it dept hod": "Information Technology Head of Department",
  "information technology department": "Information Technology Department",
  "information technology hod": "Information Technology Head of Department",
  "ece": "Electronics and Communication Engineering",
  "electronics and communication engineering": "Electronics and Communication Engineering",
  "eee": "Electrical and Electronics Engineering",
  "electrical and electronics engineering": "Electrical and Electronics Engineering",
  "mech": "Mechanical Engineering",
  "mechanical": "Mechanical Engineering",
  "mechanical engineering": "Mechanical Engineering",
  "civil": "Civil Engineering",
  "civil engineering": "Civil Engineering",
  "bme": "Biomedical Engineering",
  "biomedical": "Biomedical Engineering",
  "biomedical engineering": "Biomedical Engineering",
  "ai": "Artificial Intelligence",
  "ds": "Data Science",
  "aids": "Artificial Intelligence and Data Science",
  "ai & ds": "Artificial Intelligence and Data Science",
  "ai and data science": "Artificial Intelligence and Data Science",
  "artificial intelligence and data science": "Artificial Intelligence and Data Science",
  "csbs": "Computer Science and Business Systems",
  "computer science and business systems": "Computer Science and Business Systems",
  "cyber security": "Cyber Security",
  "vlsi": "VLSI Design",
  "biotech": "Biotechnology",
  "biotechnology": "Biotechnology",
  "food tech": "Food Technology",
  "food technology": "Food Technology",
  "architecture": "Architecture",
  "pharmacy": "Pharmacy",
  "nursing": "Nursing",
  "commerce": "Commerce",
  "management": "Management",
  "music": "Music",
  "violin": "Violin",
  "bharatanatyam": "Bharatanatyam",

  // Roles
  "hod": "Head of Department",
  "head": "Head of Department",
  "head of department": "Head of Department",
  "head of the department": "Head of Department",

  // Programs
  "bcom": "B.Com.",
  "b.com": "B.Com.",
  "bcom computer application": "B.Com. Computer Application",
  "b.com computer application": "B.Com. Computer Application",
  "bcom information technology": "B.Com. Information Technology",
  "b.com information technology": "B.Com. Information Technology",
  "bba": "BBA",
  "bca": "BCA",
  "bsc": "B.Sc.",
  "b.sc": "B.Sc.",
  "bsc computer science": "B.Sc. Computer Science",
  "b.sc computer science": "B.Sc. Computer Science",
  "bsc information technology": "B.Sc. Information Technology",
  "b.sc information technology": "B.Sc. Information Technology",
  "be": "B.E.",
  "b.e": "B.E.",
  "b.e.": "B.E.",
  "btech": "B.Tech.",
  "b.tech": "B.Tech.",
  "b.tech.": "B.Tech.",
  "barch": "B.Arch",
  "b.arch": "B.Arch",
  "bdes": "B.Des.",
  "b.des": "B.Des.",
  "bpharm": "B.Pharm.",
  "b.pharm": "B.Pharm.",
  "pharmd": "Pharm.D",
  "pharm d": "Pharm.D",
  "mba": "MBA",
  "mca": "MCA",
  "mcom": "M.Com.",
  "m.com": "M.Com.",
  "msc": "M.Sc.",
  "m.sc": "M.Sc.",
  "me": "M.E.",
  "m.e": "M.E.",
  "m.e.": "M.E.",
  "mtech": "M.Tech.",
  "m.tech": "M.Tech.",
  "march": "M.Arch",
  "m.arch": "M.Arch",
  "mplan": "M.Plan",
  "m.plan": "M.Plan",
  "mpharm": "M.Pharm",
  "m.pharm": "M.Pharm",
  "phd": "Ph.D.",
  "ph.d": "Ph.D.",
  "ph.d.": "Ph.D.",
  "mphil": "M.Phil.",
  "m.phil": "M.Phil.",
  "ug": "Undergraduate",
  "pg": "Postgraduate",

  // Admissions / exams / fees
  "admission": "Admissions",
  "admissions": "Admissions",
  "application": "Application",
  "deadline": "Application Deadlines",
  "entrance": "Entrance Exams",
  "eligibility": "Eligibility",
  "keee": "KEEE",
  "nata": "NATA",
  "cat": "CAT",
  "tancet": "TANCET",
  "gate": "GATE",
  "cuet": "CUET",
  "fee": "Fee Structure",
  "fees": "Fee Structure",
  "fee structure": "Fee Structure",
  "tuition": "Tuition Fee",
  "hostel fee": "Hostel Fees",
  "hostel fees": "Hostel Fees",

  // Research / innovation
  "research": "Research and Innovation",
  "cfir": "Centre for Interdisciplinary Research",
  "centre for interdisciplinary research": "Centre for Interdisciplinary Research",
  "ipr": "Centre for Intellectual Property Rights",
  "centre for intellectual property rights": "Centre for Intellectual Property Rights",
  "patents": "Patents",
  "publications": "Research Articles Published",
  "funding": "Funding Received",
  "tbi": "Technology Business Incubator",
  "technology business incubator": "Technology Business Incubator",
  "startup": "Startup Ecosystem",
  "startups": "Startup Ecosystem",

  // International
  "oia": "Office of International Affairs",
  "office of international affairs": "Office of International Affairs",
  "international": "International Collaborations",
  "collaborations": "International Collaborations",
  "mou": "MoU",
  "mous": "MoUs",
  "segi": "SEGi University, Malaysia",
  "taipei": "University of Taipei, Taiwan",
  "palawan": "Palawan State University, Philippines",
  "tambov": "Tambov State Technical University, Russia",

  // Campus / facilities
  "campus": "Campus and Facilities",
  "facilities": "Campus and Facilities",
  "library": "Library",
  "ilms": "Integrated Library Management System",
  "ndl": "National Digital Library",
  "ieee": "IEEE",
  "ebsco": "EBSCO",
  "j-gate": "J-Gate",
  "hostel": "Hostel",
  "boys hostel": "Boys Hostel",
  "girls hostel": "Girls Hostel",
  "auditorium": "Auditorium",
  "open auditorium": "Open Auditorium",
  "indoor auditorium": "Indoor Auditorium",
  "seminar hall": "Seminar Hall",
  "gym": "Gymnasium",
  "gymnasium": "Gymnasium",
  "yoga": "Yoga Centre",
  "health care": "Health Care Centre",
  "health care centre": "Health Care Centre",
  "ambulance": "Ambulance Facility",
  "transport": "Transport Facility",
  "cafeteria": "Cafeteria",
  "canteen": "Cafeteria",
  "wifi": "Wi-Fi",
  "wi-fi": "Wi-Fi",
  "idea lab": "AICTE IDEA Lab",

  // Student life
  "ncc": "NCC",
  "nss": "NSS",
  "rotaract": "Rotaract Club of KAHE",
  "media club": "Media Club",
  "digital marketing club": "Digital Marketing Club",
  "aws": "AWS Student Builder Group",
  "pranaya": "Pranaya",
  "varnam": "Varnam",
  "rivals": "Rivals",
  "astra": "Astra",
  "kural": "Kural",
  "sathur": "Sathur",
  "unnat bharat": "Unnat Bharat Abhiyan",
  "unnat bharat abhiyan": "Unnat Bharat Abhiyan",
  "swachh bharat": "Swachh Bharat Abhiyan",
  "swachh bharat abhiyan": "Swachh Bharat Abhiyan",
  "sports": "Sports and Fitness",
  "clubs": "Clubs and Societies",
  "festivals": "Annual Festivals",
  "sih": "Smart India Hackathon",
  "ncit": "NCIT",

  // Placement / career
  "placement": "Placement and Career",
  "placements": "Placement and Career",
  "career": "Placement and Career",

  // Misc
  "alumni": "Notable Alumni Contribution",
  "community engagement": "Community Engagement"
});

// These are too ambiguous to replace inside a sentence.
// Use them only when the whole query exactly equals the alias.
const EXACT_ONLY = new Set([
  "it", "cs", "be", "me", "ai", "ds", "vc", "ug", "pg", "head"
]);

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeQuery(query) {
  return String(query || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

function expandQuery(query) {
  const normalized = normalizeQuery(query);

  // 1) Exact alias match first
  if (ALIAS_MAP[normalized]) {
    return ALIAS_MAP[normalized];
  }

  // 2) Replace longer aliases first to avoid partial replacement
  let result = String(query || "");
  const aliases = Object.keys(ALIAS_MAP).sort((a, b) => b.length - a.length);

  for (const alias of aliases) {
    if (EXACT_ONLY.has(alias)) continue;

    const regex = new RegExp(`\\b${escapeRegExp(alias)}\\b`, "gi");
    result = result.replace(regex, ALIAS_MAP[alias]);
  }

  return result;
}

module.exports = { ALIAS_MAP, expandQuery };