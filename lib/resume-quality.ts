export const RESUME_PARSER_VERSION = 'resume-full-text-v3';

export type ResumeCompletenessStatus =
  | 'COMPLETE'
  | 'LIKELY_COMPLETE'
  | 'INCOMPLETE'
  | 'FAILED';

export type ResumeParseQuality = {
  status: ResumeCompletenessStatus;
  score: number;
  extractedCharacters: number;
  pageCount: number | null;
  employmentSignals: number;
  sectionSignals: string[];
  concerns: string[];
  parserVersion: string;
};

export function assessResumeCompleteness(
  text: string,
  pageCount: number | null = null,
): ResumeParseQuality {
  const normalized = text.replace(/\s+/g, ' ').trim();
  const extractedCharacters = normalized.length;
  const sectionPatterns: Array<[string, RegExp]> = [
    ['summary', /\b(?:professional|career|executive) summary\b/i],
    ['skills', /\b(?:technical )?skills|core competencies|technologies\b/i],
    ['experience', /\b(?:professional|work|career|employment) experience|experience summary|career history\b/i],
    ['education', /\beducation|academic qualifications?\b/i],
    ['certifications', /\bcertifications?|credentials?\b/i],
    ['projects', /\bprojects?|engagements?|client experience\b/i],
  ];
  const sectionSignals = sectionPatterns
    .filter(([, pattern]) => pattern.test(text))
    .map(([name]) => name);
  const employmentTimeline = /\b(?:19|20)\d{2}\s*(?:[-–—]|to)\s*(?:(?:[A-Za-z]{3,9}\.?\s+)?(?:19|20)\d{2}|present|current|till date)\b/gi;
  const datedRoles = (text.match(employmentTimeline) ?? []).length;
  const employmentSignals = Math.min(
    20,
    datedRoles +
      (text.match(/\b(?:client|employer|company|organization)\s*:/gi) ?? []).length +
      (text.match(/\b(?:responsibilities|professional experience|work experience|career history)\b/gi) ?? []).length,
  );
  const concerns: string[] = [];
  const sparsePages =
    pageCount !== null && pageCount > 1 && extractedCharacters / pageCount < 250;
  const hasCareerEvidence =
    datedRoles > 0 || (sectionSignals.includes('experience') && employmentSignals >= 2);
  if (extractedCharacters < 320)
    concerns.push('Very little readable resume text was extracted.');
  if (employmentSignals === 0)
    concerns.push('No reliable employment-history structure was detected.');
  if (sectionSignals.length < 2)
    concerns.push('Too few resume sections were detected.');
  if (sparsePages)
    concerns.push('Extracted text is unusually short for the document page count.');

  let score = 0;
  score += Math.min(45, Math.round(extractedCharacters / 140));
  score += Math.min(25, employmentSignals * 5);
  score += Math.min(24, sectionSignals.length * 4);
  if (/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(text)) score += 3;
  if (/\b(?:skills|technologies|tools)\b/i.test(text)) score += 3;
  score = Math.min(100, score);

  let status: ResumeCompletenessStatus = 'INCOMPLETE';
  if (extractedCharacters < 80) status = 'FAILED';
  else if (
    !sparsePages &&
    score >= 78 &&
    extractedCharacters >= 4000 &&
    employmentSignals >= 2 &&
    sectionSignals.length >= 3
  )
    status = 'COMPLETE';
  else if (
    !sparsePages &&
    ((score >= 55 && extractedCharacters >= 1500 && employmentSignals >= 1) ||
      (extractedCharacters >= 320 && hasCareerEvidence && sectionSignals.length >= 2))
  )
    status = 'LIKELY_COMPLETE';

  return {
    status,
    score,
    extractedCharacters,
    pageCount,
    employmentSignals,
    sectionSignals,
    concerns,
    parserVersion: RESUME_PARSER_VERSION,
  };
}

export function isResumeReady(parse: ResumeParseQuality | undefined): boolean {
  return parse?.status === 'COMPLETE' || parse?.status === 'LIKELY_COMPLETE';
}
