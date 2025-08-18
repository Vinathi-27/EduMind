# Overview

EduAI is a comprehensive educational platform that leverages artificial intelligence to serve both teachers and students. The application provides two distinct interfaces: a teacher mode for creating educational content, managing documents, and evaluating student work, and a student mode for asking questions and receiving AI-powered educational assistance. The platform supports document upload and analysis, conversation management, and answer evaluation capabilities.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
The client is built with React using TypeScript and follows a modern component-based architecture. The UI leverages shadcn/ui components with Radix UI primitives for consistent, accessible design. The application uses Wouter for client-side routing and TanStack Query for state management and API interactions. Tailwind CSS provides utility-first styling with a custom design system using CSS variables for theming.

## Backend Architecture
The server implements a RESTful API using Express.js with TypeScript. The architecture follows a service-oriented pattern with clear separation between route handlers, business logic services, and storage layers. File uploads are handled through Multer middleware with validation for document types and size limits. The application uses an in-memory storage implementation (MemStorage) as the default data persistence layer.

## Database Schema
The application uses Drizzle ORM with PostgreSQL as the target database. The schema includes four main entities:
- **Users**: Manages user accounts with role-based access (teacher/student)
- **Documents**: Stores uploaded files with metadata and extracted text content
- **Conversations**: Records question-answer interactions between users and the AI
- **Evaluations**: Tracks teacher assessments of student work and answer keys

## AI Integration
The platform integrates with OpenAI's GPT-4o model for educational content generation. The AI service provides context-aware responses based on user questions, document content, and educational parameters like subject and grade level. The system supports document analysis and answer evaluation capabilities.

## Document Processing
A dedicated document processing service handles file uploads and text extraction. The system supports PDF and Microsoft Word documents, with size limits and type validation. Text extraction is performed using pdf-parse for PDFs and mammoth for Word documents.

## Authentication & Session Management
The application uses session-based authentication with connect-pg-simple for PostgreSQL session storage. User roles (teacher/student) determine available features and interface elements.

# External Dependencies

## Database
- **Neon Database**: Serverless PostgreSQL database provider
- **Drizzle ORM**: Type-safe database ORM with schema management
- **connect-pg-simple**: PostgreSQL session store for Express

## AI Services
- **OpenAI API**: GPT-4o model for educational content generation and document analysis

## Document Processing
- **pdf-parse**: PDF text extraction library
- **mammoth**: Microsoft Word document text extraction
- **multer**: File upload middleware for Express

## UI Components
- **Radix UI**: Accessible component primitives for React
- **shadcn/ui**: Pre-built component library based on Radix UI
- **Tailwind CSS**: Utility-first CSS framework
- **Lucide React**: Icon library for React components

## Development Tools
- **Vite**: Build tool and development server
- **TypeScript**: Type safety and development tooling
- **ESBuild**: Fast JavaScript bundler for production builds