import { 
  type User, 
  type InsertUser, 
  type Document, 
  type InsertDocument,
  type Conversation,
  type InsertConversation,
  type Evaluation,
  type InsertEvaluation
} from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // User methods
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Document methods
  createDocument(document: InsertDocument): Promise<Document>;
  getDocument(id: string): Promise<Document | undefined>;
  getDocumentsByUser(userId: string): Promise<Document[]>;
  updateDocumentText(id: string, extractedText: string): Promise<void>;

  // Conversation methods
  createConversation(conversation: InsertConversation): Promise<Conversation>;
  getConversationsByUser(userId: string): Promise<Conversation[]>;
  getConversation(id: string): Promise<Conversation | undefined>;

  // Evaluation methods
  createEvaluation(evaluation: InsertEvaluation): Promise<Evaluation>;
  getEvaluationsByTeacher(teacherId: string): Promise<Evaluation[]>;
  getEvaluation(id: string): Promise<Evaluation | undefined>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private documents: Map<string, Document>;
  private conversations: Map<string, Conversation>;
  private evaluations: Map<string, Evaluation>;

  constructor() {
    this.users = new Map();
    this.documents = new Map();
    this.conversations = new Map();
    this.evaluations = new Map();
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { 
      ...insertUser, 
      id,
      role: insertUser.role || "student"
    };
    this.users.set(id, user);
    return user;
  }

  async createDocument(insertDocument: InsertDocument): Promise<Document> {
    const id = randomUUID();
    const document: Document = {
      ...insertDocument,
      id,
      uploadedAt: new Date(),
      extractedText: insertDocument.extractedText || null,
      uploadedBy: insertDocument.uploadedBy || null
    };
    this.documents.set(id, document);
    return document;
  }

  async getDocument(id: string): Promise<Document | undefined> {
    return this.documents.get(id);
  }

  async getDocumentsByUser(userId: string): Promise<Document[]> {
    return Array.from(this.documents.values()).filter(
      (doc) => doc.uploadedBy === userId
    );
  }

  async updateDocumentText(id: string, extractedText: string): Promise<void> {
    const document = this.documents.get(id);
    if (document) {
      this.documents.set(id, { ...document, extractedText });
    }
  }

  async createConversation(insertConversation: InsertConversation): Promise<Conversation> {
    const id = randomUUID();
    const conversation: Conversation = {
      ...insertConversation,
      id,
      createdAt: new Date(),
      subject: insertConversation.subject || null,
      gradeLevel: insertConversation.gradeLevel || null,
      documentIds: insertConversation.documentIds || null,
      userId: insertConversation.userId || null
    };
    this.conversations.set(id, conversation);
    return conversation;
  }

  async getConversationsByUser(userId: string): Promise<Conversation[]> {
    return Array.from(this.conversations.values())
      .filter((conv) => conv.userId === userId)
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  }

  async getConversation(id: string): Promise<Conversation | undefined> {
    return this.conversations.get(id);
  }

  async createEvaluation(insertEvaluation: InsertEvaluation): Promise<Evaluation> {
    const id = randomUUID();
    const evaluation: Evaluation = {
      ...insertEvaluation,
      id,
      createdAt: new Date(),
      result: insertEvaluation.result || null,
      questionPaperId: insertEvaluation.questionPaperId || null,
      answerKeyId: insertEvaluation.answerKeyId || null,
      teacherId: insertEvaluation.teacherId || null
    };
    this.evaluations.set(id, evaluation);
    return evaluation;
  }

  async getEvaluationsByTeacher(teacherId: string): Promise<Evaluation[]> {
    return Array.from(this.evaluations.values())
      .filter((evaluation) => evaluation.teacherId === teacherId)
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  }

  async getEvaluation(id: string): Promise<Evaluation | undefined> {
    return this.evaluations.get(id);
  }
}

export const storage = new MemStorage();
