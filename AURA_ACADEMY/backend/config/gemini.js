const { GoogleGenerativeAI } = require('@google/generative-ai');

let geminiInstance = null;

const initializeGemini = () => {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not defined in environment variables');
  }

  if (!geminiInstance) {
    geminiInstance = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  }

  return geminiInstance;
};

// Model name comes from .env (GEMINI_MODEL); falls back to a free-tier friendly model
const getGeminiModel = (modelName = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite') => {
  const client = initializeGemini();
  return client.getGenerativeModel({ model: modelName });
};

// ---------- Retry + fallback helpers ----------
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isRetryable = (err) => err && (err.status === 503 || err.status === 429);

/**
 * Gemini ko call karta hai. 503/429 aaye to backoff ke saath retry karta hai,
 * phir bhi fail ho to fallback model try karta hai.
 */
const generateWithRetry = async (request, maxRetries = 3) => {
  const models = [
    process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    process.env.GEMINI_FALLBACK_MODEL || 'gemini-2.5-flash',
  ];

  let lastError;

  for (const modelName of models) {
    const model = getGeminiModel(modelName);

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        return await model.generateContent(request);
      } catch (err) {
        lastError = err;

        // 400/401/404 jaise errors pe retry ka fayda nahi
        if (!isRetryable(err)) throw err;

        console.warn(
          `⚠️ ${modelName} -> ${err.status} (attempt ${attempt + 1}/${maxRetries})`
        );

        // Last attempt ke baad sleep nahi karna
        if (attempt < maxRetries - 1) {
          const delay = 1000 * 2 ** attempt + Math.random() * 300; // ~1s, 2s
          await sleep(delay);
        }
      }
    }

    console.warn(`⚠️ ${modelName} fail hua, next fallback model try kar rahe hain...`);
  }

  throw lastError;
};

// Parses JSON from the model reply, even if it is wrapped in extra text
const parseJson = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) {
      throw new Error('No valid JSON found in Gemini response');
    }
    return JSON.parse(match[0]);
  }
};

/**
 * Generate questions using Gemini with strict JSON schema validation
 * @param {Object} params - Configuration parameters
 * @returns {Promise<Object>} - Generated questions in JSON format
 */
const generateQuestionsWithGemini = async ({
  subject,
  class: studentClass,
  chapter,
  mcqCount = 10,
  shortAnswerCount = 5,
  difficulty = 'medium', // easy, medium, hard
  syllabus = '',
  topicKey = '',
  language = 'English',
}) => {
  try {
    const prompt = `You are an expert educational content creator for ${studentClass} ${subject}.

Generate exactly ${mcqCount} MCQ questions and ${shortAnswerCount} short answer questions for:
- Subject: ${subject}
- Class: ${studentClass}
- Chapter: ${chapter}
- Difficulty Level: ${difficulty}
${syllabus ? `- Syllabus Focus: ${syllabus}` : ''}
${topicKey ? `- Topic Key: ${topicKey}` : ''}
- Language: ${language}

**IMPORTANT: Return ONLY valid JSON, no markdown, no code blocks, no explanations.**

Return the response in this EXACT JSON structure:
{
  "success": true,
  "subject": "${subject}",
  "class": "${studentClass}",
  "chapter": "${chapter}",
  "difficulty": "${difficulty}",
  "totalQuestions": ${mcqCount + shortAnswerCount},
  "mcqQuestions": [
    {
      "id": 1,
      "type": "MCQ",
      "question": "Question text here?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": 0,
      "marks": 1,
      "explanation": "Why this is correct"
    }
  ],
  "shortAnswerQuestions": [
    {
      "id": ${mcqCount + 1},
      "type": "SHORT_ANSWER",
      "question": "Question text here?",
      "expectedAnswer": "Sample answer (2-3 lines)",
      "marks": 2,
      "keyPoints": ["Point 1", "Point 2", "Point 3"]
    }
  ],
  "estimatedDuration": ${mcqCount * 1 + shortAnswerCount * 3},
  "totalMarks": ${mcqCount + shortAnswerCount * 2},
  "generatedAt": "${new Date().toISOString()}"
}`;

    const result = await generateWithRetry({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens: 8192,
        responseMimeType: 'application/json',
      },
    });

    const responseText = result.response.text();
    const parsedResponse = parseJson(responseText);

    // Validate response structure
    if (!parsedResponse.mcqQuestions || !Array.isArray(parsedResponse.mcqQuestions)) {
      throw new Error('Invalid response structure: mcqQuestions must be an array');
    }

    return {
      success: true,
      data: parsedResponse,
      message: 'Questions generated successfully',
    };
  } catch (error) {
    console.error('❌ Gemini API Error:', error.status || '', error.message);

    const busy = isRetryable(error);
    return {
      success: false,
      error: error.message,
      status: error.status || 500, // <-- controller isko use karega
      retryable: busy,
      message: busy
        ? 'AI service abhi busy hai. Thodi der baad dobara try karo.'
        : 'Failed to generate questions with AI',
    };
  }
};

/**
 * Generate exam description/difficulty analysis using Gemini
 */
const generateExamAnalysis = async (examData) => {
  try {
    const prompt = `Analyze this exam and provide a brief analysis:
Subject: ${examData.subject}
Total Questions: ${examData.totalQuestions}
Total Marks: ${examData.totalMarks}
Difficulty: ${examData.difficulty}
Duration: ${examData.duration} minutes

Provide a concise JSON response:
{
  "overallDifficulty": "easy|medium|hard",
  "estimatedPassPercentage": number,
  "averageExpectedScore": number,
  "analysisText": "Brief analysis"
}`;

    const result = await generateWithRetry({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json' },
    });

    return parseJson(result.response.text());
  } catch (error) {
    console.error('❌ Exam Analysis Error:', error.message);
    return null;
  }
};

module.exports = {
  initializeGemini,
  getGeminiModel,
  generateQuestionsWithGemini,
  generateExamAnalysis,
};