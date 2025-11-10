import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import path from "path";
import fs from "fs";
import { storage } from "./storage";
import { 
  insertDocumentSchema, 
  insertConversationSchema, 
  insertEvaluationSchema 
} from "@shared/schema";
import { generateEducationalAnswer, analyzeDocument, evaluateAnswers, generateQuizFromContent } from "./services/openai";
import { extractTextFromDocument, validateFileType, validateFileSize } from "./services/document-processor";
import { extractWebContent, validateWebUrl, type WebContent } from "./services/web-processor";

// Ensure uploads directory exists and configure multer for file uploads
const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({
  dest: uploadDir,
  fileFilter: (req, file, cb) => {
    if (validateFileType(file.mimetype, file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF and Word documents are allowed.'));
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
});

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Ask question endpoint
  app.post("/api/ask", async (req, res) => {
    try {
      const { question, subject, gradeLevel, documentIds = [] } = req.body;
      
      if (!question) {
        return res.status(400).json({ message: "Question is required" });
      }

      // Get document context if documentIds provided
      let documentContext = "";
      if (documentIds.length > 0) {
        console.log("Document IDs received:", documentIds);
        const documents = await Promise.all(
          documentIds.map((id: string) => storage.getDocument(id))
        );
        documentContext = documents
          .filter(doc => doc && doc.extractedText)
          .map(doc => doc!.extractedText)
          .join("\n\n");
        console.log("Document context length:", documentContext.length);
        console.log("Document context preview:", documentContext.substring(0, 200) + "...");
      } else {
        console.log("No document IDs provided");
      }

      const response = await generateEducationalAnswer(
        question,
        subject,
        gradeLevel,
        documentContext
      );

      // Save conversation (mock user ID for now)
      const conversation = await storage.createConversation({
        userId: "user-1", // In a real app, get from session/auth
        question,
        answer: response.answer,
        subject,
        gradeLevel,
        documentIds,
      });

      res.json({ ...response, conversationId: conversation.id });
    } catch (error) {
      console.error("Ask question error:", error);
      res.status(500).json({ 
        message: "Failed to generate answer", 
        error: (error as Error).message 
      });
    }
  });

  // Upload documents endpoint
  app.post("/api/upload", upload.array('documents', 5), async (req, res) => {
    try {
      console.log("Upload endpoint called");
      console.log("Files received:", req.files);
      console.log("Request body:", req.body);
      
      if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
        console.log("No files found in request");
        return res.status(400).json({ message: "No files uploaded" });
      }

      const uploadedDocuments = [];

      for (const file of req.files) {
        // Validate file size
        if (!validateFileSize(file.size)) {
          fs.unlinkSync(file.path); // Clean up uploaded file
          return res.status(400).json({ 
            message: `File ${file.originalname} is too large. Maximum size is 10MB.` 
          });
        }

        // Log incoming file meta for debugging
        console.log("Processing upload:", {
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
          path: file.path,
        });

        // Block legacy .doc explicitly with a clear error message
        if (file.originalname.toLowerCase().endsWith('.doc')) {
          fs.unlinkSync(file.path);
          return res.status(400).json({
            message: `File ${file.originalname} is a .doc file. Please convert to .docx or PDF.`
          });
        }

        // Create document record
        const document = await storage.createDocument({
          filename: file.filename,
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: file.size.toString(),
          uploadedBy: "user-1", // In a real app, get from session/auth
        });

        try {
          // Extract text from document (pass original name for extension-based fallback)
          const extractedText = await extractTextFromDocument(file.path, file.mimetype, file.originalname);
          await storage.updateDocumentText(document.id, extractedText);
          
          console.log(`Successfully extracted text from ${file.originalname}: ${extractedText.substring(0, 100)}...`);
          
          uploadedDocuments.push({
            id: document.id,
            originalName: document.originalName,
            size: document.size,
            extractedText: extractedText.substring(0, 500) + "...", // Preview
          });
        } catch (extractError) {
          console.error("Text extraction error for", file.originalname, ":", extractError);
          uploadedDocuments.push({
            id: document.id,
            originalName: document.originalName,
            size: document.size,
            error: `Failed to extract text: ${(extractError as Error).message}`,
          });
        } finally {
          // Clean up uploaded file
          fs.unlinkSync(file.path);
        }
      }

      res.json({ documents: uploadedDocuments });
    } catch (error) {
      console.error("Upload error:", error);
      res.status(500).json({ 
        message: "Failed to upload documents", 
        error: (error as Error).message 
      });
    }
  });

  // Analyze documents endpoint
  app.post("/api/analyze", async (req, res) => {
    try {
      const { documentIds, analysisType = "summary" } = req.body;
      
      if (!documentIds || !Array.isArray(documentIds) || documentIds.length === 0) {
        return res.status(400).json({ message: "Document IDs are required" });
      }

      const documents = await Promise.all(
        documentIds.map((id: string) => storage.getDocument(id))
      );

      const validDocuments = documents.filter(doc => doc && doc.extractedText);
      
      if (validDocuments.length === 0) {
        return res.status(400).json({ message: "No valid documents found or text extraction failed" });
      }

      const combinedText = validDocuments
        .map(doc => doc!.extractedText)
        .join("\n\n");

      const analysis = await analyzeDocument(combinedText, analysisType);

      res.json(analysis);
    } catch (error) {
      console.error("Analyze documents error:", error);
      res.status(500).json({ 
        message: "Failed to analyze documents", 
        error: (error as Error).message 
      });
    }
  });

  // Generate quiz from user's documents
  app.post("/api/generate-quiz", async (req, res) => {
    try {
      const { documentIds = [], numQuestions = 5, difficulty = "medium" } = req.body;
      if (!Array.isArray(documentIds) || documentIds.length === 0) {
        return res.status(400).json({ message: "Document IDs are required" });
      }

      const documents = await Promise.all(
        documentIds.map((id: string) => storage.getDocument(id))
      );

      const validDocuments = documents.filter(doc => doc && doc.extractedText);
      if (validDocuments.length === 0) {
        return res.status(400).json({ message: "No valid documents found or text extraction failed" });
      }

      const combinedText = validDocuments.map(doc => doc!.extractedText).join("\n\n");
      const quiz = await generateQuizFromContent(combinedText, numQuestions, difficulty);
      res.json(quiz);
    } catch (error) {
      console.error("Generate quiz error:", error);
      res.status(500).json({ message: "Failed to generate quiz", error: (error as Error).message });
    }
  });

  // Start evaluation endpoint
  app.post("/api/evaluate", async (req, res) => {
    try {
      const { questionPaperId, answerKeyId, answerType } = req.body;
      
      if (!questionPaperId || !answerKeyId || !answerType) {
        return res.status(400).json({ 
          message: "Question paper ID, answer key ID, and answer type are required" 
        });
      }

      const questionPaper = await storage.getDocument(questionPaperId);
      const answerKey = await storage.getDocument(answerKeyId);

      if (!questionPaper || !answerKey) {
        return res.status(404).json({ message: "Documents not found" });
      }

      if (!questionPaper.extractedText || !answerKey.extractedText) {
        return res.status(400).json({ message: "Text extraction failed for one or both documents" });
      }

      const evaluation = await evaluateAnswers(
        questionPaper.extractedText,
        answerKey.extractedText,
        answerType
      );

      // Save evaluation
      const savedEvaluation = await storage.createEvaluation({
        teacherId: "user-1", // In a real app, get from session/auth
        questionPaperId,
        answerKeyId,
        answerType,
        result: evaluation,
      });

      res.json({ evaluationId: savedEvaluation.id, ...evaluation });
    } catch (error) {
      console.error("Evaluation error:", error);
      res.status(500).json({ 
        message: "Failed to evaluate answers", 
        error: (error as Error).message 
      });
    }
  });

  // Get conversations endpoint
  app.get("/api/conversations", async (req, res) => {
    try {
      const conversations = await storage.getConversationsByUser("user-1"); // Mock user
      res.json(conversations);
    } catch (error) {
      console.error("Get conversations error:", error);
      res.status(500).json({ 
        message: "Failed to fetch conversations", 
        error: (error as Error).message 
      });
    }
  });

  // Get user documents endpoint
  app.get("/api/documents", async (req, res) => {
    try {
      const documents = await storage.getDocumentsByUser("user-1"); // Mock user
      res.json(documents);
    } catch (error) {
      console.error("Get documents error:", error);
      res.status(500).json({ 
        message: "Failed to fetch documents", 
        error: (error as Error).message 
      });
    }
  });

  // Process web link endpoint
  app.post("/api/process-web-link", async (req, res) => {
    try {
      const { url } = req.body;
      
      if (!url) {
        return res.status(400).json({ message: "URL is required" });
      }

      if (!validateWebUrl(url)) {
        return res.status(400).json({ message: "Invalid URL format" });
      }

      console.log("Processing web link:", url);
      
      // Extract web content
      const webContent = await extractWebContent(url);
      
      // Create document record for web content
      const document = await storage.createDocument({
        filename: `web-${Date.now()}`,
        originalName: webContent.title,
        mimeType: "text/html",
        size: webContent.content.length.toString(),
        uploadedBy: "user-1", // In a real app, get from session/auth
        extractedText: webContent.content,
      });

      res.json({
        document: {
          id: document.id,
          originalName: document.originalName,
          size: document.size,
          extractedText: webContent.content.substring(0, 500) + "...", // Preview
          url: webContent.url,
          wordCount: webContent.wordCount,
        }
      });
    } catch (error) {
      console.error("Web link processing error:", error);
      res.status(500).json({ 
        message: "Failed to process web link", 
        error: (error as Error).message 
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
