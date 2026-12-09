import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MAX_PDF_BYTES = 25 * 1024 * 1024; // 25 MB safety limit
const ALLOWED_HOSTS = new Set([
  'biharboardonline.com',
  'www.biharboardonline.com',
  'biharboardonline.bihar.gov.in',
]);

type SubjectId =
  | 'urdu'
  | 'hindi'
  | 'english'
  | 'physics'
  | 'chemistry'
  | 'mathematics'
  | 'biology'
  | 'history'
  | 'geography'
  | 'political_science'
  | 'economics'
  | 'accountancy'
  | 'business_studies'
  | 'psychology'
  | 'sociology'
  | 'philosophy'
  | 'home_science'
  | 'computer_science'
  | 'entrepreneurship'
  | 'music'
  | 'sanskrit'
  | 'maithili';

type StreamType = 'Science' | 'Arts' | 'Commerce';

interface DiscoveredRemotePaper {
  catalogKey: string;
  year: number;
  subjectId: SubjectId;
  stream: StreamType;
  title: string;
  paperCategory: 'previous_year' | 'official_model';
  paperSet: string;
  sourceName: string;
  sourceUrl: string;
}

interface ExtractedQuestionCandidate {
  type: 'Objective (1 Mark)' | 'Short Answer (2 Marks)' | 'Long Answer (5 Marks)';
  question: string;
  options?: string[];
  marks: number;
  sectionLabel: string;
}

function isPrivateOrForbiddenHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (/^10\./.test(lower) || /^192\.168\./.test(lower) || /^169\.254\./.test(lower)) {
    return true;
  }
  const m172 = lower.match(/^172\.(\d+)\./);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) {
    return true;
  }
  return false;
}

export function validatePermittedSourceUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (isPrivateOrForbiddenHost(parsed.hostname)) {
      return null;
    }
    if (!ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) {
      return null;
    }
    if (!parsed.pathname.toLowerCase().endsWith('.pdf')) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function mapFileNameToSubjectMeta(
  fileName: string
): { subjectId: SubjectId; stream: StreamType; title: string } | null {
  const lower = fileName.toLowerCase();
  if (lower.includes('urdu')) {
    return { subjectId: 'urdu', stream: 'Arts', title: 'Urdu (Compulsory / Elective)' };
  }
  if (lower.includes('hindi')) {
    return { subjectId: 'hindi', stream: 'Science', title: 'Hindi (Compulsory / Elective)' };
  }
  if (lower.includes('english')) {
    return { subjectId: 'english', stream: 'Science', title: 'English (Compulsory)' };
  }
  if (lower.includes('physics')) {
    return { subjectId: 'physics', stream: 'Science', title: 'Physics (Elective)' };
  }
  if (lower.includes('chemistry')) {
    return { subjectId: 'chemistry', stream: 'Science', title: 'Chemistry (Elective)' };
  }
  if (lower.includes('math')) {
    return { subjectId: 'mathematics', stream: 'Science', title: 'Mathematics (Elective)' };
  }
  if (lower.includes('biology')) {
    return { subjectId: 'biology', stream: 'Science', title: 'Biology (Elective)' };
  }
  if (lower.includes('computer science')) {
    return { subjectId: 'computer_science', stream: 'Science', title: 'Computer Science' };
  }
  if (lower.includes('business studies')) {
    return { subjectId: 'business_studies', stream: 'Commerce', title: 'Business Studies' };
  }
  if (lower.includes('entrepenureship') || lower.includes('entrepreneurship')) {
    return { subjectId: 'entrepreneurship', stream: 'Commerce', title: 'Entrepreneurship' };
  }
  if (lower.includes('accountancy')) {
    return { subjectId: 'accountancy', stream: 'Commerce', title: 'Accountancy' };
  }
  if (lower.includes('219_economics')) {
    return { subjectId: 'economics', stream: 'Commerce', title: 'Economics (Commerce)' };
  }
  if (lower.includes('326_economics')) {
    return { subjectId: 'economics', stream: 'Arts', title: 'Economics (Arts)' };
  }
  if (lower.includes('history')) {
    return { subjectId: 'history', stream: 'Arts', title: 'History' };
  }
  if (lower.includes('political science')) {
    return { subjectId: 'political_science', stream: 'Arts', title: 'Political Science' };
  }
  if (lower.includes('geography')) {
    return { subjectId: 'geography', stream: 'Arts', title: 'Geography' };
  }
  if (lower.includes('psychology')) {
    return { subjectId: 'psychology', stream: 'Arts', title: 'Psychology' };
  }
  if (lower.includes('sociology')) {
    return { subjectId: 'sociology', stream: 'Arts', title: 'Sociology' };
  }
  if (lower.includes('philosophy')) {
    return { subjectId: 'philosophy', stream: 'Arts', title: 'Philosophy' };
  }
  if (lower.includes('home science')) {
    return { subjectId: 'home_science', stream: 'Arts', title: 'Home Science' };
  }
  if (lower.includes('music')) {
    return { subjectId: 'music', stream: 'Arts', title: 'Music' };
  }
  if (lower.includes('sanskrit')) {
    return { subjectId: 'sanskrit', stream: 'Arts', title: 'Sanskrit' };
  }
  if (lower.includes('maithli') || lower.includes('maithili')) {
    return { subjectId: 'maithili', stream: 'Arts', title: 'Maithili' };
  }
  return null;
}

async function discoverPermittedBsebCatalog(): Promise<{
  discovered: DiscoveredRemotePaper[];
  sourcesChecked: { name: string; url: string; reachable: boolean; count: number; note: string }[];
}> {
  const discovered: DiscoveredRemotePaper[] = [];
  const sourcesChecked: {
    name: string;
    url: string;
    reachable: boolean;
    count: number;
    note: string;
  }[] = [];

  // 1. Official BSEB Portal (biharboardonline.com/modelpaperinter.html)
  const indexUrl = 'https://biharboardonline.com/modelpaperinter.html';
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    const res = await fetch(indexUrl, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'GuideByFeaTeacherAndZabir/1.0 (+educational-offline-collector)' },
    });
    clearTimeout(timer);

    if (res.ok) {
      const html = await res.text();
      const hrefRe = /href="([^"]+\.pdf)"/gi;
      let match: RegExpExecArray | null;
      const seenUrls = new Set<string>();
      let count = 0;

      while ((match = hrefRe.exec(html)) !== null) {
        const rel = match[1].trim();
        const absUrl = new URL(rel, 'https://biharboardonline.com/').toString();
        if (seenUrls.has(absUrl)) continue;
        seenUrls.add(absUrl);

        const meta = mapFileNameToSubjectMeta(rel);
        if (!meta) continue;

        const yearMatch = rel.match(/\/(20[12]\d)\//);
        const year = yearMatch ? Number(yearMatch[1]) : 2026;
        const catalogKey = `bseb-${year}-${meta.stream.toLowerCase()}-${meta.subjectId}`;

        discovered.push({
          catalogKey,
          year,
          subjectId: meta.subjectId,
          stream: meta.stream,
          title: meta.title,
          paperCategory: 'official_model',
          paperSet: 'Official Model Set',
          sourceName: 'Bihar School Examination Board (biharboardonline.com)',
          sourceUrl: absUrl,
        });
        count += 1;
      }

      sourcesChecked.push({
        name: 'BSEB Official Portal (biharboardonline.com)',
        url: indexUrl,
        reachable: true,
        count,
        note: `Discovered ${count} official Class 12 model paper PDF(s) for 2026.`,
      });
    } else {
      sourcesChecked.push({
        name: 'BSEB Official Portal (biharboardonline.com)',
        url: indexUrl,
        reachable: false,
        count: 0,
        note: `HTTP ${res.status} returned by portal.`,
      });
    }
  } catch (err) {
    sourcesChecked.push({
      name: 'BSEB Official Portal (biharboardonline.com)',
      url: indexUrl,
      reachable: false,
      count: 0,
      note: err instanceof Error ? err.message : 'Network error',
    });
  }

  // 2. Probe secondary/archive BSEB gov portal cleanly (reports Needs Manual Import if unreachable)
  const govUrl = 'https://biharboardonline.bihar.gov.in';
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(govUrl, { method: 'HEAD', signal: ctrl.signal });
    clearTimeout(timer);
    sourcesChecked.push({
      name: 'BSEB State Gov Portal (biharboardonline.bihar.gov.in)',
      url: govUrl,
      reachable: res.ok,
      count: 0,
      note: res.ok
        ? 'Portal reachable; previous-year ZIP/PDF links require manual verification.'
        : `Portal returned HTTP ${res.status}.`,
    });
  } catch {
    sourcesChecked.push({
      name: 'BSEB State Gov Portal (biharboardonline.bihar.gov.in)',
      url: govUrl,
      reachable: false,
      count: 0,
      note: 'Timed out / unreachable from server; 2016–2025 previous papers marked Needs Manual Import or Not Available.',
    });
  }

  return { discovered, sourcesChecked };
}

function isKrutiDevNoise(text: string): boolean {
  const t = text.trim();
  if (!t) return true;
  if (/[\u0600-\u06FF\u0900-\u097F]/.test(t)) return false; // Genuine Unicode Urdu / Devanagari
  // KrutiDev legacy ASCII-encoded Hindi markers & mixed camelCase clusters (e.g. dkWyst, vLirky)
  const krutiMarkers =
    /\b(gSA|gSa|gksrk|gksxh|iz'u|mÙkj|fodYi|okys|rFkk|fcUnq|fo\|qr|fn;k|fy\[ksa|crk;sa|leku|dhft,|dkWyst|vLirky|lkoZtfud|dEiuh|buesa)\b|[¼½\[\]\\^{}|~@]/;
  if (krutiMarkers.test(t)) return true;
  if (/[a-z]{1,4}[A-Z][a-z]{2,}/.test(t) && !/\b(kW|mA|pF|eV|pH|NaCl|CO2|DNA|RNA|McGraw)\b/.test(t)) {
    return true;
  }
  const weirdPunct = (t.match(/[;\\^{}|~`]/g) || []).length;
  return weirdPunct > 1;
}

function cleanOptionText(raw: string): string {
  return raw
    .split(/\s*\(A\)\s*/)[0]
    .replace(/\s+/g, ' ')
    .replace(/^\s*[-:–]\s*/, '')
    .trim();
}

export function extractStructuredQuestionsFromPdfText(
  pagesText: string[],
  subjectId: SubjectId
): {
  previewText: string;
  fullMarks: number;
  durationMinutes: number;
  instructions: string;
  questions: ExtractedQuestionCandidate[];
} {
  const cleanedPages = pagesText.map((page) =>
    page
      .replace(/Page\s+\d+\s+of\s+\d+/gi, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{2,}/g, '\n')
  );
  const joined = cleanedPages.join('\n');

  const marksMatch = joined.match(/Full\s*Marks\s*[:\-]?\s*(\d{2,3})/i);
  const fullMarks = marksMatch ? Number(marksMatch[1]) : 100;
  const durationMinutes = 195;

  const instrMatch = joined.match(
    /Instructions\s+for\s+the\s+candidates\s*[:-]?\s*([\s\S]{30,450}?)(?:SECTION|Section\s*[-–]?\s*A|Objective\s+Type)/i
  );
  const instructions = instrMatch
    ? instrMatch[1].replace(/\s+/g, ' ').trim().slice(0, 320)
    : 'Candidates are required to give their answers in their own words as far as practicable.';

  // Find actual start of Section B in the latter half of the booklet (avoids Page 1-2 instructions)
  const searchBase = Math.floor(joined.length * 0.45);
  const searchAfter = joined.slice(searchBase);
  const secBMatch = searchAfter.match(
    /(?:Short\s+Answer\s+Type\s+Questions|Descriptive\s+Type\s+Questions|Non-?Objective\s+Type\s+Questions|@\s*SECTION\s*[-–—]?\s*B\b|@\s*Section\s*[-–—]?\s*B\b)/i
  );
  const sectionBOffset =
    secBMatch && secBMatch.index !== undefined ? searchBase + secBMatch.index : -1;

  const sectionAText = sectionBOffset > 0 ? joined.slice(0, sectionBOffset) : joined;
  const sectionBText = sectionBOffset > 0 ? joined.slice(sectionBOffset) : '';

  const questions: ExtractedQuestionCandidate[] = [];
  const seenQuestions = new Set<string>();
  let mcqCount = 0;

  // 1. Parse Objective MCQs from Section A
  const linesA = sectionAText
    .replace(/\r?\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^Page\s+\d+/i.test(l));

  for (let i = 0; i < linesA.length && mcqCount < 70; i += 1) {
    const line = linesA[i];
    if (!/\(A\)\s*/.test(line)) continue;

    // Collect up to 3 lines for (A)-(D) stopping before any subsequent (A) block
    const windowLines = [line];
    if (linesA[i + 1] && !/\(A\)/.test(linesA[i + 1])) windowLines.push(linesA[i + 1]);
    if (linesA[i + 2] && !/\(A\)/.test(linesA[i + 2]) && !/^\d{1,3}[.\-)]\s+/.test(linesA[i + 2])) {
      windowLines.push(linesA[i + 2]);
    }
    const optWindow = windowLines.join('\n');
    const optMatch = optWindow.match(
      /\(A\)\s*([^\n(]{1,90}?)\s*[\n\s]*\(B\)\s*([^\n(]{1,90}?)\s*[\n\s]*\(C\)\s*([^\n(]{1,90}?)\s*[\n\s]*\(D\)\s*([^\n]{1,90})/
    );
    if (!optMatch) continue;

    const optA = cleanOptionText(optMatch[1]);
    const optB = cleanOptionText(optMatch[2]);
    const optC = cleanOptionText(optMatch[3]);
    const optD = cleanOptionText(optMatch[4].split(/\d{1,3}[.\-)]\s+/)[0] || optMatch[4]);

    if (
      !optA ||
      !optB ||
      !optC ||
      !optD ||
      (subjectId !== 'urdu' &&
        (isKrutiDevNoise(optA) ||
          isKrutiDevNoise(optB) ||
          isKrutiDevNoise(optC) ||
          isKrutiDevNoise(optD)))
    ) {
      continue;
    }

    const beforeOnSameLine = line.slice(0, line.indexOf('(A)')).trim();
    const stemParts: string[] = [];
    if (beforeOnSameLine.length > 6 && !isKrutiDevNoise(beforeOnSameLine)) {
      stemParts.push(beforeOnSameLine);
    } else {
      for (let back = 1; back <= 3; back += 1) {
        const prev = linesA[i - back];
        if (!prev) break;
        if (/\(D\)|\(C\)|Question Nos|Section-A|Objective Type/i.test(prev)) break;
        if (subjectId !== 'urdu' && isKrutiDevNoise(prev)) continue;
        stemParts.unshift(prev);
        if (/^\d{1,3}[.\-)]\s+/.test(prev) || prev.length > 30) break;
      }
    }

    const rawStem = stemParts
      .join(' ')
      .replace(/^\d{1,3}[.\-)]\s*/, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (rawStem.length < 10) continue;
    if (
      subjectId !== 'urdu' &&
      (isKrutiDevNoise(rawStem) ||
        /you\s*have\s*to\s*mark|out\s*of\s*\d+\s*questions|selected\s*option\s*on\s*the\s*OMR/i.test(
          rawStem
        ))
    ) {
      continue;
    }

    const key = rawStem.toLowerCase();
    if (seenQuestions.has(key)) continue;
    seenQuestions.add(key);

    questions.push({
      type: 'Objective (1 Mark)',
      question: rawStem,
      options: [optA, optB, optC, optD],
      marks: 1,
      sectionLabel: 'Section A (Objective)',
    });
    mcqCount += 1;
  }

  // 2. Parse Section B Short Answer (2 Marks) and Long Answer (5 Marks)
  if (sectionBText) {
    const longIdx = sectionBText.search(/Long\s+Answer\s+Type\s+Questions/i);
    const shortPart = longIdx > 0 ? sectionBText.slice(0, longIdx) : sectionBText;
    const longPart = longIdx > 0 ? sectionBText.slice(longIdx) : '';

    const parseSubjectiveBlock = (
      text: string,
      qType: 'Short Answer (2 Marks)' | 'Long Answer (5 Marks)',
      marks: number,
      sectionLabel: string,
      cap: number
    ) => {
      const lines = text.split('\n');
      let count = 0;
      for (let i = 0; i < lines.length && count < cap; i += 1) {
        const line = lines[i].replace(/\s+/g, ' ').trim();
        if (!line || isKrutiDevNoise(line)) continue;
        if (
          /^(?:Question\s*Nos|Answer\s*any|In\s*Section|Short\s+Answer|Long\s+Answer|Each\s+question\s+carries)/i.test(
            line
          )
        ) {
          continue;
        }
        const mSubj = line.match(
          /^(?:\d{1,2}[.\-)]\s+)?((?:What|Why|How|Write|Explain|Define|State|Show|Prove|Draw|Establish|Obtain|Evaluate|Differentiate|Distinguish|Describe|Calculate|Find|Derive|Compare|Mention|Name|Give|Discuss|Attempt|Read|Answer)[\s\S]{12,320})$/i
        );
        if (!mSubj) continue;
        const promptText = mSubj[1].replace(/\s+[25]$/, '').trim();
        if (promptText.length < 15 || isKrutiDevNoise(promptText)) continue;
        const key = promptText.toLowerCase();
        if (seenQuestions.has(key)) continue;
        seenQuestions.add(key);
        questions.push({
          type: qType,
          question: promptText,
          marks,
          sectionLabel,
        });
        count += 1;
      }
    };

    parseSubjectiveBlock(shortPart, 'Short Answer (2 Marks)', 2, 'Section B (Short Answer)', 15);
    if (longPart) {
      parseSubjectiveBlock(longPart, 'Long Answer (5 Marks)', 5, 'Section B (Long Answer)', 6);
    }
  }

  const previewText = cleanedPages
    .slice(0, 3)
    .join('\n')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1200);

  return {
    previewText:
      previewText ||
      'Downloaded official BSEB PDF cached locally. Open the PDF Viewer to view all pages.',
    fullMarks,
    durationMinutes,
    instructions,
    questions,
  };
}

async function parsePdfBinary(bytes: Uint8Array, subjectId: SubjectId) {
  const doc = await pdfjsLib.getDocument({
    data: bytes,
    useWorkerFetch: false,
    verbosity: 0,
  }).promise;

  const pagesText: string[] = [];
  const maxPagesToParse = Math.min(doc.numPages, 48);
  for (let p = 1; p <= maxPagesToParse; p += 1) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const pageStr = tc.items
      .map((item) => {
        const t = item as { str?: string; hasEOL?: boolean };
        return `${t.str || ''}${t.hasEOL ? '\n' : ' '}`;
      })
      .join('');
    pagesText.push(pageStr);
  }

  const structured = extractStructuredQuestionsFromPdfText(pagesText, subjectId);
  return {
    numPages: doc.numPages,
    ...structured,
  };
}

export async function createAppServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'guide-by-fea-teacher-and-zabir-collector' });
  });

  // 1. Discover publicly accessible BSEB question papers from permitted hosts
  app.get('/api/papers/discover', async (_req: Request, res: Response) => {
    try {
      const result = await discoverPermittedBsebCatalog();
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Discovery failed',
        discovered: [],
        sourcesChecked: [],
      });
    }
  });

  // 2. Download a permitted official PDF, verify %PDF- header, extract questions, return base64 PDF
  app.post('/api/papers/download', async (req: Request, res: Response) => {
    const { url, subjectId } = (req.body || {}) as { url?: string; subjectId?: SubjectId };
    if (!url || typeof url !== 'string') {
      res.status(400).json({ error: 'Missing PDF url' });
      return;
    }

    const validatedUrl = validatePermittedSourceUrl(url);
    if (!validatedUrl) {
      res.status(403).json({
        error: 'URL is not on the permitted Bihar Board educational host allowlist.',
      });
      return;
    }

    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 30000);
      const upstream = await fetch(validatedUrl.toString(), {
        signal: ctrl.signal,
        redirect: 'follow',
        headers: { 'User-Agent': 'GuideByFeaTeacherAndZabir/1.0 (+educational-offline-collector)' },
      });
      clearTimeout(timer);

      if (upstream.status === 404 || upstream.status === 410) {
        res.status(404).json({ status: 'Not Available', error: `HTTP ${upstream.status}` });
        return;
      }
      if (!upstream.ok) {
        res.status(502).json({ status: 'Failed', error: `Upstream HTTP ${upstream.status}` });
        return;
      }

      const contentLen = Number(upstream.headers.get('content-length') || 0);
      if (contentLen > MAX_PDF_BYTES) {
        res.status(413).json({ status: 'Failed', error: 'PDF exceeds 25MB limit' });
        return;
      }

      const arrayBuf = await upstream.arrayBuffer();
      const buf = Buffer.from(arrayBuf);
      if (buf.length > MAX_PDF_BYTES) {
        res.status(413).json({ status: 'Failed', error: 'PDF exceeds 25MB limit' });
        return;
      }

      // Strict PDF magic byte check (%PDF-)
      const magic = buf.subarray(0, 5).toString('ascii');
      if (magic !== '%PDF-' || buf.length < 1024) {
        res.status(422).json({
          status: 'Failed',
          error: 'Downloaded file is not a valid PDF document.',
        });
        return;
      }

      const safeSubject: SubjectId = subjectId || 'urdu';
      let parsedMeta = {
        numPages: 0,
        previewText:
          'Official BSEB PDF saved offline. Open PDF Viewer to read the full question paper.',
        fullMarks: 100,
        durationMinutes: 195,
        instructions:
          'Candidates are required to give their answers in their own words as far as practicable.',
        questions: [] as ExtractedQuestionCandidate[],
      };

      try {
        parsedMeta = await parsePdfBinary(new Uint8Array(buf), safeSubject);
      } catch {
        // Scanned or protected PDFs still save cleanly offline with metadata fallback
      }

      const fileName = decodeURIComponent(
        path.basename(validatedUrl.pathname) || `bseb-${safeSubject}.pdf`
      );
      const dataUrl = `data:application/pdf;base64,${buf.toString('base64')}`;

      res.json({
        status: 'Downloaded',
        fileName,
        sizeBytes: buf.length,
        numPages: parsedMeta.numPages,
        previewText: parsedMeta.previewText,
        fullMarks: parsedMeta.fullMarks,
        durationMinutes: parsedMeta.durationMinutes,
        instructions: parsedMeta.instructions,
        extractedQuestions: parsedMeta.questions,
        dataUrl,
      });
    } catch (err) {
      res.status(502).json({
        status: 'Failed',
        error: err instanceof Error ? err.message : 'Download failed',
      });
    }
  });

  // Mount Vite in dev mode or static dist/ in production
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(__dirname, 'dist'));
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

const isMainEntry =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainEntry) {
  createAppServer().then((app) => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`GUIDE BY FEA TEACHER AND ZABIR server running at http://localhost:${PORT}`);
    });
  });
}
