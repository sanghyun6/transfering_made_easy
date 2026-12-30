export type Course = { code: string; title: string; units: string };

export type Row = { options: string[][]; notes: string[] };

export type Member = {
  tag: string;
  level: string;
  level_reason?: string;
  heading: string;
  kind: string;
  label: string;
  instruction: string;
  options: string[][];
  sections?: { rows: Row[] }[];
  notes: string[];
  review_reason: string;
};

export type Card = {
  number: number;
  level: string;
  kind: "course" | "and" | "choice";
  options: string[][];
  members: Member[];
  tags: string[];
  overlaps: Record<string, number[]>;
  covered: boolean[];
};

export type Target = { tag: string; school: string; major: string; year: string; url: string };

export type PlanData = {
  college: string;
  requested_year?: string;
  targets: Target[];
  cards: Card[];
  unavailable: Member[];
  review: Member[];
  courses: Record<string, Course>;
};

export type Choices = Record<string, number>;

export function optionKey(option: string[]) {
  return option.join(" + ");
}

export function unitsLabel(units: string) {
  if (!units) return "";
  return units.includes("-") ? `${units} units` : `${units} units`;
}

export function unitBounds(units: string): [number, number] {
  const parts = units
    .split("-")
    .map((part) => Number(part))
    .filter((part) => Number.isFinite(part));
  if (!parts.length) return [0, 0];
  return [Math.min(...parts), Math.max(...parts)];
}

export function fixedCards(plan: PlanData) {
  return plan.cards.filter((card) => card.kind !== "choice");
}

export function choiceCards(plan: PlanData) {
  return plan.cards.filter((card) => card.kind === "choice");
}

export function takenCourses(plan: PlanData, choices: Choices) {
  const taken = new Set<string>();
  for (const card of fixedCards(plan)) {
    for (const code of card.options[0] || []) taken.add(code);
  }
  for (const card of choiceCards(plan)) {
    const index = choices[String(card.number)];
    if (index === undefined) continue;
    for (const code of card.options[index] || []) taken.add(code);
  }
  return taken;
}

export function optionCovered(option: string[], taken: Set<string>) {
  return option.length > 0 && option.every((code) => taken.has(code));
}

export function requirementDone(card: Card, choices: Choices, taken: Set<string>) {
  if (choices[String(card.number)] !== undefined) return true;
  return card.options.some((option) => optionCovered(option, taken));
}

export function chosenOption(card: Card, choices: Choices, taken: Set<string>) {
  const index = choices[String(card.number)];
  if (index !== undefined) return card.options[index];
  return card.options.find((option) => optionCovered(option, taken));
}

/** "required" when any requirement the course is being taken for is required. */
export function courseLevel(plan: PlanData, choices: Choices, code: string) {
  const taken = takenCourses(plan, choices);
  const required = plan.cards.some(
    (card) => card.level === "required" && chosenOption(card, choices, taken)?.includes(code),
  );
  return required ? "required" : "recommended";
}

/**
 * ASSIST's small print for one university's requirement. With `codes`, rows
 * that do not involve any of those courses are left out, and so is small print
 * that names a different course ("COMSC 140: ..." while showing MATH 192).
 */
export function memberNotes(member: Member, codes?: string[], courses: PlanData["courses"] = {}) {
  const notes = new Set(member.notes);
  for (const section of member.sections || []) {
    for (const row of section.rows) {
      if (codes && !row.options.some((option) => option.some((code) => codes.includes(code)))) continue;
      for (const note of row.notes) {
        const about = note.split(":")[0];
        if (codes && courses[about] && !codes.includes(about)) continue;
        notes.add(note);
      }
    }
  }
  // Wording such as "Required for admission" only repeats the level.
  if (member.level === "required" && member.level_reason) notes.delete(member.level_reason);
  return [...notes];
}

/** Small print on a card, each line tagged with the university it comes from. */
export function cardNotes(plan: PlanData, card: Card, codes = card.options.flat()) {
  const notes = card.members.flatMap((member) =>
    memberNotes(member, codes, plan.courses).map((note) => `${member.tag}: ${note}`),
  );
  return [...new Set(notes)];
}

/** Small print that applies to one course on the final list. */
export function courseNotes(plan: PlanData, choices: Choices, code: string) {
  const taken = takenCourses(plan, choices);
  const notes = plan.cards.flatMap((card) =>
    chosenOption(card, choices, taken)?.includes(code) ? cardNotes(plan, card, [code]) : [],
  );
  return [...new Set(notes)];
}

export function schoolsForCourse(plan: PlanData, choices: Choices, code: string) {
  const taken = takenCourses(plan, choices);
  const tags = new Set<string>();
  for (const card of plan.cards) {
    const option = card.kind === "choice" ? chosenOption(card, choices, taken) : card.options[0];
    if (option?.includes(code)) card.tags.forEach((tag) => tags.add(tag));
  }
  return plan.targets.map((target) => target.tag).filter((tag) => tags.has(tag));
}

const GROUPS: { name: string; prefixes: string[] }[] = [
  { name: "Mathematics", prefixes: ["MATH"] },
  { name: "Physics & Engineering", prefixes: ["PHYS", "ENGIN", "ENGR", "ENGRT", "EGR"] },
  { name: "Science", prefixes: ["CHEM", "BIOL", "BIO", "BIOSC", "ANAT", "PHYSO", "GEOL", "ASTR"] },
  { name: "Computer Science", prefixes: ["COMSC", "CIS", "CS", "COMP"] },
  {
    name: "Social Science & Economics",
    prefixes: ["ECON", "POLS", "POLSC", "PSYCH", "PSYC", "SOC", "SOCI", "ANTHR", "HIST", "PHIL"],
  },
];

export function subjectGroup(code: string) {
  const prefix = code.split(" ")[0] || "";
  return GROUPS.find((group) => group.prefixes.includes(prefix))?.name || "Other";
}

export const SUBJECT_ORDER = [...GROUPS.map((group) => group.name), "Other"];

export function shortSchool(name: string) {
  return name
    .replace("University of California, ", "UC ")
    .replace("California State University, ", "")
    .replace("California Polytechnic University, ", "Cal Poly ");
}
