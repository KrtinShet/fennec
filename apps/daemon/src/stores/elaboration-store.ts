import { eq } from "drizzle-orm";
import { elaborationRounds, elaborationQuestions, elaborationAnswers, type Database } from "@fennec/db";
import type { ElaborationStore, ElaborationQuestion, ElaborationRound } from "../routes/ideas.js";

export class DrizzleElaborationStore implements ElaborationStore {
  constructor(private db: Database) {}

  async createRound(
    ideaId: string,
    depth: "minimal" | "standard" | "comprehensive",
    questions: Array<{ text: string; category: string; required?: boolean; options?: unknown; sortOrder?: number }>,
  ): Promise<ElaborationRound> {
    const roundRows = await this.db
      .insert(elaborationRounds)
      .values({ ideaId, depth })
      .returning();
    const round = roundRows[0]!;

    const questionRows = [];
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i]!;
      const typedOptions = (q.options ?? null) as Array<{ id: string; label: string; description?: string }> | null;
      const rows = await this.db
        .insert(elaborationQuestions)
        .values({
          roundId: round.id,
          text: q.text,
          category: q.category,
          required: q.required ?? true,
          options: typedOptions,
          sortOrder: q.sortOrder ?? i,
        })
        .returning();
      questionRows.push(rows[0]!);
    }

    return {
      id: round.id,
      ideaId: round.ideaId,
      depth: round.depth,
      status: round.status,
      createdAt: round.createdAt,
      questions: questionRows.map((q) => ({
        id: q.id,
        roundId: q.roundId,
        text: q.text,
        category: q.category,
        required: q.required,
        options: q.options as ElaborationQuestion["options"],
        sortOrder: q.sortOrder,
        answer: null,
      })),
    };
  }

  async getRound(roundId: string): Promise<ElaborationRound | null> {
    const roundRows = await this.db
      .select()
      .from(elaborationRounds)
      .where(eq(elaborationRounds.id, roundId));
    const round = roundRows[0];
    if (!round) return null;

    const questionRows = await this.db
      .select()
      .from(elaborationQuestions)
      .where(eq(elaborationQuestions.roundId, roundId));

    const questions: ElaborationRound["questions"] = [];
    for (const q of questionRows) {
      const answerRows = await this.db
        .select()
        .from(elaborationAnswers)
        .where(eq(elaborationAnswers.questionId, q.id));
      const answer = answerRows[0] ?? null;

      questions.push({
        id: q.id,
        roundId: q.roundId,
        text: q.text,
        category: q.category,
        required: q.required,
        options: q.options as ElaborationQuestion["options"],
        sortOrder: q.sortOrder,
        answer: answer
          ? {
              id: answer.id,
              questionId: answer.questionId,
              selectedOption: answer.selectedOption,
              customText: answer.customText,
              answeredAt: answer.answeredAt,
            }
          : null,
      });
    }

    return {
      id: round.id,
      ideaId: round.ideaId,
      depth: round.depth,
      status: round.status,
      createdAt: round.createdAt,
      questions,
    };
  }

  async getRoundsForIdea(ideaId: string): Promise<ElaborationRound[]> {
    const roundRows = await this.db
      .select()
      .from(elaborationRounds)
      .where(eq(elaborationRounds.ideaId, ideaId));

    const rounds: ElaborationRound[] = [];
    for (const round of roundRows) {
      const full = await this.getRound(round.id);
      if (full) rounds.push(full);
    }
    return rounds;
  }

  async answerQuestion(
    questionId: string,
    selectedOption: string | null,
    customText: string | null,
  ) {
    const rows = await this.db
      .insert(elaborationAnswers)
      .values({
        questionId,
        selectedOption,
        customText,
      })
      .returning();
    return rows[0]!;
  }

  async updateRoundStatus(
    roundId: string,
    status: "active" | "answered" | "validated" | "resolved",
  ) {
    const rows = await this.db
      .update(elaborationRounds)
      .set({ status })
      .where(eq(elaborationRounds.id, roundId))
      .returning();
    return rows[0] ?? null;
  }
}
