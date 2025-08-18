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
import { generateEducationalAnswer, analyzeDocument, evaluateAnswers } from "./services/openai";
import { extractTextFromDocument, validateFileType, validateFileSize } from "./services/document-processor";

// Configure multer for file uploads
const upload = multer({
  dest: 'uploads/',
  fileFilter: (req, file, cb) => {
    if (validateFileType(file.mimetype)) {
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
        const documents = await Promise.all(
          documentIds.map((id: string) => storage.getDocument(id))
        );
        documentContext = documents
          .filter(doc => doc && doc.extractedText)
          .map(doc => doc!.extractedText)
          .join("\n\n");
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
      if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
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

        // Create document record
        const document = await storage.createDocument({
          filename: file.filename,
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: file.size.toString(),
          uploadedBy: "user-1", // In a real app, get from session/auth
        });

        try {
          // Extract text from document
          const extractedText = await extractTextFromDocument(file.path, file.mimetype);
          await storage.updateDocumentText(document.id, extractedText);
          
          uploadedDocuments.push({
            id: document.id,
            originalName: document.originalName,
            size: document.size,
            extractedText: extractedText.substring(0, 500) + "...", // Preview
          });
        } catch (extractError) {
          console.error("Text extraction error:", extractError);
          uploadedDocuments.push({
            id: document.id,
            originalName: document.originalName,
            size: document.size,
            error: "Failed to extract text from document",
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

  const httpServer = createServer(app);
  return httpServer;
}
