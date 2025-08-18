import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  HelpCircle, 
  Upload, 
  ClipboardCheck, 
  Wand2, 
  Search, 
  Play, 
  Copy, 
  Download, 
  Share,
  CloudUpload,
  X,
  FileText,
  FileImage
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import useFileUpload from "@/hooks/use-file-upload";

interface AIResponse {
  answer: string;
  subject?: string;
  gradeLevel?: string;
  keyPoints?: string[];
  followUpQuestions?: string[];
  conversationId?: string;
}

export default function TeacherInterface() {
  const [question, setQuestion] = useState("");
  const [subject, setSubject] = useState("");
  const [gradeLevel, setGradeLevel] = useState("");
  const [answerType, setAnswerType] = useState("objective");
  const [aiResponse, setAiResponse] = useState<AIResponse | null>(null);
  const [showResponse, setShowResponse] = useState(false);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { 
    files, 
    isDragging, 
    handleFileSelect, 
    handleDragEnter, 
    handleDragLeave, 
    handleDragOver, 
    handleDrop, 
    removeFile,
    uploadFiles,
    isUploading 
  } = useFileUpload();

  // Generate AI answer mutation
  const generateAnswerMutation = useMutation({
    mutationFn: async () => {
      if (!question.trim()) {
        throw new Error("Please enter a question");
      }
      
      const response = await apiRequest("POST", "/api/ask", {
        question: question.trim(),
        subject,
        gradeLevel,
      });
      
      return response.json() as Promise<AIResponse>;
    },
    onSuccess: (data) => {
      setAiResponse(data);
      setShowResponse(true);
      toast({
        title: "Success",
        description: "AI answer generated successfully!",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to generate answer",
        variant: "destructive",
      });
    },
  });

  // Analyze documents mutation
  const analyzeDocumentsMutation = useMutation({
    mutationFn: async (documentIds: string[]) => {
      const response = await apiRequest("POST", "/api/analyze", {
        documentIds,
        analysisType: "summary",
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Analysis Complete",
        description: "Documents analyzed successfully!",
      });
      console.log("Analysis result:", data);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to analyze documents",
        variant: "destructive",
      });
    },
  });

  const handleUploadAndAnalyze = async () => {
    try {
      const uploadedDocs = await uploadFiles();
      if (uploadedDocs.length > 0) {
        const documentIds = uploadedDocs.map(doc => doc.id);
        analyzeDocumentsMutation.mutate(documentIds);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to upload and analyze documents",
        variant: "destructive",
      });
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Copied",
        description: "Answer copied to clipboard!",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy to clipboard",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <div className="gradient-primary rounded-xl p-8 text-white" data-testid="teacher-welcome">
        <h2 className="text-3xl font-bold mb-2" data-testid="text-welcome-title">Welcome back, Teacher!</h2>
        <p className="text-blue-100 text-lg" data-testid="text-welcome-description">
          Create questions, upload materials, and evaluate student work with AI assistance.
        </p>
      </div>

      {/* Main Actions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Question Generation Section */}
        <Card className="surface shadow-sm border border-gray-200">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-6">
              <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                <HelpCircle className="text-primary text-lg" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900" data-testid="text-question-generation-title">
                Generate Questions & Answers
              </h3>
            </div>
            
            <div className="space-y-4">
              <div>
                <Label className="block text-sm font-medium text-gray-700 mb-2">
                  Enter your question or topic
                </Label>
                <Textarea 
                  className="w-full p-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary resize-none" 
                  rows={4} 
                  placeholder="Type your question here... (e.g., Explain photosynthesis for grade 8 students)"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  data-testid="textarea-question-input"
                />
              </div>
              
              <div className="flex items-center space-x-4">
                <Select value={gradeLevel} onValueChange={setGradeLevel}>
                  <SelectTrigger className="flex-1" data-testid="select-grade-level">
                    <SelectValue placeholder="Grade Level" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="elementary">Elementary (K-5)</SelectItem>
                    <SelectItem value="middle">Middle School (6-8)</SelectItem>
                    <SelectItem value="high">High School (9-12)</SelectItem>
                    <SelectItem value="college">College</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={subject} onValueChange={setSubject}>
                  <SelectTrigger className="flex-1" data-testid="select-subject">
                    <SelectValue placeholder="Subject" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mathematics">Mathematics</SelectItem>
                    <SelectItem value="science">Science</SelectItem>
                    <SelectItem value="english">English</SelectItem>
                    <SelectItem value="history">History</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <Button 
                className="w-full bg-primary text-white py-3 px-6 rounded-lg font-medium hover:bg-primary/90 transition-colors duration-200 flex items-center justify-center space-x-2" 
                onClick={() => generateAnswerMutation.mutate()}
                disabled={generateAnswerMutation.isPending}
                data-testid="button-generate-answer"
              >
                <Wand2 className="h-4 w-4" />
                <span>{generateAnswerMutation.isPending ? "Generating..." : "Generate AI Answer"}</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Document Upload Section */}
        <Card className="surface shadow-sm border border-gray-200">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-6">
              <div className="w-10 h-10 bg-secondary/10 rounded-lg flex items-center justify-center">
                <Upload className="text-secondary text-lg" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900" data-testid="text-document-upload-title">
                Upload & Analyze Documents
              </h3>
            </div>
            
            <div className="space-y-4">
              {/* File Upload Area */}
              <div 
                className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors duration-200 ${
                  isDragging ? "border-primary bg-primary/5" : "border-gray-300 hover:border-primary"
                }`}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                onClick={() => document.getElementById('file-upload')?.click()}
                data-testid="file-upload-area"
              >
                <CloudUpload className="text-4xl text-gray-400 mb-4 mx-auto" />
                <p className="text-gray-600 mb-2">
                  Drag and drop your files here, or <span className="text-primary font-medium">browse</span>
                </p>
                <p className="text-sm text-gray-500">Supports PDF, DOC, DOCX files up to 10MB</p>
                <input 
                  id="file-upload"
                  type="file" 
                  className="hidden" 
                  accept=".pdf,.doc,.docx" 
                  multiple
                  onChange={handleFileSelect}
                  data-testid="input-file-upload"
                />
              </div>
              
              {/* Uploaded Files Preview */}
              {files.length > 0 && (
                <div className="space-y-2">
                  {files.map((file, index) => (
                    <div key={index} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg" data-testid={`file-preview-${index}`}>
                      {file.type === "application/pdf" ? (
                        <FileText className="text-red-500" />
                      ) : (
                        <FileImage className="text-blue-500" />
                      )}
                      <span className="flex-1 text-sm text-gray-700">{file.name}</span>
                      <span className="text-xs text-gray-500">{(file.size / 1024 / 1024).toFixed(1)}MB</span>
                      <X 
                        className="text-gray-400 cursor-pointer hover:text-red-500 h-4 w-4" 
                        onClick={() => removeFile(index)}
                        data-testid={`button-remove-file-${index}`}
                      />
                    </div>
                  ))}
                </div>
              )}
              
              <Button 
                className="w-full bg-secondary text-white py-3 px-6 rounded-lg font-medium hover:bg-secondary/90 transition-colors duration-200 flex items-center justify-center space-x-2" 
                onClick={handleUploadAndAnalyze}
                disabled={files.length === 0 || isUploading || analyzeDocumentsMutation.isPending}
                data-testid="button-analyze-documents"
              >
                <Search className="h-4 w-4" />
                <span>
                  {isUploading || analyzeDocumentsMutation.isPending ? "Analyzing..." : "Analyze Documents"}
                </span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Answer Sheet Evaluation Section */}
      <Card className="surface shadow-sm border border-gray-200">
        <CardContent className="p-6">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-accent/10 rounded-lg flex items-center justify-center">
              <ClipboardCheck className="text-accent text-lg" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900" data-testid="text-evaluation-title">
              Answer Sheet Evaluation
            </h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h4 className="font-medium text-gray-900">Upload Question Paper</h4>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-accent transition-colors duration-200" data-testid="question-paper-upload">
                <FileText className="text-2xl text-gray-400 mb-2 mx-auto" />
                <p className="text-sm text-gray-600">Question Paper (PDF/DOC)</p>
              </div>
            </div>
            
            <div className="space-y-4">
              <h4 className="font-medium text-gray-900">Upload Answer Key</h4>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-accent transition-colors duration-200" data-testid="answer-key-upload">
                <FileText className="text-2xl text-gray-400 mb-2 mx-auto" />
                <p className="text-sm text-gray-600">Answer Key (PDF/DOC)</p>
              </div>
            </div>
          </div>
          
          <div className="mt-6 space-y-4">
            <RadioGroup value={answerType} onValueChange={setAnswerType} className="flex items-center space-x-4" data-testid="radio-group-answer-type">
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="objective" id="objective" />
                <Label htmlFor="objective" className="text-sm font-medium text-gray-700">Objective Questions</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="subjective" id="subjective" />
                <Label htmlFor="subjective" className="text-sm font-medium text-gray-700">Subjective Questions</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="mixed" id="mixed" />
                <Label htmlFor="mixed" className="text-sm font-medium text-gray-700">Mixed</Label>
              </div>
            </RadioGroup>
            
            <Button className="bg-accent text-white py-3 px-6 rounded-lg font-medium hover:bg-accent/90 transition-colors duration-200 flex items-center space-x-2" data-testid="button-start-evaluation">
              <Play className="h-4 w-4" />
              <span>Start Evaluation</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* AI Response Display */}
      {showResponse && aiResponse && (
        <Card className="surface shadow-sm border border-gray-200" data-testid="ai-response-section">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
                <Wand2 className="text-white text-sm" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900" data-testid="text-ai-response-title">AI Generated Answer</h3>
            </div>
            
            <div className="bg-gray-50 rounded-lg p-4 space-y-3">
              <div className="text-gray-800 leading-relaxed whitespace-pre-wrap" data-testid="text-ai-answer">
                {aiResponse.answer}
              </div>
              
              {aiResponse.keyPoints && aiResponse.keyPoints.length > 0 && (
                <div className="mt-4">
                  <h4 className="font-semibold text-gray-900 mb-2">Key Points:</h4>
                  <ul className="list-disc pl-5 space-y-1">
                    {aiResponse.keyPoints.map((point, index) => (
                      <li key={index} className="text-sm text-gray-700" data-testid={`key-point-${index}`}>
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              
              {aiResponse.followUpQuestions && aiResponse.followUpQuestions.length > 0 && (
                <div className="mt-4">
                  <h4 className="font-semibold text-gray-900 mb-2">Follow-up Questions:</h4>
                  <ul className="list-disc pl-5 space-y-1">
                    {aiResponse.followUpQuestions.map((question, index) => (
                      <li key={index} className="text-sm text-gray-700" data-testid={`followup-${index}`}>
                        {question}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            
            <div className="flex items-center space-x-4 mt-4">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => copyToClipboard(aiResponse.answer)}
                className="flex items-center space-x-2"
                data-testid="button-copy-answer"
              >
                <Copy className="h-4 w-4" />
                <span>Copy Answer</span>
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                className="flex items-center space-x-2"
                data-testid="button-download-answer"
              >
                <Download className="h-4 w-4" />
                <span>Download</span>
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                className="flex items-center space-x-2"
                data-testid="button-share-answer"
              >
                <Share className="h-4 w-4" />
                <span>Share</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}