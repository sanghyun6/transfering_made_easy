"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { APP_NAME } from "@/lib/app";
import {
  Card,
  Choices,
  PlanData,
  SUBJECT_ORDER,
  cardNotes,
  choiceCards,
  courseLevel,
  courseNotes,
  fixedCards,
  memberNotes,
  optionCovered,
  requirementDone,
  schoolsForCourse,
  shortSchool,
  subjectGroup,
  takenCourses,
  unitBounds,
  unitsLabel,
} from "@/lib/plan-model";

function courseLine(plan: PlanData, code: string) {
  const course = plan.courses[code];
  if (!course) return code;
  return `${course.code}  ${course.title}${course.units ? ` · ${unitsLabel(course.units)}` : ""}`;
}

function optionUnits(plan: PlanData, option: string[]) {
  let low = 0;
  let high = 0;
  for (const code of option) {
    const [a, b] = unitBounds(plan.courses[code]?.units || "");
    low += a;
    high += b;
  }
  if (!low && !high) return "";
  return low === high ? `${low} units` : `${low}–${high} units`;
}

function RecommendedBadge() {
  return (
    <span className="whitespace-nowrap border border-dashed border-neutral-400 px-1.5 py-0.5 text-[11px] font-normal text-neutral-600">
      Recommended
    </span>
  );
}

function Notes({ notes }: { notes: string[] }) {
  if (!notes.length) return null;
  return (
    <ul className="mt-1 space-y-0.5 text-xs text-amber-800">
      {notes.map((note) => (
        <li key={note}>Note · {note}</li>
      ))}
    </ul>
  );
}

export function PlanView({
  planId,
  plan,
  initialChoices,
  userName,
}: {
  planId: string;
  plan: PlanData;
  initialChoices: Choices;
  userName: string;
}) {
  const [choices, setChoices] = useState<Choices>(initialChoices);
  const [view, setView] = useState<"all" | "school">("all");
  const [openBrowse, setOpenBrowse] = useState<number | null>(null);
  const [query, setQuery] = useState("");

  const taken = useMemo(() => takenCourses(plan, choices), [plan, choices]);
  const allChoices = choiceCards(plan);
  const choicesNeeded = allChoices.filter((card) => card.level === "required");
  const optionalChoices = allChoices.filter((card) => card.level !== "required");
  // Only required choices hold the list back. Recommended ones can be skipped.
  const remaining = choicesNeeded.filter((card) => !requirementDone(card, choices, taken)).length;
  const complete = remaining === 0;
  const requirementCount =
    plan.cards.reduce((sum, card) => sum + card.members.length, 0) + plan.unavailable.length + plan.review.length;

  async function persist(next: Choices) {
    setChoices(next);
    await fetch(`/api/plans/${planId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ choices: next }),
    });
  }

  function choose(card: Card, index: number) {
    const key = String(card.number);
    const next = { ...choices };
    if (next[key] === index) delete next[key];
    else next[key] = index;
    void persist(next);
  }

  const listCodes = [...taken].sort();
  const grouped = SUBJECT_ORDER.map((name) => ({
    name,
    codes: listCodes.filter((code) => subjectGroup(code) === name),
  })).filter((group) => group.codes.length > 0);

  const recommendedCodes = new Set(listCodes.filter((code) => courseLevel(plan, choices, code) === "recommended"));
  const requiredCodes = listCodes.filter((code) => !recommendedCodes.has(code));

  return (
    <div className="min-h-screen bg-white text-black">
      <header className="no-print flex items-center justify-between border-b border-neutral-200 px-6 py-4">
        <Link href="/" className="text-sm font-medium">
          {APP_NAME}
        </Link>
        <div className="flex items-center gap-4 text-sm">
          <span>{userName}</span>
          <Link href="/plans" className="underline">
            My plans
          </Link>
          <Link href="/" className="border border-neutral-300 px-3 py-1.5">
            Edit search
          </Link>
          <button type="button" className="text-neutral-500 underline" onClick={() => signOut({ callbackUrl: "/" })}>
            Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        <p className="text-[11px] tracking-[0.16em] text-neutral-500">
          {plan.college.toUpperCase()} · {plan.requested_year || plan.targets[0]?.year}
        </p>
        <h1 className="mt-2 text-3xl font-medium tracking-tight">Your transfer plan</h1>
        <p className="mt-2 text-sm text-neutral-600">
          {requirementCount} requirements across {plan.targets.length} schools, reduced to {plan.cards.length} unique
          ones through overlap
        </p>
        <ul className="mt-3 space-y-1 text-sm text-neutral-600">
          {plan.targets.map((target) => (
            <li key={target.tag}>
              {target.tag}: {shortSchool(target.school)}, {target.major}
              {plan.requested_year && target.year !== plan.requested_year
                ? ` · using ${target.year}`
                : ` · ${target.year}`}
            </li>
          ))}
        </ul>

        <section className="mt-12">
          <p className="text-[11px] tracking-[0.16em] text-neutral-500">STEP 1</p>
          <h2 className="mt-1 text-xl font-medium">Everything you need, at a glance</h2>
          <p className="mt-2 text-sm text-neutral-600">
            Every requirement for every school in one place. Dots show which schools each course counts toward.
          </p>
          <div className="no-print mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => setView("all")}
              className={`border px-3 py-1.5 text-sm ${view === "all" ? "border-black bg-black text-white" : "border-neutral-300"}`}
            >
              All courses
            </button>
            <button
              type="button"
              onClick={() => setView("school")}
              className={`border px-3 py-1.5 text-sm ${view === "school" ? "border-black bg-black text-white" : "border-neutral-300"}`}
            >
              Settled, by school
            </button>
          </div>

          {view === "all" ? (
            <div className="mt-5 overflow-x-auto border border-neutral-200">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-neutral-200">
                    <th className="px-3 py-3 font-medium">Requirement</th>
                    {plan.targets.map((target) => (
                      <th key={target.tag} className="px-3 py-3 font-medium">
                        <div>{target.tag}</div>
                        <div className="text-xs font-normal text-neutral-500">{target.major}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...fixedCards(plan), ...choiceCards(plan)].map((card) => (
                    <tr key={card.number} className="border-b border-neutral-100">
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span>
                            {card.kind === "choice"
                              ? [...new Set(card.members.map((member) => member.label))].join(" · ")
                              : card.options[0]?.join(" and ") || card.members[0]?.label}
                          </span>
                          {card.level !== "required" && <RecommendedBadge />}
                        </div>
                        {card.kind === "choice" && (
                          <div className="text-xs text-neutral-500">choose 1 of {card.options.length}</div>
                        )}
                        {card.kind !== "choice" && <Notes notes={cardNotes(plan, card)} />}
                      </td>
                      {plan.targets.map((target) => {
                        const members = card.members.filter((item) => item.tag === target.tag);
                        const recommended = members.length > 0 && members.every((item) => item.level !== "required");
                        return (
                          <td key={target.tag} className="px-3 py-3 text-center">
                            {!members.length ? "–" : card.kind === "choice" ? "○" : "●"}
                            {recommended && <div className="text-[11px] text-neutral-500">rec.</div>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="border-t border-neutral-200 px-3 py-2 text-xs text-neutral-500">
                ● Fixed course &nbsp;&nbsp; ○ You choose &nbsp;&nbsp; rec. Recommended, not required &nbsp;&nbsp; – Not
                part of this school&apos;s agreement
              </p>
            </div>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {plan.targets.map((target) => {
                const fixed = fixedCards(plan).filter((card) => card.tags.includes(target.tag));
                const open = choiceCards(plan).filter((card) => card.tags.includes(target.tag)).length;
                return (
                  <article key={target.tag} className="border border-neutral-200 p-4">
                    <h3 className="text-sm font-medium">{shortSchool(target.school)}</h3>
                    <ul className="mt-3 space-y-2 text-sm">
                      {fixed.map((card) => (
                        <li key={card.number} className="flex items-center justify-between gap-3">
                          <span>{card.options[0]?.join(" and ")}</span>
                          <span className="flex flex-wrap justify-end gap-1">
                            {card.members
                              .filter((member) => member.tag === target.tag)
                              .every((member) => member.level !== "required") && <RecommendedBadge />}
                            {card.tags
                              .filter((tag) => tag !== target.tag)
                              .map((tag) => (
                                <span key={tag} className="border border-neutral-300 px-1.5 text-[11px]">
                                  + {tag}
                                </span>
                              ))}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-4 text-xs text-neutral-500">{open} more need your input below</p>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="mt-12">
          <p className="text-[11px] tracking-[0.16em] text-neutral-500">STEP 2</p>
          <h2 className="mt-1 text-xl font-medium">Choose how to satisfy the rest</h2>
          <p className="mt-2 text-sm text-neutral-600">
            Each requirement accepts a different set of courses. Choose one option per requirement. An option can be one
            course or several taken together.
          </p>
          <div className={`mt-4 border px-4 py-3 text-sm ${complete ? "border-neutral-200" : "border-black"}`}>
            {complete
              ? optionalChoices.some((card) => !requirementDone(card, choices, taken))
                ? "All required choices made. The recommended ones are up to you."
                : "All choices made"
              : `${remaining} of ${choicesNeeded.length} required choice${choicesNeeded.length === 1 ? "" : "s"} need${remaining === 1 ? "s" : ""} your input. Your list unlocks when each one has a course. Choosing a course that fits several schools covers them all.`}
          </div>

          <div className="mt-5 space-y-4">
            {[...choicesNeeded, ...optionalChoices].map((card) => {
              const required = card.level === "required";
              const done = requirementDone(card, choices, taken);
              const selected = choices[String(card.number)];
              const long = card.options.length > 5;
              const visible = long
                ? card.options
                    .map((option, index) => ({ option, index }))
                    .filter(({ option, index }) => selected === index || optionCovered(option, taken))
                : card.options.map((option, index) => ({ option, index }));
              const schools = card.tags
                .map((tag) => shortSchool(plan.targets.find((target) => target.tag === tag)?.school || tag))
                .join(", ");
              const bundle = card.options.some((option) => option.length > 1);
              return (
                <article key={card.number} className="border border-neutral-200 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="flex flex-wrap items-center gap-2 font-medium">
                        {[...new Set(card.members.map((member) => member.label))].join(" · ")}
                        {!required && <RecommendedBadge />}
                      </h3>
                      <p className="mt-1 text-sm text-neutral-600">Counts for {schools}</p>
                      <p className="mt-1 text-xs text-neutral-500">
                        Choose one of the {card.options.length} options.
                        {bundle ? " An option with 'and' means you take every course in it." : ""}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-1 text-[11px] tracking-[0.12em] ${
                        done || !required ? "border border-neutral-300 text-neutral-500" : "bg-black text-white"
                      }`}
                    >
                      {done ? "DONE" : required ? "NEEDS INPUT" : "OPTIONAL"}
                    </span>
                  </div>
                  <Notes notes={cardNotes(plan, card)} />
                  <div className="mt-4 space-y-2">
                    {visible.map(({ option, index }) => {
                      const covered = optionCovered(option, taken) && selected !== index;
                      const active = selected === index || covered;
                      return (
                        <button
                          key={index}
                          type="button"
                          onClick={() => choose(card, index)}
                          className={`flex w-full items-start gap-3 border px-3 py-3 text-left ${
                            selected === index ? "border-black" : "border-neutral-200"
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-4 w-4 items-center justify-center rounded-full border text-[10px] ${
                              active ? "border-black bg-black text-white" : "border-neutral-400"
                            }`}
                          >
                            {active ? "✓" : ""}
                          </span>
                          <span className="flex-1">
                            <span className="text-sm font-medium">
                              {option.map((code, codeIndex) => (
                                <span key={code}>
                                  {codeIndex > 0 && (
                                    <span className="mx-1 border border-neutral-300 px-1 text-[10px] font-normal">
                                      AND
                                    </span>
                                  )}
                                  {code}
                                </span>
                              ))}
                            </span>
                            <span className="mt-1 block text-xs text-neutral-500">
                              {option.map((code) => plan.courses[code]?.title || code).join(" · ")}
                            </span>
                            {covered && (
                              <span className="mt-1 block text-xs text-neutral-500">
                                Already covered by your other choices
                              </span>
                            )}
                          </span>
                          <span className="text-right text-[11px] tracking-[0.12em] text-neutral-500">
                            <span className="block">OPTION {String.fromCharCode(65 + index)}</span>
                            <span className="mt-1 block tracking-normal">{optionUnits(plan, option)}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {long && (
                    <button
                      type="button"
                      className="mt-3 w-full border border-dashed border-neutral-300 px-3 py-2 text-sm"
                      onClick={() => {
                        setOpenBrowse(openBrowse === card.number ? null : card.number);
                        setQuery("");
                      }}
                    >
                      {openBrowse === card.number ? "Hide options" : `Browse all ${card.options.length} options`}
                    </button>
                  )}
                  {long && openBrowse === card.number && (
                    <div className="mt-3 border border-neutral-200 p-3">
                      <input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search by code or title"
                        className="w-full border border-neutral-300 px-3 py-2 text-sm"
                      />
                      <div className="mt-3 grid max-h-64 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
                        {card.options
                          .map((option, index) => ({ option, index }))
                          .filter(({ option }) => {
                            const needle = query.trim().toLowerCase();
                            if (!needle) return true;
                            return option.some((code) => {
                              const course = plan.courses[code];
                              return `${code} ${course?.title || ""}`.toLowerCase().includes(needle);
                            });
                          })
                          .map(({ option, index }) => (
                            <button
                              key={index}
                              type="button"
                              onClick={() => choose(card, index)}
                              className="flex items-start justify-between border border-neutral-200 px-3 py-2 text-left text-sm"
                            >
                              <span>
                                <span className="font-medium">{option.join(" and ")}</span>
                                <span className="mt-1 block text-xs text-neutral-500">
                                  {option.map((code) => plan.courses[code]?.title || "").join(" · ")}
                                </span>
                              </span>
                              <span>{selected === index ? "✓" : ""}</span>
                            </button>
                          ))}
                        {card.options.every((option) => {
                          const needle = query.trim().toLowerCase();
                          if (!needle) return false;
                          return !option.some((code) =>
                            `${code} ${plan.courses[code]?.title || ""}`.toLowerCase().includes(needle),
                          );
                        }) && <p className="text-sm text-neutral-500">No matches</p>}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <section className="mt-12">
          <p className="text-[11px] tracking-[0.16em] text-neutral-500">STEP 3</p>
          <h2 className="mt-1 text-xl font-medium">Your course list</h2>
          <p className="mt-2 text-sm text-neutral-600">
            Everything to take at your community college for all of your schools. Courses marked Recommended are not
            required by any of them.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-neutral-200 px-4 py-3 text-sm">
            <p>
              {requiredCodes.length} required courses · {optionUnits(plan, requiredCodes) || "0 units"}
              {recommendedCodes.size > 0 &&
                ` · plus ${recommendedCodes.size} recommended · ${optionUnits(plan, [...recommendedCodes]) || "0 units"}`}
              {!complete ? ` · ${remaining} choice${remaining === 1 ? "" : "s"} remaining` : ""}
            </p>
            <button
              type="button"
              disabled={!complete}
              onClick={() => window.print()}
              className="no-print bg-black px-3 py-2 text-white disabled:bg-neutral-300"
            >
              Print / save PDF
            </button>
          </div>
          {!complete && <p className="mt-3 text-sm text-neutral-500">Finish the choices above to lock this list.</p>}
          {complete &&
            grouped.map((group) => {
              let low = 0;
              let high = 0;
              for (const code of group.codes) {
                const [a, b] = unitBounds(plan.courses[code]?.units || "");
                low += a;
                high += b;
              }
              return (
                <div key={group.name} className="mt-5">
                  <div className="flex justify-between bg-neutral-100 px-3 py-2 text-xs tracking-[0.12em] text-neutral-600">
                    <span>{group.name.toUpperCase()}</span>
                    <span>
                      {group.codes.length} · {low === high ? low : `${low}–${high}`} units
                    </span>
                  </div>
                  <ul>
                    {group.codes.map((code) => (
                      <li
                        key={code}
                        className="flex items-center justify-between border-b border-neutral-100 px-3 py-2 text-sm"
                      >
                        <div>
                          <span>{courseLine(plan, code)}</span>
                          <Notes notes={courseNotes(plan, choices, code)} />
                        </div>
                        <span className="flex flex-wrap items-center justify-end gap-1">
                          {recommendedCodes.has(code) && <RecommendedBadge />}
                          {schoolsForCourse(plan, choices, code).map((tag) => (
                            <span key={tag} className="bg-black px-1.5 py-0.5 text-[11px] text-white">
                              {tag}
                            </span>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
        </section>

        <section className="mt-12 border border-neutral-200 p-4 text-sm">
          <h2 className="font-medium">Notes from the agreements</h2>
          {plan.unavailable.map((item, index) => (
            <div key={`u-${index}`} className="mt-2 text-neutral-700">
              {item.tag}: {item.label} is not offered at {plan.college}.{" "}
              {item.level !== "required" && <RecommendedBadge />}
              <Notes notes={memberNotes(item)} />
            </div>
          ))}
          {plan.review.map((item, index) => (
            <div key={`r-${index}`} className="mt-2 text-neutral-700">
              {item.tag}: {item.instruction || item.label}. Needs review
              {item.review_reason ? ` (${item.review_reason})` : ""}.{" "}
              {item.level !== "required" && <RecommendedBadge />}
              <Notes notes={memberNotes(item)} />
            </div>
          ))}
          <ul className="mt-3 space-y-1">
            {plan.targets.map((target) => (
              <li key={target.tag}>
                <a href={target.url} className="underline" target="_blank" rel="noreferrer">
                  {target.tag} agreement on ASSIST
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
