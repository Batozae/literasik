import { describe, expect, it } from "vitest";
import questions from "./questions.json";
import { validateQuestions } from "./validateQuestions";

describe("questions.json", () => {
  it("memuat 12 materi dengan total 80 soal dan opsi yang valid", () => {
    expect(validateQuestions(questions)).toEqual([]);
    const total = questions.reduce((sum, topic) => sum + topic.items.length, 0);
    expect(total).toBe(80);
  });
});
