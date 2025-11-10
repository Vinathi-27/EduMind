import { GoogleGenerativeAI } from "@google/generative-ai";

// Initialize Google Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "AIzaSyBlt6aXEkizY6plWfGre8agQZfBcjFuDhE");
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

export interface EducationalResponse {
  answer: string;
  subject?: string;
  gradeLevel?: string;
  keyPoints?: string[];
  followUpQuestions?: string[];
}

export async function generateEducationalAnswer(
  question: string,
  subject?: string,
  gradeLevel?: string,
  documentContext?: string
): Promise<EducationalResponse> {
  try {
    let prompt = `You are an expert educational AI assistant. Answer the following question in a clear, educational manner appropriate for the specified grade level.

Question: ${question}`;

    if (subject) {
      prompt += `\nSubject: ${subject}`;
    }

    if (gradeLevel) {
      prompt += `\nGrade Level: ${gradeLevel}`;
    }

    if (documentContext) {
      prompt += `\nAdditional Context from uploaded documents:\n${documentContext}`;
    }

    prompt += `\n\nProvide your response in JSON format with the following structure:
{
  "answer": "Detailed educational answer",
  "subject": "Subject area",
  "gradeLevel": "Appropriate grade level",
  "keyPoints": ["Key point 1", "Key point 2", "Key point 3"],
  "followUpQuestions": ["Follow-up question 1", "Follow-up question 2"]
}`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    console.log("Raw Gemini response for answer:", text);
    
    // Remove markdown code blocks if present
    let cleanText = text.trim();
    if (cleanText.startsWith('```json')) {
      cleanText = cleanText.replace(/^```json\n/, '').replace(/\n```$/, '');
    } else if (cleanText.startsWith('```')) {
      cleanText = cleanText.replace(/^```\n/, '').replace(/\n```$/, '');
    }
    
    console.log("Cleaned text for answer:", cleanText);
    
    // Try to parse as JSON, if it fails, create a structured response
    let parsedResult;
    try {
      parsedResult = JSON.parse(cleanText);
    } catch (error) {
      console.error("JSON parsing error for answer:", error);
      // If JSON parsing fails, create a structured response from the text
      parsedResult = {
        answer: cleanText,
        subject: subject,
        gradeLevel: gradeLevel,
        keyPoints: [],
        followUpQuestions: []
      };
    }
    
    return {
      answer: parsedResult.answer || "I'm sorry, I couldn't generate an appropriate answer for your question.",
      subject: parsedResult.subject || subject,
      gradeLevel: parsedResult.gradeLevel || gradeLevel,
      keyPoints: parsedResult.keyPoints || [],
      followUpQuestions: parsedResult.followUpQuestions || []
    };
  } catch (error) {
    console.error("OpenAI API error:", error);
    throw new Error("Failed to generate educational content: " + (error as Error).message);
  }
}

export async function analyzeDocument(
  documentText: string,
  analysisType: "summary" | "questions" | "key_concepts"
): Promise<any> {
  try {
    let prompt = `Analyze the following educational document and provide insights based on the requested analysis type.

Document Text: ${documentText}

Analysis Type: ${analysisType}

CRITICAL: Respond with ONLY raw JSON. Do NOT use markdown code blocks, do NOT include explanations, do NOT add any formatting. Just the JSON object.

For ${analysisType}, provide your response in this exact JSON format:`;

    if (analysisType === "summary") {
      prompt += `
{
  "summary": "Concise summary of the document",
  "mainTopics": ["Topic 1", "Topic 2", "Topic 3"],
  "keyTerms": ["Term 1", "Term 2", "Term 3"]
}`;
    } else if (analysisType === "questions") {
      prompt += `
{
  "questions": [
    {"question": "Question text", "type": "multiple-choice", "difficulty": "easy"},
    {"question": "Question text", "type": "short-answer", "difficulty": "medium"}
  ]
}`;
    } else if (analysisType === "key_concepts") {
      prompt += `
{
  "concepts": [
    {"concept": "Concept name", "definition": "Definition", "importance": "Why it's important"}
  ]
}`;
    }

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    console.log("Gemini response for analysis:", text);
    
    try {
      // Remove markdown code blocks if present
      let cleanText = text.trim();
      if (cleanText.startsWith('```json')) {
        cleanText = cleanText.replace(/^```json\n/, '').replace(/\n```$/, '');
      } else if (cleanText.startsWith('```')) {
        cleanText = cleanText.replace(/^```\n/, '').replace(/\n```$/, '');
      }
      
      return JSON.parse(cleanText);
    } catch (error) {
      console.error("JSON parsing error:", error);
      console.error("Raw response:", text);
      return { 
        error: "Failed to parse response as JSON",
        rawResponse: text.substring(0, 200) + "..."
      };
    }
  } catch (error) {
    console.error("Document analysis error:", error);
    throw new Error("Failed to analyze document: " + (error as Error).message);
  }
}

export async function evaluateAnswers(
  questionPaper: string,
  answerKey: string,
  answerType: "objective" | "subjective" | "mixed"
): Promise<any> {
  try {
    const prompt = `You are an expert educational evaluator. Compare the question paper with the answer key and provide evaluation criteria.

Question Paper:
${questionPaper}

Answer Key:
${answerKey}

Answer Type: ${answerType}

Provide evaluation criteria in JSON format:
{
  "evaluationCriteria": [
    {
      "questionNumber": 1,
      "question": "Question text",
      "correctAnswer": "Expected answer",
      "points": 10,
      "type": "objective|subjective"
    }
  ],
  "totalPoints": 100,
  "gradingRubric": "Detailed grading instructions"
}`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    try {
      return JSON.parse(text);
    } catch (error) {
      return { error: "Failed to parse response as JSON" };
    }
  } catch (error) {
    console.error("Answer evaluation error:", error);
    throw new Error("Failed to evaluate answers: " + (error as Error).message);
  }
}

export interface GeneratedQuiz {
  questions: Array<{
    id: string;
    question: string;
    options: string[];
    correctIndex: number;
    difficulty: "easy" | "medium" | "hard";
    explanation?: string;
  }>;
}

export async function generateQuizFromContent(
  sourceText: string,
  numQuestions: number = 5,
  difficulty: "easy" | "medium" | "hard" = "medium"
): Promise<GeneratedQuiz> {
  try {
    const prompt = `You are an educational content generator. Create a multiple-choice quiz from the following material.

Material:
${sourceText}

Number of Questions: ${numQuestions}
Difficulty: ${difficulty}

CRITICAL: Respond with ONLY raw JSON in this exact format and nothing else:
{
  "questions": [
    {
      "id": "q1",
      "question": "Question text",
      "options": ["A", "B", "C", "D"],
      "correctIndex": 0,
      "difficulty": "easy|medium|hard",
      "explanation": "Why the correct answer is correct"
    }
  ]
}`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    // Remove markdown code fences if present
    let clean = text.trim();
    if (clean.startsWith('```json')) {
      clean = clean.replace(/^```json\n/, '').replace(/\n```$/, '');
    } else if (clean.startsWith('```')) {
      clean = clean.replace(/^```\n/, '').replace(/\n```$/, '');
    }

    const parsed = JSON.parse(clean);
    // Basic sanity checks
    if (!parsed.questions || !Array.isArray(parsed.questions)) {
      throw new Error("Invalid quiz format from AI");
    }
    return parsed as GeneratedQuiz;
  } catch (error) {
    console.error("Quiz generation error:", error);
    throw new Error("Failed to generate quiz: " + (error as Error).message);
  }
}
