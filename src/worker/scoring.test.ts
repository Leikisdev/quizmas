import { describe, expect, it } from "vitest";
import type { FullQuestion } from "../shared/types";
import { haversineKm, scoreQuestion, sumScores } from "./scoring";

const OSLO = { lat: 59.9139, lng: 10.7522 };
const BERGEN = { lat: 60.3913, lng: 5.3221 };

const geo: FullQuestion = { id: "q1", roundTitle: "", type: "geo", prompt: "", answer: OSLO };
const closest: FullQuestion = { id: "q2", roundTitle: "", type: "number", mode: "closest", prompt: "", answer: 100 };
const exact: FullQuestion = { id: "q3", roundTitle: "", type: "number", mode: "exact", prompt: "", answer: 1974 };
const text: FullQuestion = { id: "q4", roundTitle: "", type: "text", prompt: "", answer: "Volvo" };
const choice: FullQuestion = {
  id: "q5",
  roundTitle: "",
  type: "choice",
  prompt: "",
  options: [{ text: "A" }, { text: "B" }, { text: "C" }],
  answer: 1,
};

describe("haversineKm", () => {
  it("Oslo–Bergen is about 305 km", () => {
    expect(haversineKm(OSLO, BERGEN)).toBeGreaterThan(300);
    expect(haversineKm(OSLO, BERGEN)).toBeLessThan(310);
  });
  it("same point is 0", () => expect(haversineKm(OSLO, OSLO)).toBe(0));
});

describe("closest questions", () => {
  it("closer geo pin wins", () => {
    expect(scoreQuestion(geo, { a: BERGEN, b: { lat: 59.9, lng: 10.7 } }, {})).toEqual({ a: 0, b: 1 });
  });
  it("closer number wins, on either side of the answer", () => {
    expect(scoreQuestion(closest, { a: 90, b: 120 }, {})).toEqual({ a: 1, b: 0 });
    expect(scoreQuestion(closest, { a: 50, b: 101 }, {})).toEqual({ a: 0, b: 1 });
  });
  it("tie gives both teams the points", () => {
    expect(scoreQuestion(closest, { a: 90, b: 110 }, {})).toEqual({ a: 1, b: 1 });
  });
  it("a missing answer loses; both missing scores nothing", () => {
    expect(scoreQuestion(closest, { a: 5000 }, {})).toEqual({ a: 1, b: 0 });
    expect(scoreQuestion(closest, {}, {})).toEqual({ a: 0, b: 0 });
  });
  it("uses the question's points", () => {
    expect(scoreQuestion({ ...closest, points: 3 }, { a: 100, b: 0 }, {})).toEqual({ a: 3, b: 0 });
  });
});

describe("judged questions", () => {
  it("pending until judged", () => {
    expect(scoreQuestion(text, { a: "Volvo", b: "Saab" }, {})).toEqual({ a: null, b: null });
  });
  it("uses any verdict, including partial points", () => {
    expect(scoreQuestion(exact, { a: 1974, b: 1975 }, { a: 1, b: 0.25 })).toEqual({ a: 1, b: 0.25 });
  });
  it("blank answers score 0 without a verdict, but a verdict still wins", () => {
    expect(scoreQuestion(text, { a: "  " }, {})).toEqual({ a: 0, b: 0 });
    expect(scoreQuestion(text, {}, { b: 0.5 })).toEqual({ a: 0, b: 0.5 });
  });
});

describe("sumScores", () => {
  it("adds partial points and treats pending as 0", () => {
    expect(
      sumScores([
        { a: 1, b: 0.5 },
        { a: null, b: 0.25 },
        { a: 2, b: null },
      ]),
    ).toEqual({ a: 3, b: 0.75 });
  });
});

describe("choice questions", () => {
  it("every team with the right option scores; wrong or missing scores 0", () => {
    expect(scoreQuestion(choice, { a: 1, b: 1 }, {})).toEqual({ a: 1, b: 1 });
    expect(scoreQuestion(choice, { a: 0, b: 1 }, {})).toEqual({ a: 0, b: 1 });
    expect(scoreQuestion(choice, { a: 2 }, {})).toEqual({ a: 0, b: 0 });
  });
});
