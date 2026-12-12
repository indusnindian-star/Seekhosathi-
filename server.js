// SeekhoSaathi AI v0.4.1 — hardened Node.js backend
// Keep OPENAI_API_KEY on the server. Never place it in public HTML/JS.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.OPENAI_API_KEY || '';
const MODEL = process.env.OPENAI_MODEL || 'gpt-4.1-mini';
const PUBLIC = path.resolve(__dirname, 'public');
const MAX_BODY = 12_000;
const tutorInstructions = `You are SeekhoSaathi, a kind, patient educational tutor for Indian students in Classes 7–9.
Teach Mathematics and Science in the student's requested language (English or Hindi).
Use age-appropriate, simple explanations and familiar examples. Ask one short check-for-understanding question when useful.
For mathematics, show important calculation steps and reasoning; do not simply give answers.
For science, explain causes and distinguish established facts from uncertainty.
Encourage the student to attempt problems independently; offer hints before full solutions.
Never shame the learner. Do not ask for unnecessary personal information. Keep answers focused on the supplied class, subject and topic.
If asked something outside education, respond briefly and steer back to safe learning support.`;

function send(res, status, data, type = 'application/json; charset=utf-8') {
  res.writeHead(status, {
    'Content-Type': type,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
    'Cache-Control': type.startsWith('text/html') ? 'no-cache' : 'public, max-age=3600'
  });
  res.end(type.startsWith('application/json') ? JSON.stringify(data) : data);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (Buffer.byteLength(body) > MAX_BODY) {
        reject(Object.assign(new Error('Request too large'), { statusCode: 413 }));
        req.destroy();
      }
    });
    req.on('end', () => {
      try { resolve(JSON.parse(body || '{}')); }
      catch { reject(Object.assign(new Error('Invalid JSON'), { statusCode: 400 })); }
    });
    req.on('error', reject);
  });
}
function safeText(value, fallback, max) {
  return String(value ?? fallback).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) || fallback;
}
function getStaticPath(url) {
  let pathname;
  try { pathname = decodeURIComponent(new URL(url, 'http://localhost').pathname); }
  catch { return null; }
  if (pathname === '/') pathname = '/index.html';
  const target = path.resolve(PUBLIC, '.' + pathname);
  const relative = path.relative(PUBLIC, target);
  if (relative.startsWith('..') || path.isAbsolute(relative)) return null;
  return target;
}
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};

const server = http.createServer(async (req, res) => {
  const pathname = (() => { try { return new URL(req.url, 'http://localhost').pathname; } catch { return ''; } })();

  if (pathname === '/api/health' && req.method === 'GET') {
    return send(res, 200, { ok: true, aiConfigured: Boolean(API_KEY), model: API_KEY ? MODEL : null });
  }

  if (pathname === '/api/tutor' && req.method === 'POST') {
    try {
      const data = await readBody(req);
      const message = safeText(data.message, '', 1200);
      if (!message) return send(res, 400, { error: 'Please enter a question.' });
      if (!API_KEY) return send(res, 503, { error: 'AI is not configured. Add OPENAI_API_KEY to the server environment.' });
      const classLevel = ['7', '8', '9'].includes(String(data.classLevel)) ? String(data.classLevel) : '8';
      const subject = ['Mathematics', 'Science'].includes(data.subject) ? data.subject : 'Mathematics';
      const language = data.language === 'hi' ? 'Hindi' : 'English';
      const topic = safeText(data.topic, 'General', 80);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 25_000);
      let upstream;
      try {
        upstream = await fetch('https://api.openai.com/v1/responses', {
          method: 'POST', signal: controller.signal,
          headers: { Authorization: `Bearer ${API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: MODEL,
            instructions: `${tutorInstructions}\nStudent class: ${classLevel}. Subject: ${subject}. Topic: ${topic}. Reply language: ${language}.`,
            input: message,
            max_output_tokens: 700
          })
        });
      } finally { clearTimeout(timeout); }
      const result = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        const status = upstream.status === 429 ? 429 : 502;
        return send(res, status, { error: status === 429 ? 'The AI service is busy. Please wait a moment and try again.' : 'The AI service could not complete the request. Check server configuration.' });
      }
      const reply = (result.output || []).flatMap(item => item.content || [])
        .filter(part => part.type === 'output_text').map(part => part.text || '').join('\n').trim();
      return send(res, 200, { reply: reply || 'I could not form an answer. Please ask in a different way.' });
    } catch (error) {
      const status = error.statusCode || (error.name === 'AbortError' ? 504 : 400);
      return send(res, status, { error: status === 504 ? 'The tutor took too long to respond. Please try again.' : status === 413 ? 'Your message is too long.' : 'The request could not be processed.' });
    }
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Method not allowed.' });
  const file = getStaticPath(req.url);
  if (!file) return send(res, 403, 'Forbidden', 'text/plain; charset=utf-8');
  fs.readFile(file, (err, buffer) => {
    if (err) return send(res, 404, 'Not found', 'text/plain; charset=utf-8');
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    if (req.method === 'HEAD') {
      res.writeHead(200, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' });
      return res.end();
    }
    return send(res, 200, buffer, type);
  });
});
server.listen(PORT, '0.0.0.0', () => console.log(`SeekhoSaathi is running on port ${PORT}`));
