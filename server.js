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

// 3.2 Instant 0-second evaluation cache + Shift-level Question Media Bank (In-Memory + Async Disk Persistence)
const EVAL_CACHE_FILE = path.join(__dirname, 'evaluations_cache.json');
const QUESTION_BANK_FILE = path.join(__dirname, 'question_bank_cache.json');
const QUESTION_SOLUTIONS_FILE = path.join(__dirname, 'question_solutions.json');
const EVAL_CACHE_VERSION = 3; // Bump when evaluation payload format changes to purge stale entries
let evaluationCache = new Map();
let questionMediaBank = new Map();
let questionSolutionsMap = new Map();

function loadQuestionSolutions() {
    try {
        if (fs.existsSync(QUESTION_SOLUTIONS_FILE)) {
            const rawSol = fs.readFileSync(QUESTION_SOLUTIONS_FILE, 'utf-8');
            const parsed = JSON.parse(rawSol);
            if (parsed && typeof parsed === 'object') {
                questionSolutionsMap = new Map(Object.entries(parsed));
                console.log(`[Solutions] Loaded ${questionSolutionsMap.size} verified question solutions into RAM.`);
            }
        }
    } catch (e) {
        console.error("[Solutions] Failed to load question_solutions.json:", e.message);
    }
}
loadQuestionSolutions();

function saveQuestionSolutionsToDisk() {
    try {
        const obj = Object.fromEntries(questionSolutionsMap);
        fs.promises.writeFile(QUESTION_SOLUTIONS_FILE, JSON.stringify(obj, null, 2)).catch((e) => {
            console.error("[Solutions] Disk save error:", e.message);
        });
    } catch (e) {}
}

function hydrateResultWithSolutions(resultData) {
    if (!resultData?.subjects || questionSolutionsMap.size === 0) return resultData;
    const updatedSubjects = {};
    for (const [subName, subObj] of Object.entries(resultData.subjects)) {
        const qs = Array.isArray(subObj?.questions)
            ? subObj.questions.map((q) => {
                const sol = questionSolutionsMap.get(String(q?.questionId || '').trim());
                return sol ? { ...q, hasSolution: true, solution: sol } : q;
            })
            : [];
        updatedSubjects[subName] = { ...subObj, questions: qs };
    }
    return { ...resultData, subjects: updatedSubjects };
}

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
                    try { fs.writeFileSync(EVAL_CACHE_FILE, JSON.stringify(Object.fromEntries(evaluationCache))); } catch (e) {}
                }
                console.log(`[Cache] Purged ${entries.length - freshEntries.length} stale old-format cache entries.`);
            }
            console.log(`[Cache] Success: Loaded ${evaluationCache.size} fresh evaluations from disk.`);
        }
    } catch (e) {
        console.error("[Cache] Failed to load cache file:", e.message);
    }

    try {
        if (fs.existsSync(QUESTION_BANK_FILE)) {
            const rawBank = fs.readFileSync(QUESTION_BANK_FILE, 'utf-8');
            questionMediaBank = new Map(Object.entries(JSON.parse(rawBank)));
            console.log(`[Question Bank] Loaded ${questionMediaBank.size} cached questions into RAM.`);
        }
    } catch (e) {
        console.error("[Question Bank] Failed to load disk bank:", e.message);
    }
}
loadEvaluationCache();

let bankSavePending = false;
function scheduleQuestionBankSave() {
    if (bankSavePending) return;
    bankSavePending = true;
    setTimeout(() => {
        bankSavePending = false;
        try {
            const obj = Object.fromEntries(questionMediaBank);
            fs.promises.writeFile(QUESTION_BANK_FILE, JSON.stringify(obj)).catch((e) => {
                console.error("[Question Bank] Disk save error:", e.message);
            });
        } catch (e) {}
    }, 300);
}

function getMediaFromQuestionBank(qId, isSectionB, optionIdMap) {
    const banked = questionMediaBank.get(qId);
    if (!banked) return null;

    if (isSectionB) {
        return {
            questionImg: banked.questionImg || '',
            questionImgs: banked.questionImgs || [],
            questionText: banked.questionText || '',
            options: []
        };
    }

    const labels = ['A', 'B', 'C', 'D'];
    const options = [];
    for (let i = 1; i <= 4; i++) {
        const key = String(i);
        const optId = optionIdMap[key] || '';
        const asset = optId ? banked.optionAssetsById?.[optId] : null;
        if (optId && !asset) {
            return null;
        }
        options.push({
            label: labels[i - 1],
            num: key,
            optionId: optId,
            imgSrc: asset?.imgSrc || '',
            text: asset?.text || ''
        });
    }

    return {
        questionImg: banked.questionImg || '',
        questionImgs: banked.questionImgs || [],
        questionText: banked.questionText || '',
        options
    };
}

function storeMediaInQuestionBank(qId, isSectionB, media) {
    const existing = questionMediaBank.get(qId);
    const optionAssetsById = { ...(existing?.optionAssetsById || {}) };
    if (!isSectionB && Array.isArray(media.options)) {
        media.options.forEach((opt) => {
            if (opt.optionId) {
                optionAssetsById[opt.optionId] = {
                    imgSrc: opt.imgSrc || '',
                    text: opt.text || ''
                };
            }
        });
    }
    questionMediaBank.set(qId, {
        questionImg: media.questionImg || existing?.questionImg || '',
        questionImgs: (media.questionImgs && media.questionImgs.length > 0) ? media.questionImgs : (existing?.questionImgs || []),
        questionText: media.questionText || existing?.questionText || '',
        optionAssetsById
    });
    return true;
}

// Initial load of master key into RAM
checkAndLoadMasterKey();

function saveEvaluationToCache(url, result) {
    try {
        evaluationCache.set(url, result);
        const obj = Object.fromEntries(evaluationCache);
        fs.promises.writeFile(EVAL_CACHE_FILE, JSON.stringify(obj)).catch((e) => {
            console.error("[Cache] Failed to save cache file:", e.message);
        });
    } catch (e) {
        console.error("[Cache] Failed to serialize cache:", e.message);
    }
}

// 3.3 Dynamic Answer Key Status API (Supabase portal_settings first, key_status.json fallback)
const KEY_STATUS_FILE = path.join(__dirname, 'key_status.json');
let cachedKeyStatus = null;
let cachedKeyStatusAt = 0;
const KEY_STATUS_CACHE_TTL_MS = 10000;

async function getAnswerKeyStatus(forceFresh = false) {
    checkAndLoadMasterKey();
    const keyCount = Object.keys(MASTER_KEY_MAP).length;

    if (!forceFresh && cachedKeyStatus && (Date.now() - cachedKeyStatusAt) < KEY_STATUS_CACHE_TTL_MS) {
        return { ...cachedKeyStatus, questionCount: keyCount };
    }

    // 1. Live toggle from Supabase portal_settings (no redeploy needed)
    if (supabase) {
        try {
            const { data, error } = await supabase
                .from('portal_settings')
                .select('is_enabled')
                .eq('setting_key', 'is_key_available')
                .maybeSingle();

            if (!error && data && typeof data.is_enabled === 'boolean') {
                cachedKeyStatus = {
                    available: data.is_enabled,
                    questionCount: keyCount,
                    isManualOverride: true
                };
                cachedKeyStatusAt = Date.now();
                return cachedKeyStatus;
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
                cachedKeyStatus = {
                    available: config.isKeyAvailable,
                    questionCount: keyCount,
                    isManualOverride: true
                };
                cachedKeyStatusAt = Date.now();
                return cachedKeyStatus;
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
    const questionImgs = [];
    const textChunks = [];

    $qContent.find('tr').each((_, rowEl) => {
        const $row = $(rowEl);
        if ($row.closest('table.menu-tbl').length > 0) return;
        const $cells = $row.children('td, th');
        // Skip outer wrapper rows that contain nested layout/menu tables
        if ($cells.children('table').length > 0) return;

        const rowText = $row.text().replace(/[\s\u00a0]+/g, ' ').trim();
        const imgs = $row.find('img');
        if (!rowText && imgs.length === 0) return;
        if (/Question\s*ID\s*:|Option\s*[1-4]\s*ID\s*:|Chosen\s*Option\s*:|Given\s*Answer\s*:|Question\s*Type\s*:/i.test(rowText)) {
            return;
        }

        const isQuestionHeaderRow = /^Q\.\s*\d+\b/i.test(rowText);
        let optNum = '';
        let optText = '';

        if (!isQuestionHeaderRow) {
            // Digialm puts "Ans" in the first <td> and "1. <img...>" in the second <td> on Option 1
            $cells.each((__, cellEl) => {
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
        }

        if (optNum) {
            if (!optionMedia[optNum]) {
                let optImg = '';
                imgs.each((__, imgEl) => {
                    const resolved = resolveDigialmAssetUrl($(imgEl).attr('src'), sheetUrl);
                    if (resolved) optImg = resolved;
                });
                optionMedia[optNum] = { imgSrc: optImg, text: optText };
            }
            return;
        }

        imgs.each((__, imgEl) => {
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
        let bankUpdated = false;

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

                let media = getMediaFromQuestionBank(qId, isSectionB, optionIdMap);
                if (!media) {
                    media = extractQuestionMedia($, el, url, isSectionB, optionIdMap);
                    storeMediaInQuestionBank(qId, isSectionB, media);
                    bankUpdated = true;
                }
                const bankedSolution = questionSolutionsMap.get(qId) || null;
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
                    hasSolution: Boolean(bankedSolution),
                    ...(bankedSolution ? { solution: bankedSolution } : {}),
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

        // Respond immediately before flushing caches to disk asynchronously
        if (!res.headersSent && !res.writableEnded) {
            res.json(resultData);
        }
        saveEvaluationToCache(cleanUrl, resultData);
        if (bankUpdated) {
            scheduleQuestionBankSave();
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
        return res.json(hydrateResultWithSolutions(cachedResult));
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

// 9. Real-time Unique-Device Persistent Visitor Counter API (Guaranteed Persistent - Continues from 391)
const VISITOR_FILE = path.join(__dirname, 'visitor_stats.json');
const KV_APP_KEY = 'cehdzg7o';
const KV_BASE_URL = 'https://keyvalue.immanuel.co/api/KeyVal';

const BASELINE_VISITOR_COUNT = 391;
let visitorCount = 391; // Continues cleanly from current live count
let countedDevices = new Set();
let isCloudSynced = false;

function persistVisitorStats() {
    try {
        const recentDevices = Array.from(countedDevices).slice(-10000);
        fs.promises.writeFile(VISITOR_FILE, JSON.stringify({ count: visitorCount, devices: recentDevices })).catch(() => {});
    } catch (e) {}
}

// 1. Load from disk cache if exists
try {
    if (fs.existsSync(VISITOR_FILE)) {
        const vData = JSON.parse(fs.readFileSync(VISITOR_FILE, 'utf-8'));
        if (vData && vData.count && Number(vData.count) >= BASELINE_VISITOR_COUNT) {
            visitorCount = Math.max(visitorCount, Number(vData.count));
        }
        if (Array.isArray(vData?.devices)) {
            countedDevices = new Set(vData.devices.slice(-10000));
        }
    }
} catch (e) {
    console.error("[Visitor Counter Disk Error]", e.message);
}

// 2. Fetch and sync with Cloud KV
async function fetchCloudVisitorCount() {
    try {
        const response = await axios.get(`${KV_BASE_URL}/GetValue/${KV_APP_KEY}/visitor_count`, { timeout: 4000 });
        if (response.data !== undefined && response.data !== null) {
            const rawVal = typeof response.data === 'string' ? response.data.replace(/["']/g, '') : response.data;
            const cloudCount = parseInt(rawVal, 10);
            if (!isNaN(cloudCount)) {
                visitorCount = Math.max(visitorCount, cloudCount, BASELINE_VISITOR_COUNT);
                isCloudSynced = true;
                persistVisitorStats();
                if (cloudCount < visitorCount) {
                    axios.post(`${KV_BASE_URL}/UpdateValue/${KV_APP_KEY}/visitor_count/${visitorCount}`, {}, { timeout: 4000 })
                        .catch(() => {});
                }
                console.log(`[Visitor Counter] Synced from Cloud KV: ${visitorCount}`);
                return visitorCount;
            }
        }
    } catch (err) {
        console.error("[Visitor Counter Cloud Sync Error]:", err.message);
    }
    return visitorCount;
}
fetchCloudVisitorCount();

// 3. Unique-Device Increment API (Same device does not increment again; only new devices increment)
app.get('/api/visitor-count', async (req, res) => {
    if (!isCloudSynced) {
        await fetchCloudVisitorCount();
    }

    const deviceId = typeof req.query.deviceId === 'string' ? req.query.deviceId.trim().slice(0, 80) : '';
    const alreadyCountedFlag = req.query.counted === '1';
    const isKnownDevice = alreadyCountedFlag || (deviceId && countedDevices.has(deviceId));

    if (!isKnownDevice) {
        if (deviceId) {
            if (countedDevices.size >= 10000) {
                const oldest = countedDevices.values().next().value;
                countedDevices.delete(oldest);
            }
            countedDevices.add(deviceId);
        }
        visitorCount = Math.max(visitorCount + 1, BASELINE_VISITOR_COUNT);
        persistVisitorStats();
        axios.post(`${KV_BASE_URL}/UpdateValue/${KV_APP_KEY}/visitor_count/${visitorCount}`, {}, { timeout: 4000 })
            .catch(err => console.error("[Visitor Counter Cloud Save Error]:", err.message));
    }

    res.json({ count: visitorCount, counted: true });
});

// 9.5 Question Solution Retrieval + Optional On-Demand Gemini Vision Cache
async function fetchImageAsInlinePart(imgUrl) {
    if (!imgUrl || !/^https?:\/\//i.test(imgUrl)) return null;
    const resp = await axios.get(imgUrl, { responseType: 'arraybuffer', timeout: 8000 });
    const mimeType = resp.headers['content-type']?.split(';')[0] || 'image/png';
    return {
        inline_data: {
            mime_type: mimeType,
            data: Buffer.from(resp.data).toString('base64')
        }
    };
}

app.post('/api/generate-solution', async (req, res) => {
    try {
        const qId = String(req.body?.questionId || '').trim();
        if (!qId) return res.status(400).json({ success: false, message: 'questionId is required' });

        const existing = questionSolutionsMap.get(qId);
        if (existing) {
            return res.json({ success: true, cached: true, solution: existing });
        }

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            return res.status(404).json({
                success: false,
                message: 'Solution not pre-generated for this question yet.'
            });
        }

        const banked = questionMediaBank.get(qId);
        if (!banked) {
            return res.status(404).json({ success: false, message: 'Question media not found in cache.' });
        }

        const keyInfo = MASTER_KEY_MAP[qId] || Object.entries(MASTER_KEY_MAP).find(([k]) => qId.includes(k) || k.includes(qId))?.[1];
        const correctHint = Array.isArray(req.body?.correctKeys) && req.body.correctKeys.length > 0
            ? req.body.correctKeys.join(' / ')
            : (keyInfo?.keys?.join(' / ') || 'Unknown');

        const parts = [{
            text: `You are an expert JEE Main tutor. Solve this question carefully. The Official NTA Answer Key is: ${correctHint}. Return ONLY strict JSON with keys: "chapter" (short topic name), "shortMethod" (array of 2-3 concise lines for 30-sec trick/formula), and "fullSteps" (array of 3-5 clear step-by-step strings).`
        }];

        const stemImgs = Array.isArray(banked.questionImgs) && banked.questionImgs.length > 0
            ? banked.questionImgs
            : (banked.questionImg ? [banked.questionImg] : []);
        for (const imgUrl of stemImgs.slice(0, 2)) {
            const part = await fetchImageAsInlinePart(imgUrl);
            if (part) parts.push(part);
        }
        if (banked.questionText) {
            parts.push({ text: `Question Text: ${banked.questionText}` });
        }

        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
        const gResp = await axios.post(geminiUrl, {
            contents: [{ parts }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
        }, { timeout: 25000 });

        const rawJson = gResp.data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        const parsed = JSON.parse(rawJson);
        const solRecord = {
            chapter: String(parsed.chapter || req.body?.subjectName || 'JEE Main Concept'),
            shortMethod: Array.isArray(parsed.shortMethod) ? parsed.shortMethod : [String(parsed.shortMethod || '')],
            fullSteps: Array.isArray(parsed.fullSteps) ? parsed.fullSteps : [String(parsed.fullSteps || '')],
            verifiedKey: correctHint
        };

        questionSolutionsMap.set(qId, solRecord);
        saveQuestionSolutionsToDisk();
        return res.json({ success: true, cached: false, solution: solRecord });
    } catch (err) {
        console.error('[Solution Gen Error]', err.message);
        return res.status(500).json({ success: false, message: 'Could not generate solution right now.' });
    }
});

// 9.6 Auto Live Sync for AP EAPCET (cap.apcfss.in) & TG EAPCET (tgeapcet.nic.in when portal opens)
const EAPCET_SYNC_FILE = path.join(__dirname, 'eapcet_live_sync.json');
const EAPCET_SYNC_TTL_MS = 60 * 60 * 1000; // Auto-refresh AP & TG portals every 1 hour
let eapcetSyncCache = {
    checkedAt: 0,
    ap: { live: false, lastSyncedAt: null, colleges: [] },
    tg: { live: false, lastSyncedAt: null, statusMessage: 'Checking portal status...', colleges: [] }
};
let eapcetSyncInFlight = null;

try {
    if (fs.existsSync(EAPCET_SYNC_FILE)) {
        const diskSync = JSON.parse(fs.readFileSync(EAPCET_SYNC_FILE, 'utf-8'));
        if (diskSync && typeof diskSync === 'object') {
            eapcetSyncCache = { ...eapcetSyncCache, ...diskSync };
        }
    }
} catch (e) {}

const AP_TYPE_MAP = {
    UNIV: 'Govt / Univ',
    SS: 'Govt / Univ (SS)',
    SF: 'Govt / Univ (SF)',
    PU: 'Private University',
    PVT: 'Private / Autonomous'
};

function cleanPortalWebsite(raw) {
    const w = String(raw || '').trim();
    if (!w || /^(na|nil|none|-|null)$/i.test(w)) return '';
    if (/^https?:\/\//i.test(w)) return w;
    return w.includes('.') ? `https://${w}` : '';
}

function toTitleClean(str) {
    return String(str || '').trim().replace(/\s+/g, ' ');
}

function toTitleCase(str) {
    return toTitleClean(str).toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase());
}

async function syncApEapcetPortal() {
    try {
        const resp = await axios.get('https://api.cap.apcfss.in/oamreadapi/oam-public/eapcet-clg-home-page-details', { timeout: 12000 });
        const rows = Array.isArray(resp.data?.data) ? resp.data.data : [];
        const parsed = [];
        for (const r of rows) {
            let cs = [];
            try {
                cs = typeof r.courses_offered_arr === 'string' ? JSON.parse(r.courses_offered_arr) : (r.courses_offered_arr || []);
            } catch { cs = []; }
            const engCs = cs.filter((c) => c && c.course_type !== 'PHA' && c.branch_code);
            if (engCs.length === 0) continue;

            const ctypeRaw = String(r.college_type || 'PVT').trim().toUpperCase();
            const isGovt = ['UNIV', 'SS', 'SF'].includes(ctypeRaw);
            const dist = toTitleCase(r.district_id || r.dist_code || 'Andhra Pradesh');
            const parts = [r.address1, r.address2, r.address3, r.place]
                .map(toTitleClean)
                .filter((p) => p && !/^(na|nil)$/i.test(p));
            const addr = Array.from(new Set(parts)).join(', ');

            const branches = [];
            let colSeats = 0;
            for (const b of engCs) {
                const seats = Number(b.total_seats || 0);
                colSeats += seats;
                branches.push({
                    c: String(b.branch_code).trim(),
                    n: toTitleCase(b.branch_name),
                    s: seats
                });
            }

            parsed.push({
                code: String(r.inst_code || '').trim(),
                st: 'AP',
                name: toTitleClean(r.inst_name),
                type: AP_TYPE_MAP[ctypeRaw] || 'Private / Autonomous',
                reg: String(r.region || 'AU').trim(),
                dist,
                addr: dist && !addr.toLowerCase().includes(dist.toLowerCase()) ? (addr ? `${addr}, ${dist}` : dist) : addr,
                web: cleanPortalWebsite(r.website),
                coed: String(r.co_educ || 'COED').trim().toUpperCase(),
                min: String(r.minority || 'NA').trim().toUpperCase(),
                affl: toTitleClean(r.affiliated_to),
                catA: isGovt ? 100 : 70,
                catB: isGovt ? 0 : 30,
                seats: colSeats,
                b: branches
            });
        }
        if (parsed.length > 0) {
            parsed.sort((a, b) => a.name.localeCompare(b.name));
            return { live: true, lastSyncedAt: new Date().toISOString(), colleges: parsed };
        }
    } catch (e) {
        console.warn('[AP EAPCET Sync] Keeping offline cache:', e.message);
    }
    return null;
}

async function syncTgEapcetPortal() {
    const candidateUrls = [
        'https://tgeapcet.nic.in/new/collegelist.aspx',
        'https://tgeapcet.nic.in/collegelist.aspx',
        'https://tgeapcet.nic.in/'
    ];
    for (const portalUrl of candidateUrls) {
        try {
            const resp = await axios.get(portalUrl, {
                timeout: 8000,
                headers: { 'User-Agent': 'Mozilla/5.0' }
            });
            if (resp.status === 200 && typeof resp.data === 'string') {
                const $ = cheerio.load(resp.data);
                const parsedColleges = [];
                $('table tr').each((_, tr) => {
                    const cells = $(tr).find('td').map((__, td) => toTitleClean($(td).text())).get();
                    if (cells.length < 3) return;
                    const codeCell = cells.find((c) => /^[A-Z0-9]{3,6}$/.test(c) && !/^(COED|GOVT|UNIV|ALL)$/i.test(c));
                    if (!codeCell) return;
                    const nameCell = cells.find((c) => c !== codeCell && c.length > 8 && !/^\d+$/.test(c));
                    if (!nameCell) return;

                    const rowStr = cells.join(' ').toUpperCase();
                    const isGovt = /\b(GOVT|UNIV|OUCE|JNTUH|KUCE)\b/.test(rowStr);
                    const isGirls = /\b(GIRLS|WOMEN)\b/.test(rowStr);
                    const distCell = cells.find((c) => c !== codeCell && c !== nameCell && c.length > 2 && c.length < 28 && !/^(COED|GIRLS|PVT|GOVT|UNIV|NA|OU|AU|SVU)$/i.test(c)) || 'Telangana';
                    const webCell = cells.find((c) => /\.(ac\.in|edu\.in|org|com|in)$/i.test(c)) || '';

                    parsedColleges.push({
                        code: codeCell,
                        st: 'TG',
                        name: nameCell,
                        type: isGovt ? 'Govt / Univ' : 'Private / Autonomous',
                        reg: 'OU',
                        dist: toTitleCase(distCell),
                        addr: `${toTitleCase(distCell)}, Telangana`,
                        web: cleanPortalWebsite(webCell),
                        coed: isGirls ? 'GIRLS' : 'COED',
                        min: /\bMIN\b|MUSLIM|CHRISTIAN/.test(rowStr) ? 'MIN' : 'NA',
                        affl: 'TGCHE / JNTUH / OU',
                        catA: isGovt ? 100 : 70,
                        catB: isGovt ? 0 : 30,
                        seats: null,
                        b: [{ c: 'ALL', n: 'See Official TG EAPCET Portal Branches', s: null, f: null }]
                    });
                });

                if (parsedColleges.length >= 20) {
                    const unique = Array.from(new Map(parsedColleges.map((c) => [c.code, c])).values());
                    unique.sort((a, b) => a.name.localeCompare(b.name));
                    return {
                        live: true,
                        lastSyncedAt: new Date().toISOString(),
                        statusMessage: `Live synced ${unique.length} colleges from tgeapcet.nic.in`,
                        colleges: unique
                    };
                }
            }
        } catch (err) {
            const status = err.response?.status;
            if (status === 503) {
                return {
                    live: false,
                    lastSyncedAt: eapcetSyncCache.tg?.lastSyncedAt || null,
                    statusMessage: 'tgeapcet.nic.in offline (503) — Auto-Sync armed',
                    colleges: eapcetSyncCache.tg?.colleges || []
                };
            }
        }
    }
    return {
        live: false,
        lastSyncedAt: eapcetSyncCache.tg?.lastSyncedAt || null,
        statusMessage: 'tgeapcet.nic.in not reachable yet — Auto-Sync armed',
        colleges: eapcetSyncCache.tg?.colleges || []
    };
}

async function runEapcetLiveSync(force = false) {
    if (!force && eapcetSyncCache.checkedAt && (Date.now() - eapcetSyncCache.checkedAt < EAPCET_SYNC_TTL_MS)) {
        return eapcetSyncCache;
    }
    if (eapcetSyncInFlight) return eapcetSyncInFlight;

    eapcetSyncInFlight = (async () => {
        try {
            const [apRes, tgRes] = await Promise.all([syncApEapcetPortal(), syncTgEapcetPortal()]);
            if (apRes) eapcetSyncCache.ap = apRes;
            if (tgRes) eapcetSyncCache.tg = tgRes;
            eapcetSyncCache.checkedAt = Date.now();
            fs.promises.writeFile(EAPCET_SYNC_FILE, JSON.stringify(eapcetSyncCache)).catch(() => {});
        } finally {
            eapcetSyncInFlight = null;
        }
        return eapcetSyncCache;
    })();
    return eapcetSyncInFlight;
}

app.get('/api/eapcet-live-sync', async (req, res) => {
    const force = req.query.refresh === '1';
    const data = await runEapcetLiveSync(force);
    res.json({ success: true, ...data });
});

// Background auto-sync check every 6 hours so tgeapcet.nic.in updates automatically as soon as it goes live
setTimeout(() => { runEapcetLiveSync(false).catch(() => {}); }, 8000);
setInterval(() => { runEapcetLiveSync(true).catch(() => {}); }, EAPCET_SYNC_TTL_MS);

// 10. Render Cloud & Local Dynamic Port Binding
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server is running on port ${PORT}...`));
