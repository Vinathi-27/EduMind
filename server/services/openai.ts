import OpenAI from "openai";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY_ENV_VAR || "default_key"
});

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

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert educational AI assistant that provides clear, accurate, and age-appropriate educational content."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.7,
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");
    
    return {
      answer: result.answer || "I'm sorry, I couldn't generate an appropriate answer for your question.",
      subject: result.subject || subject,
      gradeLevel: result.gradeLevel || gradeLevel,
      keyPoints: result.keyPoints || [],
      followUpQuestions: result.followUpQuestions || []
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

Provide your response in JSON format based on the analysis type:`;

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
    {"question": "Question text", "type": "multiple-choice", "difficulty": "easy|medium|hard"},
    {"question": "Question text", "type": "short-answer", "difficulty": "easy|medium|hard"}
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

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert educational content analyzer that extracts meaningful insights from educational materials."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.3,
    });

    return JSON.parse(response.choices[0].message.content || "{}");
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

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert educational evaluator that creates fair and comprehensive evaluation criteria."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.2,
    });

    return JSON.parse(response.choices[0].message.content || "{}");
  } catch (error) {
    console.error("Answer evaluation error:", error);
    throw new Error("Failed to evaluate answers: " + (error as Error).message);
  }
}
