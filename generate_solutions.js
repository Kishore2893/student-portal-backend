/**
 * Batch Solution Generator for JEE Main Shifts (5 Days x 10 Shifts = 750 Questions)
 * Uses existing `question_bank_cache.json` + `JEE_Master_Key.xlsx` + Gemini Flash Vision.
 * Usage:
 *   set GEMINI_API_KEY=your_api_key
 *   node generate_solutions.js --delay=4500
 */
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const xlsx = require('xlsx');

const BANK_FILE = path.join(__dirname, 'question_bank_cache.json');
const KEY_FILE = path.join(__dirname, 'JEE_Master_Key.xlsx');
const OUT_FILE = path.join(__dirname, 'question_solutions.json');

const delayArg = process.argv.find((a) => a.startsWith('--delay='));
const DELAY_MS = delayArg ? Number(delayArg.split('=')[1]) : 4500;
const API_KEY = process.env.GEMINI_API_KEY || '';

function loadMasterKeys() {
  const map = {};
  if (!fs.existsSync(KEY_FILE)) return map;
  const wb = xlsx.readFile(KEY_FILE);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = xlsx.utils.sheet_to_json(sheet);
  for (const row of rows) {
    const qId = (row['Question ID'] || row['QuestionID'] || row['QID'])?.toString().trim();
    const rawAns = (row['Correct Option'] || row['Correct Answer'] || row['Answer'])?.toString().trim();
    if (!qId || !rawAns) continue;
    map[qId] = rawAns;
  }
  return map;
}

async function fetchImageInline(url) {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 10000 });
  const mime = res.headers['content-type']?.split(';')[0] || 'image/png';
  return { inline_data: { mime_type: mime, data: Buffer.from(res.data).toString('base64') } };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  if (!API_KEY) {
    console.error('Error: Set GEMINI_API_KEY environment variable first.');
    process.exit(1);
  }
  if (!fs.existsSync(BANK_FILE)) {
    console.error('Error: question_bank_cache.json not found. Run at least 1 URL per shift first.');
    process.exit(1);
  }

  const bank = JSON.parse(fs.readFileSync(BANK_FILE, 'utf-8'));
  const keyMap = loadMasterKeys();
  const solutions = fs.existsSync(OUT_FILE) ? JSON.parse(fs.readFileSync(OUT_FILE, 'utf-8')) : {};

  const qIds = Object.keys(bank).filter((id) => !solutions[id]);
  console.log(`Found ${qIds.length} questions pending solution generation (Already cached: ${Object.keys(solutions).length}).`);

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(API_KEY)}`;

  for (let idx = 0; idx < qIds.length; idx++) {
    const qId = qIds[idx];
    const entry = bank[qId];
    const officialKey = keyMap[qId] || 'Verify carefully';
    try {
      const parts = [{
        text: `Solve this JEE Main question. The Official NTA Correct Key/Option ID is: "${officialKey}". Return ONLY strict JSON: {"chapter":"short topic name","shortMethod":["line 1","line 2"],"fullSteps":["Step 1: ...","Step 2: ...","Step 3: ..."]}.`
      }];
      const imgs = Array.isArray(entry.questionImgs) && entry.questionImgs.length > 0
        ? entry.questionImgs
        : (entry.questionImg ? [entry.questionImg] : []);
      for (const imgUrl of imgs.slice(0, 2)) {
        const inline = await fetchImageInline(imgUrl);
        if (inline) parts.push(inline);
      }
      if (entry.questionText) parts.push({ text: `Question: ${entry.questionText}` });

      const resp = await axios.post(endpoint, {
        contents: [{ parts }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
      }, { timeout: 25000 });

      const txt = resp.data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const parsed = JSON.parse(txt);
      solutions[qId] = {
        chapter: String(parsed.chapter || 'JEE Main Concept'),
        shortMethod: Array.isArray(parsed.shortMethod) ? parsed.shortMethod : [String(parsed.shortMethod || '')],
        fullSteps: Array.isArray(parsed.fullSteps) ? parsed.fullSteps : [String(parsed.fullSteps || '')],
        verifiedKey: officialKey
      };
      fs.writeFileSync(OUT_FILE, JSON.stringify(solutions, null, 2));
      console.log(`[${idx + 1}/${qIds.length}] Saved solution for ${qId} (${solutions[qId].chapter})`);
    } catch (e) {
      console.error(`[${idx + 1}/${qIds.length}] Skipped ${qId}: ${e.message}`);
    }
    if (idx < qIds.length - 1) await sleep(DELAY_MS);
  }
  console.log('Done! Total saved solutions:', Object.keys(solutions).length);
}

main();
