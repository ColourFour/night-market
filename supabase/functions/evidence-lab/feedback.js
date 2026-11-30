// The verdict describes this answer. Lesson mastery is tracked separately.
const headings = {
  correct: 'Correct.',
  partly_correct: 'Partly correct.',
  incorrect: 'Incorrect.',
  no_answer: 'More reasoning needed.'
};
export const verdictSchema = {type:'string', enum:Object.keys(headings)};
export const validVerdict = value => typeof value==='string' && Object.hasOwn(headings,value);

export const feedbackDirection = `Judge the answer to the question just asked, separately from progress on the whole lesson.
Use correct when the student has answered this particular question accurately, including any reasoning it asks for. A short response can fully answer a narrow follow-up.
Use partly_correct when there is identifiable correct mathematics alongside an omission or error. In particular, a right result with a faulty explanation is partly correct: name the right result and pinpoint the faulty inference.
Use incorrect when the assessable mathematical claim is wrong; identify the particular mismatch and why it matters. Use no_answer for a request for help or a reply with no assessable claim. Treat honest uncertainty plus actual mathematics on its merits.
Give the WHY in one or two short sentences. Anchor it to the student's words, a number, or a relationship in the question. For a sound response explain what makes the reasoning work. For mixed work identify both the sound part and the gap. For an incorrect answer explain the first consequential error. For a help-only reply give a concrete starting point. Do not write the verdict label yourself; the app adds it.
Leave one manageable thinking step for the learner. On a first mistake give enough information to reconsider, without completing the remaining problem. If the student is stuck, teach the missing idea explicitly and let them apply it in the next question. Avoid praise about ability, points and generic encouragement.`;

export function formatFeedback(verdict, explanation) {
  const heading = headings[verdict];
  const body = explanation.trim();
  return body.startsWith(heading+' ') ? body : heading+' '+body;
}
