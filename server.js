const express = require('express');
const path = require('path');
const cors = require('cors');
const fs = require('fs');
const xlsx = require('xlsx');
const axios = require('axios');
const cheerio = require('cheerio');
const pathDuplicate = require('path');
const { handleLoginAlert, handleScoreEvaluationAlert, supabase } = require('./tracker');

const app = express();

app.use(express.json());
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Accept']
}));

app.use('/jee-main', express.static(path.join(__dirname, 'jee-main')));
app.use('/jee-advanced', express.static(path.join(__dirname, 'jee-advanced')));
app.use('/tg-eapcet', express.static(path.join(__dirname, 'tg-eapcet')));
app.use('/ap-eapcet', express.static(path.join(__dirname, 'ap-eapcet')));
app.use('/ipe-2027', express.static(path.join(__dirname, 'ipe-2027')));
app.use('/public-docs', express.static(path.join(__dirname, 'public-docs')));
app.use('/photos', express.static(path.join(__dirname, 'photos')));
app.use('/Signature', express.static(path.join(__dirname, 'Signature')));

app.use('/Signatures', express.static(path.join(__dirname, 'Signatures')));
app.use('/signatures', express.static(path.join(__dirname, 'Signatures')));
app.use('/Signature', express.static(path.join(__dirname, 'Signatures')));
app.use('/signature', express.static(path.join(__dirname, 'Signatures')));
app.use('/photos', express.static(path.join(__dirname, 'Signatures')));

// 📷 ✍️ Photos & Signatures (Capital/Small letters & Folder Name variations support)
app.use('/photos', express.static(path.join(__dirname, 'Photos')));
app.use('/Photos', express.static(path.join(__dirname, 'photos')));
app.use('/Photos', express.static(path.join(__dirname, 'Photos')));

app.use('/signatures', express.static(path.join(__dirname, 'Signature')));
app.use('/signatures', express.static(path.join(__dirname, 'signatures')));
app.use('/Signatures', express.static(path.join(__dirname, 'Signature')));
app.use('/Signatures', express.static(path.join(__dirname, 'signatures')));
app.use('/signature', express.static(path.join(__dirname, 'Signature')));
app.use('/signature', express.static(path.join(__dirname, 'signature')));
app.use('/Signature', express.static(path.join(__dirname, 'signatures')));

app.use('/photos', express.static(path.join(__dirname, 'Signature')));
app.use('/photos', express.static(path.join(__dirname, 'signatures')));
app.use('/Signature', express.static(path.join(__dirname, 'photos')));
app.use('/signatures', express.static(path.join(__dirname, 'photos')));

function loadStudentDatabase() {
    try {
        const excelPath = path.join(__dirname, 'students.xlsx');
        if (!fs.existsSync(excelPath)) {
            console.log("[Database Warning] students.xlsx file not found on server!");
            return [];
        }
        const workbook = xlsx.readFile(excelPath);
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const data = xlsx.utils.sheet_to_json(sheet);

        return data.map(student => ({
            admissionNumber: String(student.admissionNumber || '').replace(/[^0-9]/g, '').trim(),
            mobileNumber: String(student.mobileNumber || '').replace(/[^0-9]/g, '').trim(),
            studentName: String(student.studentName || 'Student').trim()
        }));
    } catch (error) {
        console.error("[Database Error] Excel Parsing Error:", error);
        return [];
    }
}

let studentDatabase = loadStudentDatabase();
console.log(`[Database] Success: Loaded ${studentDatabase.length} students from Excel.`);

// 3.1 JEE Master Key in-memory RAM caching with automatic file modification detection
let MASTER_KEY_MAP = {};
let lastKeyFileMtime = 0;

function checkAndLoadMasterKey() {
    try {
        const excelPath = path.join(__dirname, 'JEE_Master_Key.xlsx');
        if (!fs.existsSync(excelPath)) {
            console.log("[Master Key Warning] JEE_Master_Key.xlsx file not found on server!");
            return MASTER_KEY_MAP;
        }

        const stats = fs.statSync(excelPath);
        const currentMtime = stats.mtimeMs;

        // If file modified timestamp changed, automatically reload into RAM and clear old cache
        if (currentMtime !== lastKeyFileMtime) {
            console.log(`[Master Key] Detected updated file on disk. Reloading key into RAM...`);
            
            const workbook = xlsx.readFile(excelPath);
            const targetSheetName = workbook.SheetNames.find(name => {
                const rows = xlsx.utils.sheet_to_json(workbook.Sheets[name]);
                return rows.length > 0;
            }) || workbook.SheetNames[0];

            const sheetData = xlsx.utils.sheet_to_json(workbook.Sheets[targetSheetName]);

            const keyMap = {};
            sheetData.forEach(row => {
                const rawQId = (row['Question ID'] || row['QuestionID'] || row['QID'])?.toString().trim();
                if (rawQId) {
                    const uniqueKeys = [
                        row['OptionID1'] || row['NTA KEY1'] || row['CorrectOptionID'],
                        row['OptionID2'] || row['NTA KEY2'],
                        row['OptionID3'] || row['NTA KEY3'],
                        row['OptionID4'] || row['NTA KEY4']
                    ].map(v => v?.toString().trim()).filter(Boolean);

                    keyMap[rawQId] = {
                        keys: [...new Set(uniqueKeys)],
                        isDrop: uniqueKeys.some(k => k.toUpperCase() === 'DROP')
                    };
                }
            });

            // Replace old key with new key in RAM
            MASTER_KEY_MAP = keyMap;
            lastKeyFileMtime = currentMtime;

            // Automatically clear old evaluations cache so all scores re-evaluate with the new key
            evaluationCache.clear();
            if (fs.existsSync(EVAL_CACHE_FILE)) {
                try { fs.unlinkSync(EVAL_CACHE_FILE); } catch (e) {}
            }

            console.log(`[Master Key] Success: Reloaded ${Object.keys(MASTER_KEY_MAP).length} questions into RAM. Old cache cleared.`);
        }
    } catch (error) {
        console.error("[Master Key Error] Excel Parsing Error:", error.message);
    }
    return MASTER_KEY_MAP;
}

// 3.2 Instant 0-second evaluation cache (In-Memory + Disk Persistence)
const EVAL_CACHE_FILE = path.join(__dirname, 'evaluations_cache.json');
const EVAL_CACHE_VERSION = 3; // Bump when evaluation payload format changes to purge stale entries
let evaluationCache = new Map();

function isFreshCacheEntry(entry) {
    return Boolean(entry && entry.cacheVersion === EVAL_CACHE_VERSION);
}

function loadEvaluationCache() {
    try {
        if (fs.existsSync(EVAL_CACHE_FILE)) {
            const raw = fs.readFileSync(EVAL_CACHE_FILE, 'utf-8');
            const data = JSON.parse(raw);
            const entries = Object.entries(data);
            const freshEntries = entries.filter(([, val]) => isFreshCacheEntry(val));
            evaluationCache = new Map(freshEntries);
            if (freshEntries.length !== entries.length) {
                if (freshEntries.length === 0) {
                    try { fs.unlinkSync(EVAL_CACHE_FILE); } catch (e) {}
                } else {
                    try { fs.writeFileSync(EVAL_CACHE_FILE, JSON.stringify(Object.fromEntries(evaluationCache), null, 2)); } catch (e) {}
                }
                console.log(`[Cache] Purged ${entries.length - freshEntries.length} stale old-format cache entries.`);
            }
            console.log(`[Cache] Success: Loaded ${evaluationCache.size} fresh evaluations from disk.`);
        }
    } catch (e) {
        console.error("[Cache] Failed to load cache file:", e.message);
    }
}
loadEvaluationCache();

// Initial load of master key into RAM
checkAndLoadMasterKey();

function saveEvaluationToCache(url, result) {
    try {
        evaluationCache.set(url, result);
        const obj = Object.fromEntries(evaluationCache);
        fs.writeFileSync(EVAL_CACHE_FILE, JSON.stringify(obj, null, 2));
    } catch (e) {
        console.error("[Cache] Failed to save cache file:", e.message);
    }
}

// 3.3 Dynamic Answer Key Status API (Supabase portal_settings first, key_status.json fallback)
const KEY_STATUS_FILE = path.join(__dirname, 'key_status.json');

async function getAnswerKeyStatus() {
    checkAndLoadMasterKey();
    const keyCount = Object.keys(MASTER_KEY_MAP).length;

    // 1. Live toggle from Supabase portal_settings (no redeploy needed)
    if (supabase) {
        try {
            const { data, error } = await supabase
                .from('portal_settings')
                .select('is_enabled')
                .eq('setting_key', 'is_key_available')
                .maybeSingle();

            if (!error && data && typeof data.is_enabled === 'boolean') {
                return {
                    available: data.is_enabled,
                    questionCount: keyCount,
                    isManualOverride: true
                };
            }
        } catch (e) {
            console.error("[Key Status Supabase Error]", e.message);
        }
    }

    // 2. Fallback override configuration from key_status.json
    if (fs.existsSync(KEY_STATUS_FILE)) {
        try {
            const raw = fs.readFileSync(KEY_STATUS_FILE, 'utf-8');
            const config = JSON.parse(raw);
            if (typeof config.isKeyAvailable === 'boolean') {
                return {
                    available: config.isKeyAvailable,
                    questionCount: keyCount,
                    isManualOverride: true
                };
            }
        } catch (e) {
            console.error("[Key Status Config Error]", e.message);
        }
    }

    // 3. Default automatic detection: true if key file exists and has questions
    return {
        available: keyCount > 0,
        questionCount: keyCount,
        isManualOverride: false
    };
}

app.get('/api/check-key-status', async (req, res) => {
    const status = await getAnswerKeyStatus();
    res.json({
        available: status.available,
        questionCount: status.questionCount,
        message: status.available 
            ? "Official NTA Answer Key is available and active." 
            : "Official NTA Answer Key not uploaded yet."
    });
});

app.post('/api/student-login', (req, res) => {
    const { admissionNumber, mobileNumber } = req.body;

    const reqAdmissionNum = String(admissionNumber || '').replace(/[^0-9]/g, '').trim();
    const reqMobile = String(mobileNumber || '').replace(/[^0-9]/g, '').trim();

    studentDatabase = loadStudentDatabase(); 

    console.log(`[Login Attempt] Admission No: ${reqAdmissionNum}, Mobile: ${reqMobile}`);

    const student = studentDatabase.find(s => s.admissionNumber === reqAdmissionNum && s.mobileNumber === reqMobile);

    if (!student) {
        console.log(`[Login Failed] No match found for ${reqAdmissionNum}`);
        return res.status(400).json({ error: "Invalid Admission Number or Mobile Number! Please try again." });
    }

    console.log(`[Login Success] Verified: ${student.studentName}`);
    handleLoginAlert(student, reqMobile);
    res.json({ 
        message: "Login Successful", 
        studentName: student.studentName,
        admissionNumber: student.admissionNumber
    });
});

app.post('/api/download-doc', (req, res) => {
    const { admissionNumber, examType, docType, subOption } = req.body;
    const reqAdmissionNum = String(admissionNumber || '').replace(/[^0-9]/g, '').trim();

    let targetFolder = "";

    if (examType === 'IPE-2027' || examType === 'IPE Hall Tickets') {
        const yearFolder = docType === 'form' ? '1st Year' : '2nd Year';
        targetFolder = path.join(__dirname, 'applications', 'ipe-2027', yearFolder);
    } else {
        let examFolder = 'jee-main';
        if (examType === 'JEE Advanced') examFolder = 'jee-advanced';
        if (examType === 'TG EAPCET') examFolder = 'tg-eapcet';
        if (examType === 'AP EAPCET') examFolder = 'ap-eapcet';

        let docFolder = 'application-forms';
        if (docType === 'admit' || docType === 'hall') docFolder = 'admit-cards';
        if (docType === 'score') docFolder = 'rank-cards';

        if (examType === 'JEE Main' && subOption) {
            docFolder = path.join(docFolder, subOption);
        }

        targetFolder = path.join(__dirname, 'applications', examFolder, docFolder);
    }

    const filePath = path.join(targetFolder, `${reqAdmissionNum}.pdf`);
    console.log(`[File Request] Looking for: ${filePath}`);

    if (!fs.existsSync(filePath)) {
        console.log(`[File Not Found] Path does not exist: ${filePath}`);
        return res.status(404).json({ error: "Requested document file is not available on the server!" });
    }

    res.download(filePath, `${reqAdmissionNum}.pdf`);
});

app.get('/public-docs/:fileName', (req, res) => {
    const fileName = req.params.fileName;
    const filePath = path.join(__dirname, 'public-docs', fileName);

    if (!fs.existsSync(filePath)) {
        return res.status(404).send(`<h3>Error: ${fileName} file is not available on the server!</h3>`);
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline; filename=' + fileName);
    fs.createReadStream(filePath).pipe(res);
});

app.get('/:filename', (req, res, next) => {
    if (!req.params.filename.endsWith('.pdf')) return next();

    const pdfName = req.params.filename;
    const categories = ['', 'applications', 'jee-main', 'jee-advanced', 'tg-eapcet', 'ap-eapcet', 'ipe-2027', 'public-docs'];
    const subPaths = [
        '',
        'admit-cards',
        'application-forms',
        path.join('application-forms', 'session-1'),
        path.join('application-forms', 'session-2'),
        'rank-cards',
        '1st-year',
        '2nd-year',
        path.join('1st-year', 'application-forms'),
        path.join('2nd-year', 'application-forms')
    ];

    for (let category of categories) {
        for (let subPath of subPaths) {
            const filePath = path.join(__dirname, category, subPath, pdfName);
            if (fs.existsSync(filePath)) {
                return res.download(filePath);
            }
        }
    }

    res.status(404).send(`Cannot find file ${pdfName} on the server.`);
});

// =========================================================================
// ─── 8. 🎯 JEE MAIN RESPONSE SHEET EVALUATOR API (100% NTA Accurate) ───
// =========================================================================
const evaluationQueue = [];
let isQueueProcessing = false;

async function processEvaluationQueue() {
    if (isQueueProcessing) return;
    isQueueProcessing = true;

    try {
        while (evaluationQueue.length > 0) {
            const job = evaluationQueue.shift();
            if (job.isDisconnected()) {
                console.log(`[Queue] Skipped disconnected request for: ${job.cleanUrl}`);
                continue;
            }
            try {
                await job.run();
            } catch (err) {
                console.error("[Queue Job Error]", err.message);
            }
        }
    } finally {
        isQueueProcessing = false;
    }
}

function resolveDigialmAssetUrl(rawSrc, sheetUrl) {
    if (!rawSrc || typeof rawSrc !== 'string') return '';
    const trimmed = rawSrc.trim();
    if (!trimmed) return '';
    if (/\/?(?:right|wrong|correct|incorrect|tick|cross)(?:ans)?\.(?:gif|png|jpg|jpeg)$/i.test(trimmed)) return '';
    if (/^data:image\//i.test(trimmed)) return trimmed;
    try {
        return new URL(trimmed, sheetUrl).href;
    } catch {
        return trimmed;
    }
}

function extractQuestionMedia($, el, sheetUrl, isSectionB, optionIdMap) {
    let $qPanel = $(el).closest('.question-pnl');
    if ($qPanel.length === 0) {
        $qPanel = $(el).hasClass('menu-tbl') && $(el).parent().find('table.questionRowTbl').length > 0
            ? $(el).parent()
            : $(el);
    }

    let $qContent = $qPanel.find('table.questionRowTbl').first();
    if ($qContent.length === 0) {
        $qContent = $qPanel;
    }

    const optionMedia = {};
    const optionMatchedRows = new Set();

    $qContent.find('tr').each((_, rowEl) => {
        const $row = $(rowEl);
        if ($row.find('tr').length > 0) return;
        if ($row.find('table.menu-tbl').length > 0 || $row.closest('table.menu-tbl').length > 0) return;

        const rowText = $row.text().replace(/[\s\u00a0]+/g, ' ').trim();
        if (!rowText && $row.find('img').length === 0) return;
        if (/Question\s*ID\s*:|Option\s*[1-4]\s*ID\s*:|Chosen\s*Option\s*:|Given\s*Answer\s*:|Question\s*Type\s*:/i.test(rowText)) {
            return;
        }
        if (/^Q\.\s*\d+\b/i.test(rowText)) return;

        // Digialm puts "Ans" in the first <td> and "1. <img...>" in the second <td> on Option 1
        let optNum = '';
        let optText = '';
        $row.children('td, th').each((__, cellEl) => {
            if (optNum) return;
            const cellText = $(cellEl).text().replace(/[\s\u00a0]+/g, ' ').trim();
            const cellMatch = cellText.match(/^(?:(?:Ans|Options?)\s*:?\s*)?(?:[✓✗✕✔✖✘]\s*)?([1-4])\.\s*(.*)$/i);
            if (cellMatch) {
                optNum = cellMatch[1];
                optText = (cellMatch[2] || '').trim();
            }
        });

        if (!optNum) {
            const rowMatch = rowText.match(/^(?:(?:Ans|Options?)\s*:?\s*)?(?:[✓✗✕✔✖✘]\s*)?([1-4])\.\s*(.*)$/i);
            if (rowMatch) {
                optNum = rowMatch[1];
                optText = (rowMatch[2] || '').trim();
            }
        }

        if (optNum && !optionMedia[optNum]) {
            const candidateImgs = [];
            $row.find('img').each((__, imgEl) => {
                const resolved = resolveDigialmAssetUrl($(imgEl).attr('src'), sheetUrl);
                if (resolved) candidateImgs.push(resolved);
            });
            // Prefer the last valid image in case an unrecognized leading status icon exists before the option image
            const optImg = candidateImgs.length > 0 ? candidateImgs[candidateImgs.length - 1] : '';
            optionMedia[optNum] = { imgSrc: optImg, text: optText };
            optionMatchedRows.add(rowEl);
        }
    });

    const questionImgs = [];
    const textChunks = [];
    $qContent.find('tr').each((_, rowEl) => {
        if (optionMatchedRows.has(rowEl)) return;
        const $row = $(rowEl);
        if ($row.find('tr').length > 0) return;
        if ($row.find('table.menu-tbl').length > 0 || $row.closest('table.menu-tbl').length > 0) return;
        if ($row.find('tr').toArray().some(inner => optionMatchedRows.has(inner))) return;

        const rowText = $row.text().replace(/[\s\u00a0]+/g, ' ').trim();
        if (/Question\s*ID\s*:|Option\s*[1-4]\s*ID\s*:|Chosen\s*Option\s*:|Given\s*Answer\s*:|Question\s*Type\s*:/i.test(rowText)) {
            return;
        }

        $row.find('img').each((__, imgEl) => {
            if ($(imgEl).closest('table.menu-tbl').length > 0) return;
            const resolved = resolveDigialmAssetUrl($(imgEl).attr('src'), sheetUrl);
            if (resolved && !questionImgs.includes(resolved)) {
                questionImgs.push(resolved);
            }
        });

        const cleanedText = rowText
            .replace(/^Q\.\s*\d+\s*/i, '')
            .replace(/^Options?\s*:?\s*/i, '')
            .replace(/^Ans\s*:?\s*/i, '')
            .trim();
        if (cleanedText && !/^[1-4]\.$/.test(cleanedText)) {
            textChunks.push(cleanedText);
        }
    });

    const labels = ['A', 'B', 'C', 'D'];
    const options = isSectionB
        ? []
        : [1, 2, 3, 4].map((num, idx) => {
            const key = String(num);
            return {
                label: labels[idx],
                num: key,
                optionId: optionIdMap[key] || '',
                imgSrc: optionMedia[key]?.imgSrc || '',
                text: optionMedia[key]?.text || ''
            };
        });

    return {
        questionImg: questionImgs[0] || '',
        questionImgs,
        questionText: textChunks.join(' ').trim(),
        options
    };
}

async function evaluateSheetTask(req, res, url, cleanUrl) {
    // Re-check 0-second cache in case an earlier queued request already evaluated this URL
    const queuedCached = evaluationCache.get(cleanUrl);
    if (isFreshCacheEntry(queuedCached)) {
        console.log(`[Cache Hit - 0s] Instant result served from queue for: ${cleanUrl}`);
        if (!res.headersSent && !res.writableEnded) {
            res.json(queuedCached);
        }
        return;
    }

    try {
        // A. Download Response Sheet HTML
        const response = await axios.get(url, { 
            timeout: 25000,
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
        });
        const $ = cheerio.load(response.data);

        // B. Candidate details
        const testDateText = $("td:contains('Test Date')").next().text().trim() || "N/A";
        const testTimeText = $("td:contains('Test Time')").next().text().trim() || "N/A";
        const examShift = testTimeText.includes('3:00 PM') ? 'Shift2' : 'Shift1';

        const studentInfo = {
            name: $("td:contains(\"Candidate's Name\")").next().text().trim() || $("td:contains('Candidate Name')").next().text().trim() || "Candidate",
            rollNo: $("td:contains('Roll No.')").next().text().trim() || $("td:contains('Roll Number')").next().text().trim() || "N/A",
            appNo: $("td:contains('Application Number')").next().text().trim() || $("td:contains('Application No')").next().text().trim() || "N/A",
            examDate: testDateText,
            examShift: examShift
        };

        // C. JEE Master Key (From RAM Cache - 0ms Disk Read)
        const keyStatus = await getAnswerKeyStatus();
        if (!keyStatus.available || !MASTER_KEY_MAP || Object.keys(MASTER_KEY_MAP).length === 0) {
            if (!res.headersSent && !res.writableEnded) {
                res.status(400).json({ 
                    success: false, 
                    message: "Official NTA Answer Key is not uploaded yet! Please check back soon." 
                });
            }
            return;
        }

        let totalMarks = 0;
        let correctCount = 0;
        let wrongCount = 0;
        let unattemptedCount = 0;

        let subjects = {
            Mathematics: { secAPositive: 0, secANegative: 0, secATotal: 0, secBPositive: 0, secBNegative: 0, secBTotal: 0, totalMarks: 0, questions: [], correct: 0, wrong: 0, unattempted: 0 },
            Physics: { secAPositive: 0, secANegative: 0, secATotal: 0, secBPositive: 0, secBNegative: 0, secBTotal: 0, totalMarks: 0, questions: [], correct: 0, wrong: 0, unattempted: 0 },
            Chemistry: { secAPositive: 0, secANegative: 0, secATotal: 0, secBPositive: 0, secBNegative: 0, secBTotal: 0, totalMarks: 0, questions: [], correct: 0, wrong: 0, unattempted: 0 }
        };

        let currentSub = "Mathematics";
        let isSectionB = false;
        const processedQuestions = new Set();

        $(".main-info-pnl, .section-start, .section-cnt, table, div").each((idx, el) => {
            const blockText = $(el).text() || "";

            if (/Mathematics\s*Section\s*A/i.test(blockText)) { currentSub = "Mathematics"; isSectionB = false; }
            else if (/Mathematics\s*Section\s*B/i.test(blockText)) { currentSub = "Mathematics"; isSectionB = true; }
            else if (/Physics\s*Section\s*A/i.test(blockText)) { currentSub = "Physics"; isSectionB = false; }
            else if (/Physics\s*Section\s*B/i.test(blockText)) { currentSub = "Physics"; isSectionB = true; }
            else if (/Chemistry\s*Section\s*A/i.test(blockText)) { currentSub = "Chemistry"; isSectionB = false; }
            else if (/Chemistry\s*Section\s*B/i.test(blockText)) { currentSub = "Chemistry"; isSectionB = true; }

            if ($(el).is('table') && blockText.includes("Question ID")) {
                let qId = "";
                let chosenOptionNum = "";
                let statusStr = "";
                let givenAnswerVal = "";
                let optionIdMap = {};

                $(el).find("tr").each((rIdx, rowEl) => {
                    const rowText = $(rowEl).text().replace(/\s+/g, ' ').trim();
                    
                    if (/Question\s*ID/i.test(rowText)) {
                        const match = rowText.match(/Question\s*ID\s*:?\s*(\d+)/i);
                        if (match && match[1]) qId = match[1].trim();
                    }
                    if (/Status/i.test(rowText)) {
                        const match = rowText.match(/Status\s*:?\s*([^;]+)/i);
                        if (match && match[1]) statusStr = match[1].trim();
                    }
                    if (/Chosen\s*Option/i.test(rowText)) {
                        const match = rowText.match(/Chosen\s*Option\s*:?\s*(\d+)/i);
                        if (match && match[1]) chosenOptionNum = match[1].trim();
                    }
                    if (/Given\s*Answer/i.test(rowText)) {
                        const match = rowText.match(/Given\s*Answer\s*:?\s*([^\s;]+)/i);
                        if (match && match[1]) givenAnswerVal = match[1].trim();
                    }
                    for (let i = 1; i <= 4; i++) {
                        if (new RegExp(`Option\\s*${i}\\s*ID`, 'i').test(rowText)) {
                            const match = rowText.match(new RegExp(`Option\\s*${i}\\s*ID\\s*:?\\s*(\\d+)`, 'i'));
                            if (match && match[1]) optionIdMap[i.toString()] = match[1].trim();
                        }
                    }
                });

                if (!qId || processedQuestions.has(qId)) return;
                processedQuestions.add(qId);

                let keyInfo = MASTER_KEY_MAP[qId] || Object.entries(MASTER_KEY_MAP).find(([k]) => qId.includes(k) || k.includes(qId))?.[1];
                if (!keyInfo) return;

                const media = extractQuestionMedia($, el, url, isSectionB, optionIdMap);
                const buildQuestionRecord = (status, marks, extra = {}) => ({
                    questionId: qId,
                    status,
                    section: isSectionB ? "B" : "A",
                    marks,
                    isDrop: !!keyInfo.isDrop,
                    correctKeys: Array.isArray(keyInfo.keys) ? keyInfo.keys : [],
                    questionImg: media.questionImg,
                    questionImgs: media.questionImgs,
                    questionText: media.questionText,
                    options: media.options,
                    ...extra
                });

                if (keyInfo.isDrop) {
                    totalMarks += 4;
                    correctCount++;
                    subjects[currentSub].correct++;
                    if (isSectionB) {
                        subjects[currentSub].secBPositive += 4;
                        subjects[currentSub].secBTotal += 4;
                    } else {
                        subjects[currentSub].secAPositive += 4;
                        subjects[currentSub].secATotal += 4;
                    }
                    subjects[currentSub].totalMarks += 4;
                    
                    subjects[currentSub].questions.push(buildQuestionRecord("Correct", 4));
                    return;
                }

                let isAttempted = false;
                let studentOptionId = '--';
                let chosenAnswer = '--';

                if (isSectionB) {
                    if (givenAnswerVal && givenAnswerVal !== '--' && givenAnswerVal !== '') {
                        isAttempted = true;
                        chosenAnswer = givenAnswerVal;
                    }
                } else {
                    if (chosenOptionNum && chosenOptionNum !== '--' && optionIdMap[chosenOptionNum]) {
                        isAttempted = true;
                        studentOptionId = optionIdMap[chosenOptionNum];
                    }
                }

                const studentSelectionMeta = isSectionB
                    ? { chosenAnswer }
                    : { studentOptionId, chosenOptionNum: chosenOptionNum || '--' };

                if (!isAttempted) {
                    unattemptedCount++;
                    subjects[currentSub].unattempted++;
                    
                    subjects[currentSub].questions.push(buildQuestionRecord("Unattempted", 0, studentSelectionMeta));
                    return;
                }

                let isCorrect = false;

                if (isSectionB) {
                    const hasAnyIntegerRule = keyInfo.keys.some(ans => {
                        const clean = ans.toUpperCase();
                        return clean.includes("ANY") || clean.includes("INTEGER");
                    });

                    if (hasAnyIntegerRule) {
                        const parsed = parseInt(chosenAnswer, 10);
                        isCorrect = !isNaN(parsed) && parsed >= 0 && parsed <= 9;
                    } else {
                        const studentNum = parseFloat(chosenAnswer);
                        isCorrect = keyInfo.keys.some(ans => {
                            const keyNum = parseFloat(ans);
                            if (!isNaN(studentNum) && !isNaN(keyNum)) {
                                return Math.abs(studentNum - keyNum) < 0.001; // 15.0 == 15
                            }
                            return ans.trim().toLowerCase() === chosenAnswer.trim().toLowerCase();
                        });
                    }
                } else {
                    isCorrect = keyInfo.keys.some(key => key.trim() === studentOptionId.trim());
                }

                if (isCorrect) {
                    totalMarks += 4;
                    correctCount++;
                    subjects[currentSub].correct++;
                    if (isSectionB) {
                        subjects[currentSub].secBPositive += 4;
                        subjects[currentSub].secBTotal += 4;
                    } else {
                        subjects[currentSub].secAPositive += 4;
                        subjects[currentSub].secATotal += 4;
                    }
                    subjects[currentSub].totalMarks += 4;
                    
                    subjects[currentSub].questions.push(buildQuestionRecord("Correct", 4, studentSelectionMeta));
                } else {
                    totalMarks -= 1;
                    wrongCount++;
                    subjects[currentSub].wrong++;
                    if (isSectionB) {
                        subjects[currentSub].secBNegative += 1;
                        subjects[currentSub].secBTotal -= 1;
                    } else {
                        subjects[currentSub].secANegative += 1;
                        subjects[currentSub].secATotal += 1;
                    }
                    subjects[currentSub].totalMarks -= 1;
                    
                    subjects[currentSub].questions.push(buildQuestionRecord("Wrong", -1, studentSelectionMeta));
                }
            }
        });

        handleScoreEvaluationAlert(url, studentInfo, totalMarks);

        const resultData = {
            success: true,
            cacheVersion: EVAL_CACHE_VERSION,
            studentInfo,
            totalMarks,
            correctCount,
            wrongCount,
            unattemptedCount,
            subjects
        };

        // Save to cache for instant 0s result on repeated evaluations
        saveEvaluationToCache(cleanUrl, resultData);

        if (!res.headersSent && !res.writableEnded) {
            res.json(resultData);
        }

    } catch (error) {
        console.error("[Evaluation Error]", error.message);
        if (!res.headersSent && !res.writableEnded) {
            res.status(500).json({ success: false, message: "An error while Processing Data.!" });
        }
    }
}

app.post('/api/evaluate-sheet', async (req, res) => {
    const { url } = req.body;
    if (!url) return res.status(400).json({ success: false, message: "Response sheet URL is required!" });

    // Check if key file was updated on disk, automatically reloads if modified
    checkAndLoadMasterKey();

    const cleanUrl = url.trim();

    // Instant 0-second cache check (serves repeated URLs from any device in 0ms without queuing)
    const cachedResult = evaluationCache.get(cleanUrl);
    if (isFreshCacheEntry(cachedResult)) {
        console.log(`[Cache Hit - 0s] Instant result served for: ${cleanUrl}`);
        return res.json(cachedResult);
    }
    if (evaluationCache.has(cleanUrl)) {
        evaluationCache.delete(cleanUrl);
    }

    const keyStatus = await getAnswerKeyStatus();
    if (!keyStatus.available || !MASTER_KEY_MAP || Object.keys(MASTER_KEY_MAP).length === 0) {
        return res.status(400).json({ 
            success: false, 
            message: "Official NTA Answer Key is not uploaded yet! Please check back soon." 
        });
    }

    let clientDisconnected = false;
    res.on('close', () => {
        if (!res.writableEnded) {
            clientDisconnected = true;
        }
    });

    evaluationQueue.push({
        cleanUrl,
        enqueuedAt: Date.now(),
        isDisconnected: () => clientDisconnected,
        run: () => evaluateSheetTask(req, res, url, cleanUrl)
    });

    console.log(`[Queue] Enqueued request (Queue size: ${evaluationQueue.length}): ${cleanUrl}`);
    processEvaluationQueue();
});

// 9. Real-time Persistent Visitor Counter API (Guaranteed Persistent - Never Resets)
const VISITOR_FILE = path.join(__dirname, 'visitor_stats.json');
const KV_APP_KEY = 'cehdzg7o';
const KV_BASE_URL = 'https://keyvalue.immanuel.co/api/KeyVal';

const BASELINE_VISITOR_COUNT = 111;
let visitorCount = 129; // Guaranteed never below 111
let isCloudSynced = false;

// 1. Load from disk cache if exists
try {
    if (fs.existsSync(VISITOR_FILE)) {
        const vData = JSON.parse(fs.readFileSync(VISITOR_FILE, 'utf-8'));
        if (vData && vData.count && Number(vData.count) >= BASELINE_VISITOR_COUNT) {
            visitorCount = Math.max(visitorCount, Number(vData.count));
        }
    }
} catch (e) {
    console.error("[Visitor Counter Disk Error]", e.message);
}

// 2. Fetch and sync with Cloud KV
async function fetchCloudVisitorCount() {
    try {
        const response = await axios.get(`${KV_BASE_URL}/GetValue/${KV_APP_KEY}/visitor_count`, { timeout: 4000 });
        if (response.data) {
            const rawVal = typeof response.data === 'string' ? response.data.replace(/["']/g, '') : response.data;
            const cloudCount = parseInt(rawVal, 10);
            if (!isNaN(cloudCount) && cloudCount >= BASELINE_VISITOR_COUNT) {
                visitorCount = Math.max(visitorCount, cloudCount);
                isCloudSynced = true;
                try { fs.writeFileSync(VISITOR_FILE, JSON.stringify({ count: visitorCount })); } catch (e) {}
                console.log(`[Visitor Counter] Successfully synced from Cloud KV: ${visitorCount}`);
                return visitorCount;
            }
        }
    } catch (err) {
        console.error("[Visitor Counter Cloud Sync Error]:", err.message);
    }
    return visitorCount;
}
fetchCloudVisitorCount();

// 3. Increment API - Guaranteed to never go backwards and never reset
app.get('/api/visitor-count', async (req, res) => {
    if (!isCloudSynced) {
        await fetchCloudVisitorCount();
    }
    visitorCount++;
    visitorCount = Math.max(visitorCount, BASELINE_VISITOR_COUNT);
    try {
        fs.writeFileSync(VISITOR_FILE, JSON.stringify({ count: visitorCount }));
    } catch (e) {}
    axios.post(`${KV_BASE_URL}/UpdateValue/${KV_APP_KEY}/visitor_count/${visitorCount}`, {}, { timeout: 4000 })
        .catch(err => console.error("[Visitor Counter Cloud Save Error]:", err.message));
    res.json({ count: visitorCount });
});

// 10. Render Cloud & Local Dynamic Port Binding
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server is running on port ${PORT}...`));
