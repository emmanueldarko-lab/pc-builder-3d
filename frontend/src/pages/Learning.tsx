import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";
import { Badge, Panel, ProgressBar, SectionTitle, Spinner } from "../components/ui";
import type { Lesson, LessonSummary } from "../types";

export default function Learning() {
  const [lessons, setLessons] = useState<LessonSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [lessonLoading, setLessonLoading] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<{ items: LessonSummary[]; completed: number; total: number }>("/lessons");
      setLessons(res.items);
      setActiveId((prev) => prev || res.items[0]?.id || null);
    } catch (e: any) {
      setError(e.message || "Could not load lessons.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadList(); }, [loadList]);

  const openLesson = useCallback(async (id: string) => {
    setLessonLoading(true);
    setFeedback(null);
    setAnswers({});
    setSubmitted(false);
    setScore(null);
    try {
      const res = await api<{ lesson: Lesson }>(`/lessons/${id}`);
      setLesson(res.lesson);
    } catch (e: any) {
      setError(e.message || "Could not load lesson.");
    } finally {
      setLessonLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeId) void openLesson(activeId);
  }, [activeId, openLesson]);

  const completedCount = lessons.filter((l) => l.completed).length;
  const total = lessons.length;
  const percent = total ? Math.round((completedCount / total) * 100) : 0;

  const quiz = lesson?.quiz || [];
  const allAnswered = quiz.length > 0 && quiz.every((_, i) => answers[i] !== undefined);

  const submitQuiz = async () => {
    if (!lesson) return;
    const correct = quiz.reduce((n, q, i) => n + (answers[i] === q.answer ? 1 : 0), 0);
    const pct = quiz.length ? Math.round((correct / quiz.length) * 100) : 100;
    setScore(pct);
    setSubmitted(true);
    setSaving(true);
    setFeedback(null);
    try {
      await api(`/lessons/${lesson.id}/complete`, { method: "POST", body: JSON.stringify({ quizScore: pct }) });
      setLesson({ ...lesson, completed: true, quizScore: Math.max(lesson.quizScore ?? 0, pct) });
      setLessons((prev) => prev.map((l) => (l.id === lesson.id ? { ...l, completed: true, quizScore: Math.max(l.quizScore ?? 0, pct) } : l)));
      setFeedback(`Lesson completed — quiz score ${pct}% (${correct}/${quiz.length} correct).`);
    } catch (e: any) {
      setFeedback(e.message || "Could not save your progress.");
    } finally {
      setSaving(false);
    }
  };

  const retake = () => {
    setAnswers({});
    setSubmitted(false);
    setScore(null);
    setFeedback(null);
  };

  const nextLesson = useMemo(() => {
    if (!activeId) return null;
    const idx = lessons.findIndex((l) => l.id === activeId);
    return idx >= 0 && idx < lessons.length - 1 ? lessons[idx + 1] : null;
  }, [lessons, activeId]);

  const prevLesson = useMemo(() => {
    if (!activeId) return null;
    const idx = lessons.findIndex((l) => l.id === activeId);
    return idx > 0 ? lessons[idx - 1] : null;
  }, [lessons, activeId]);

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <SectionTitle
        title="Learning Centre"
        subtitle="Short, practical lessons on computer hardware and assembly. Read the lesson, then answer the quiz to record your progress."
      />

      <div className="panel p-4">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="panel-title">Course progress</span>
          <span className="mono text-slate-300">{completedCount} / {total} lessons completed</span>
        </div>
        <ProgressBar value={percent} />
      </div>

      {loading && <div className="flex h-40 items-center justify-center"><Spinner label="Loading lessons…" /></div>}
      {error && <div className="rounded-lg border border-rose-500/35 bg-rose-500/[0.07] px-4 py-2.5 text-xs text-rose-200">{error}</div>}

      {!loading && !error && (
        <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          <Panel title="Lessons" className="h-fit">
            <div className="max-h-[70vh] space-y-1 overflow-y-auto p-2">
              {lessons.map((l) => (
                <button
                  key={l.id}
                  onClick={() => setActiveId(l.id)}
                  className={`flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition ${activeId === l.id ? "border-cyan-400/50 bg-cyan-400/[0.08]" : "border-white/8 bg-white/[0.02] hover:border-white/20"}`}
                >
                  <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${l.completed ? "bg-emerald-500/20 text-emerald-300" : "bg-white/8 text-slate-400"}`}>
                    {l.completed ? "✓" : l.orderIndex + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-medium text-slate-100">{l.title}</div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">{l.summary}</div>
                    {l.completed && <div className="mt-1 text-[10.5px] text-emerald-400">Completed · {l.quizScore ?? 0}%</div>}
                  </div>
                </button>
              ))}
            </div>
          </Panel>

          <div className="min-w-0 space-y-4">
            {lessonLoading && <div className="flex h-40 items-center justify-center"><Spinner label="Loading lesson…" /></div>}
            {!lessonLoading && lesson && (
              <>
                <Panel>
                  <div className="p-5">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <Badge className="border-cyan-500/40 bg-cyan-500/10 text-cyan-300">Lesson {lesson.orderIndex + 1}</Badge>
                      {lesson.completed && <Badge className="border-emerald-500/40 bg-emerald-500/10 text-emerald-300">Completed · {lesson.quizScore ?? 0}%</Badge>}
                    </div>
                    <h2 className="text-lg font-semibold tracking-tight text-white">{lesson.title}</h2>
                    <p className="mt-1 text-sm text-slate-400">{lesson.summary}</p>

                    <div className="mt-5 space-y-5">
                      {(lesson.content?.sections || []).map((s, i) => (
                        <section key={i}>
                          <h3 className="mb-1.5 text-sm font-semibold text-cyan-200">{s.heading}</h3>
                          <p className="whitespace-pre-line text-[13px] leading-relaxed text-slate-300">{s.body}</p>
                        </section>
                      ))}
                    </div>

                    {(lesson.content?.key_terms || []).length > 0 && (
                      <div className="mt-6">
                        <div className="panel-title mb-2">Key terms</div>
                        <dl className="grid gap-2 sm:grid-cols-2">
                          {(lesson.content.key_terms || []).map((t, i) => (
                            <div key={i} className="rounded-lg border border-white/8 bg-white/[0.02] px-3 py-2">
                              <dt className="text-[12px] font-semibold text-amber-200">{t.term}</dt>
                              <dd className="mt-0.5 text-[11.5px] leading-relaxed text-slate-400">{t.definition}</dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    )}
                  </div>
                </Panel>

                <Panel title={`Knowledge check (${quiz.length} question${quiz.length === 1 ? "" : "s"})`}>
                  <div className="space-y-4 p-5">
                    {quiz.length === 0 && <div className="text-xs text-slate-500">This lesson has no quiz. Mark it as read to complete it.</div>}
                    {quiz.map((q, qi) => (
                      <div key={qi} className="rounded-lg border border-white/8 bg-white/[0.02] p-3.5">
                        <div className="text-[13px] font-medium text-slate-100">{qi + 1}. {q.question}</div>
                        <div className="mt-2 space-y-1.5">
                          {q.options.map((opt, oi) => {
                            const selected = answers[qi] === oi;
                            const isCorrect = submitted && oi === q.answer;
                            const isWrong = submitted && selected && oi !== q.answer;
                            return (
                              <label
                                key={oi}
                                className={`flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2 text-[12.5px] transition ${
                                  isCorrect ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-100"
                                  : isWrong ? "border-rose-500/50 bg-rose-500/10 text-rose-100"
                                  : selected ? "border-cyan-400/50 bg-cyan-400/10 text-cyan-100"
                                  : "border-white/8 bg-white/[0.02] text-slate-300 hover:border-white/20"
                                } ${submitted ? "cursor-default" : ""}`}
                              >
                                <input
                                  type="radio"
                                  name={`q-${qi}`}
                                  className="accent-cyan-400"
                                  checked={selected}
                                  disabled={submitted}
                                  onChange={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                                />
                                <span>{opt}</span>
                                {isCorrect && <span className="ml-auto text-[11px] font-semibold text-emerald-300">Correct</span>}
                                {isWrong && <span className="ml-auto text-[11px] font-semibold text-rose-300">Your answer</span>}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))}

                    {feedback && (
                      <div className={`rounded-lg border px-4 py-2.5 text-xs ${score !== null && score >= 60 ? "border-emerald-500/35 bg-emerald-500/[0.07] text-emerald-200" : "border-amber-500/35 bg-amber-500/[0.07] text-amber-200"}`}>
                        {feedback}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex gap-2">
                        {prevLesson && <button className="btn-ghost text-xs" onClick={() => setActiveId(prevLesson.id)}>← {prevLesson.title}</button>}
                      </div>
                      <div className="flex gap-2">
                        {!submitted ? (
                          quiz.length > 0 ? (
                            <button className="btn-primary text-xs" disabled={!allAnswered || saving} onClick={() => void submitQuiz()}>
                              {saving ? "Saving…" : "Submit answers & complete lesson"}
                            </button>
                          ) : (
                            <button className="btn-primary text-xs" disabled={saving} onClick={() => void submitQuiz()}>{saving ? "Saving…" : "Mark as complete"}</button>
                          )
                        ) : (
                          <>
                            <button className="btn-ghost text-xs" onClick={retake}>Retake quiz</button>
                            {nextLesson && <button className="btn-primary text-xs" onClick={() => setActiveId(nextLesson.id)}>Next lesson →</button>}
                          </>
                        )}
                      </div>
                    </div>
                    {!submitted && quiz.length > 0 && !allAnswered && <div className="text-[11px] text-slate-500">Answer all questions to submit.</div>}
                  </div>
                </Panel>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
