import type { Session, Talk, Speaker, Stage } from "./data/types";
import { overlaps, toMin } from "./format";

export type Conflict =
  | { kind: "palco"; a: Session; b: Session; stageId: string }
  | { kind: "palestrante"; a: Session; b: Session; speakerId: string };

/** Regras do PRD §10: palco não pode ter duas sessões ao mesmo tempo; palestrante em duas é alerta. */
export function findConflicts(sessions: Session[], talks: Talk[]): Conflict[] {
  const out: Conflict[] = [];
  const live = sessions.filter((s) => s.status !== "cancelada");
  const talkOf = (s: Session) => talks.find((t) => t.id === s.talkId);
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      if (a.date !== b.date || !overlaps(a, b)) continue;
      if (a.stageId === b.stageId) out.push({ kind: "palco", a, b, stageId: a.stageId });
      const sa = talkOf(a)?.speakers.map((x) => x.speakerId) ?? [];
      const sb = talkOf(b)?.speakers.map((x) => x.speakerId) ?? [];
      for (const sp of sa) if (sb.includes(sp)) out.push({ kind: "palestrante", a, b, speakerId: sp });
    }
  }
  return out;
}

export function stageClash(candidate: Pick<Session, "id" | "date" | "start" | "end" | "stageId">, sessions: Session[]) {
  return sessions.find((s) => s.id !== candidate.id && s.status !== "cancelada" && s.stageId === candidate.stageId && s.date === candidate.date && overlaps(s, candidate));
}

export function withinEvent(s: Pick<Session, "date" | "start" | "end">, start: string, end: string) {
  return s.date >= start && s.date <= end && toMin(s.start) >= toMin("08:00") && toMin(s.end) <= toMin("20:00") && toMin(s.end) > toMin(s.start);
}

export function conflictText(c: Conflict, talks: Talk[], speakers: Speaker[], stages: Stage[]) {
  const t = (s: Session) => talks.find((x) => x.id === s.talkId)?.title ?? "Sessão";
  if (c.kind === "palestrante") {
    const sp = speakers.find((s) => s.id === c.speakerId)?.name ?? "Palestrante";
    return `${sp} está em “${t(c.a)}” (${c.a.start}) e “${t(c.b)}” (${c.b.start}) no mesmo horário.`;
  }
  const st = stages.find((s) => s.id === c.stageId)?.name ?? "Palco";
  return `${st}: “${t(c.a)}” e “${t(c.b)}” se sobrepõem.`;
}
