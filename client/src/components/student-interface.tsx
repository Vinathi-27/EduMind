import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  HelpCircle, 
  Book, 
  Send, 
  Upload, 
  Bookmark, 
  Share, 
  ThumbsUp,
  Bot,
  User as UserIcon,
  X
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import useFileUpload from "@/hooks/use-file-upload";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";

interface Conversation {
  id: string;
  question: string;
  answer: string;
  subject?: string;
  gradeLevel?: string;
  createdAt: string;
}

interface AIResponse {
  answer: string;
  subject?: string;
  gradeLevel?: string;
  keyPoints?: string[];
  followUpQuestions?: string[];
  conversationId?: string;
}

export default function StudentInterface() {
  const [question, setQuestion] = useState("");
  const [subject, setSubject] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [lastAskedQuestion, setLastAskedQuestion] = useState("");
  const [currentConversation, setCurrentConversation] = useState<AIResponse | null>(null);
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [quiz, setQuiz] = useState<null | { questions: { id: string; question: string; options: string[]; correctIndex: number; difficulty: string; explanation?: string }[] }>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizDifficulty, setQuizDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [quizNumQuestions, setQuizNumQuestions] = useState<number>(5);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [uploadedDocumentIds, setUploadedDocumentIds] = useState<string[]>([]);
  const [webUrl, setWebUrl] = useState("");
  const [isProcessingWeb, setIsProcessingWeb] = useState(false);
  const [latestWebDocument, setLatestWebDocument] = useState<null | {
    id: string;
    originalName: string;
    size: string;
    extractedText: string;
    url: string;
    wordCount: number;
  }>(null);
  const [addContentTab, setAddContentTab] = useState<'file' | 'web'>('file');
  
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

  // Fetch recent conversations
  const { data: conversations = [] } = useQuery<Conversation[]>({
    queryKey: ["/api/conversations"],
  });

  // Ask question mutation
  const askQuestionMutation = useMutation({
    mutationFn: async () => {
      if (!question.trim()) {
        throw new Error("Please enter a question");
      }
      
      const response = await apiRequest("POST", "/api/ask", {
        question: question.trim(),
        subject,
        gradeLevel: difficulty,
        documentIds: uploadedDocumentIds,
      });
      
      return response.json() as Promise<AIResponse>;
    },
    onSuccess: (data) => {
      setCurrentConversation(data);
      setLastAskedQuestion(question);
      setQuestion("");
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      toast({
        title: "Success",
        description: uploadedDocumentIds.length > 0 
          ? "Your question has been answered using your uploaded documents!" 
          : "Your question has been answered!",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to get answer",
        variant: "destructive",
      });
    },
  });

  const handleNotesUpload = async () => {
    try {
      const uploadedDocs = await uploadFiles();
      if (uploadedDocs.length > 0) {
        toast({
          title: "Upload Complete",
          description: "Your notes have been uploaded successfully!",
        });

        const validDocuments = uploadedDocs.filter(doc => !doc.error);
        if (validDocuments.length > 0) {
          const documentIds = validDocuments.map(doc => doc.id);
          
          // Store document IDs for Q&A use
          setUploadedDocumentIds(documentIds);
          
          const res = await apiRequest("POST", "/api/analyze", {
            documentIds,
            analysisType: "summary",
          });
          const analysis = await res.json();
          setAnalysisResult(analysis);
        } else {
          toast({
            title: "No Valid Documents",
            description: "No documents could be processed for analysis. Please check your file format.",
            variant: "destructive",
          });
        }
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to upload notes",
        variant: "destructive",
      });
    }
  };

  const handleFollowUpQuestion = (followUpQuestion: string) => {
    setQuestion(followUpQuestion);
  };

  const handleWebLinkProcess = async () => {
    if (!webUrl.trim()) {
      toast({
        title: "Error",
        description: "Please enter a valid URL",
        variant: "destructive",
      });
      return;
    }

    setIsProcessingWeb(true);
    try {
      const response = await apiRequest("POST", "/api/process-web-link", {
        url: webUrl.trim(),
      });
      
      const result = await response.json();
      
      if (result.document) {
        // Add the web document to uploaded documents
        setUploadedDocumentIds(prev => [...prev, result.document.id]);
        setLatestWebDocument(result.document); // <-- Store latest web doc
        toast({
          title: "Success",
          description: `Web content extracted: ${result.document.originalName}`,
        });
        setWebUrl(""); // Clear the input
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to process web link",
        variant: "destructive",
      });
    } finally {
      setIsProcessingWeb(false);
    }
  };

  const handleGenerateQuiz = async () => {
    if (uploadedDocumentIds.length === 0 && !latestWebDocument) {
      toast({ title: "Add Content", description: "Upload notes or add a web link first.", variant: "destructive" });
      return;
    }
    setIsGeneratingQuiz(true);
    try {
      const documentIds = uploadedDocumentIds;
      const res = await apiRequest("POST", "/api/generate-quiz", {
        documentIds,
        numQuestions: quizNumQuestions,
        difficulty: quizDifficulty,
      });
      const data = await res.json();
      setQuiz(data);
      setQuizAnswers({});
      toast({ title: "Quiz Ready", description: "Your custom quiz has been generated." });
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to generate quiz", variant: "destructive" });
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Copied", description: "Answer copied to clipboard!" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to copy to clipboard", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <div className="gradient-secondary rounded-xl p-8 text-white" data-testid="student-welcome">
        <h2 className="text-3xl font-bold mb-2" data-testid="text-welcome-title">Welcome, Student!</h2>
        <p className="text-green-100 text-lg" data-testid="text-welcome-description">
          Ask questions, upload your notes, and get instant AI-powered help with your studies.
        </p>
      </div>

      {/* Main Learning Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Question Input Section */}
        <div className="lg:col-span-2">
          <Card className="surface shadow-sm border border-gray-200">
            <CardContent className="p-6">
              <div className="flex items-center space-x-3 mb-6">
                <div className="w-10 h-10 bg-secondary/10 rounded-lg flex items-center justify-center">
                  <HelpCircle className="text-secondary text-lg" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900" data-testid="text-ask-question-title">Ask a Question</h3>
              </div>
              
              <div className="space-y-4">
                <div>
                  <Textarea 
                    className="w-full p-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-secondary focus:border-secondary resize-none" 
                    rows={4} 
                    placeholder="What would you like to learn about? Be specific with your questions for better answers..."
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    data-testid="textarea-student-question"
                  />
                </div>
                
                <div className="flex items-center space-x-4">
                  <Select value={subject} onValueChange={setSubject}>
                    <SelectTrigger className="flex-1" data-testid="select-subject-area">
                      <SelectValue placeholder="Subject Area" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mathematics">Mathematics</SelectItem>
                      <SelectItem value="science">Science</SelectItem>
                      <SelectItem value="english">English</SelectItem>
                      <SelectItem value="history">History</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={difficulty} onValueChange={setDifficulty}>
                    <SelectTrigger className="flex-1" data-testid="select-difficulty">
                      <SelectValue placeholder="Difficulty Level" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner">Beginner</SelectItem>
                      <SelectItem value="intermediate">Intermediate</SelectItem>
                      <SelectItem value="advanced">Advanced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <Button 
                  className="w-full bg-secondary text-white py-3 px-6 rounded-lg font-medium hover:bg-secondary/90 transition-colors duration-200 flex items-center justify-center space-x-2" 
                  onClick={() => askQuestionMutation.mutate()}
                  disabled={askQuestionMutation.isPending}
                  data-testid="button-ask-ai"
                >
                  <Send className="h-4 w-4" />
                  <span>{askQuestionMutation.isPending ? "Asking..." : "Ask AI Assistant"}</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions Sidebar */}
        <div className="space-y-6">
          {/* Add Content Card with Tabs */}
          <Card className="surface shadow-sm border border-gray-200">
            <CardContent className="p-6">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Book className="text-blue-600 text-sm" />
                </div>
                <h4 className="font-semibold text-gray-900">Add Content</h4>
              </div>
              <Tabs value={addContentTab} onValueChange={(v) => setAddContentTab(v as 'file' | 'web')} className="w-full">
                <TabsList className="mb-4">
                  <TabsTrigger value="file">Upload File</TabsTrigger>
                  <TabsTrigger value="web">Add Web Link</TabsTrigger>
                </TabsList>
                <TabsContent value="file">
                  {/* File Upload UI (moved from Study Notes Upload) */}
                  <div
                    className={`border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors duration-200 ${
                      isDragging ? "border-secondary bg-secondary/5" : "border-gray-300 hover:border-secondary"
                    }`}
                    onDragEnter={handleDragEnter}
                    onDragLeave={handleDragLeave}
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                    onClick={() => document.getElementById('notes-upload')?.click()}
                    data-testid="notes-upload-area"
                  >
                    <Upload className="text-2xl text-gray-400 mb-2 mx-auto" />
                    <p className="text-xs text-gray-600">Upload notes (PDF/DOCX)</p>
                    <input
                      id="notes-upload"
                      type="file"
                      className="hidden"
                      accept=".pdf,.docx"
                      multiple
                      onChange={handleFileSelect}
                      data-testid="input-notes-upload"
                    />
                  </div>
                  {files.length > 0 && (
                    <div className="space-y-2 mt-3">
                      {files.map((file, index) => (
                        <div key={index} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                          <Book className="text-blue-500" />
                          <span className="flex-1 text-sm text-gray-700">{file.name}</span>
                          <span className="text-xs text-gray-500">{(file.size / 1024 / 1024).toFixed(1)}MB</span>
                          <X
                            className="text-gray-400 cursor-pointer hover:text-red-500 h-4 w-4"
                            onClick={() => removeFile(index)}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                  <Button
                    className="w-full mt-3 bg-blue-600 text-white py-2 px-4 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors duration-200"
                    onClick={handleNotesUpload}
                    disabled={files.length === 0 || isUploading}
                    data-testid="button-analyze-notes"
                  >
                    {isUploading ? "Uploading..." : "Analyze Notes"}
                  </Button>
                  {isUploading && (
                    <div className="text-center py-2">
                      <div className="text-sm text-blue-600">Processing notes...</div>
                    </div>
                  )}
                </TabsContent>
                <TabsContent value="web">
                  {/* Web Link UI (moved from Add Web Content) */}
                  <div className="space-y-3">
                    <div>
                      <input
                        type="url"
                        placeholder="Enter article or website URL..."
                        value={webUrl}
                        onChange={(e) => setWebUrl(e.target.value)}
                        className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                      />
                    </div>
                    <Button
                      className="w-full bg-green-600 text-white py-2 px-4 rounded-lg text-sm font-medium hover:bg-green-700 transition-colors duration-200"
                      onClick={handleWebLinkProcess}
                      disabled={!webUrl.trim() || isProcessingWeb}
                    >
                      {isProcessingWeb ? "Processing..." : "Extract Web Content"}
                    </Button>
                    {isProcessingWeb && (
                      <div className="text-center py-2">
                        <div className="text-sm text-green-600">Extracting content from web page...</div>
                      </div>
                    )}
                    {/* Web Content Preview */}
                    {latestWebDocument && (
                      <div className="mt-4 p-4 border border-green-200 rounded-lg bg-green-50">
                        <div className="flex items-center mb-2">
                          <Book className="text-green-600 mr-2" />
                          <span className="font-semibold text-green-900">{latestWebDocument.originalName}</span>
                        </div>
                        <div className="text-xs text-gray-500 mb-2">
                          {latestWebDocument.url && (
                            <a href={latestWebDocument.url} target="_blank" rel="noopener noreferrer" className="underline">
                              Source
                            </a>
                          )}
                          {latestWebDocument.wordCount && (
                            <span className="ml-2">{latestWebDocument.wordCount} words</span>
                          )}
                        </div>
                        <div
                          className="text-sm text-gray-800 whitespace-pre-line"
                          style={{ maxHeight: 300, overflowY: "auto" }}
                        >
                          {latestWebDocument.extractedText.slice(0, 1200)}
                          {latestWebDocument.extractedText.length > 1200 ? "..." : ""}
                        </div>
                      </div>
                    )}
                  </div>
                </TabsContent>
              </Tabs>
              {/* Quiz Generator */}
              <div className="mt-6 p-4 border border-purple-200 rounded-lg bg-purple-50">
                <h4 className="font-semibold text-purple-900 mb-3">Custom Quiz Generation</h4>
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <Label className="block text-sm font-medium text-gray-700 mb-2">Difficulty</Label>
                    <RadioGroup value={quizDifficulty} onValueChange={(v) => setQuizDifficulty(v as 'easy' | 'medium' | 'hard')} className="flex space-x-4">
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem id="qz-easy" value="easy" />
                        <Label htmlFor="qz-easy">Easy</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem id="qz-medium" value="medium" />
                        <Label htmlFor="qz-medium">Medium</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem id="qz-hard" value="hard" />
                        <Label htmlFor="qz-hard">Hard</Label>
                      </div>
                    </RadioGroup>
                  </div>
                  <div>
                    <Label className="block text-sm font-medium text-gray-700 mb-2">Number of Questions</Label>
                    <select
                      className="w-full p-2 border border-gray-300 rounded-md"
                      value={quizNumQuestions}
                      onChange={(e) => setQuizNumQuestions(parseInt(e.target.value, 10))}
                    >
                      {[3,5,7,10].map(n => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </div>
                  <Button
                    className="w-full bg-purple-600 text-white py-2 px-4 rounded-lg text-sm font-medium hover:bg-purple-700 transition-colors duration-200"
                    onClick={handleGenerateQuiz}
                    disabled={isGeneratingQuiz}
                    data-testid="button-generate-quiz"
                  >
                    {isGeneratingQuiz ? "Generating Quiz..." : "Generate Quiz from My Notes"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Recent Questions */}
          <Card className="surface shadow-sm border border-gray-200">
            <CardContent className="p-6">
              <h4 className="font-semibold text-gray-900 mb-4" data-testid="text-recent-questions">Recent Questions</h4>
              <div className="space-y-3">
                {conversations.slice(0, 3).map((conversation, index) => (
                  <div 
                    key={conversation.id} 
                    className="p-3 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors duration-200"
                    onClick={() => setQuestion(conversation.question)}
                    data-testid={`recent-question-${index}`}
                  >
                    <p className="text-sm text-gray-700 line-clamp-2">{conversation.question}</p>
                    <span className="text-xs text-gray-500">
                      {new Date(conversation.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
                
                {conversations.length === 0 && (
                  <div className="text-center py-4">
                    <p className="text-sm text-gray-500" data-testid="text-no-questions">No recent questions</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* AI Response Section */}
      {currentConversation && (
        <Card className="surface shadow-sm border border-gray-200" data-testid="ai-conversation">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-secondary rounded-full flex items-center justify-center">
                  <Bot className="text-white text-lg" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900" data-testid="text-ai-assistant-title">AI Learning Assistant</h3>
              </div>
              <div className="flex items-center space-x-2">
                {currentConversation.subject && (
                  <span className="px-3 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded-full">
                    {currentConversation.subject}
                  </span>
                )}
                {currentConversation.gradeLevel && (
                  <span className="px-3 py-1 bg-purple-100 text-purple-800 text-xs font-medium rounded-full">
                    {currentConversation.gradeLevel}
                  </span>
                )}
              </div>
            </div>
            
            {/* Chat-like Interface */}
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {/* Student Question */}
              <div className="flex justify-end">
                <div className="bg-secondary text-white p-4 rounded-lg max-w-md" data-testid="student-question-bubble">
                  <p className="text-sm">{lastAskedQuestion}</p>
                </div>
              </div>
              
              {/* AI Response */}
              <div className="flex justify-start">
                <div className="bg-white border border-gray-200 p-4 rounded-lg max-w-2xl">
                  <div className="prose prose-gray max-w-none">
                    <div className="text-gray-800 leading-relaxed text-sm" data-testid="ai-response-text">
                      {currentConversation.answer.split('\n').map((paragraph, index) => (
                        <p key={index} className="mb-3 last:mb-0">{paragraph}</p>
                      ))}
                    </div>
                  </div>
                  
                  {currentConversation.keyPoints && currentConversation.keyPoints.length > 0 && (
                    <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
                      <h4 className="font-semibold text-blue-900 mb-2">Key Points</h4>
                      <ul className="list-disc pl-5 text-sm text-blue-800 space-y-1">
                        {currentConversation.keyPoints.map((point, index) => (
                          <li key={index} data-testid={`key-point-${index}`}>{point}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
              
              {/* Follow-up Suggestions */}
              {currentConversation.followUpQuestions && currentConversation.followUpQuestions.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4">
                  {currentConversation.followUpQuestions.map((followUp, index) => (
                    <Button
                      key={index}
                      variant="outline"
                      size="sm"
                      onClick={() => handleFollowUpQuestion(followUp)}
                      className="text-xs bg-gray-100 text-gray-700 px-3 py-2 rounded-full hover:bg-gray-200 transition-colors duration-200"
                      data-testid={`followup-question-${index}`}
                    >
                      {followUp}
                    </Button>
                  ))}
                </div>
              )}
            </div>
            
            {/* Action Buttons */}
            <div className="flex items-center space-x-4 mt-6 pt-4 border-t border-gray-200">
              <Button 
                variant="ghost" 
                size="sm"
                className="flex items-center space-x-2 text-secondary hover:text-secondary/80"
                data-testid="button-save-answer"
              >
                <Bookmark className="h-4 w-4" />
                <span>Save Answer</span>
              </Button>
              <Button 
                variant="ghost" 
                size="sm"
                className="flex items-center space-x-2 text-secondary hover:text-secondary/80"
                data-testid="button-share-answer"
              >
                <Share className="h-4 w-4" />
                <span>Share</span>
              </Button>
              <Button 
                variant="ghost" 
                size="sm"
                className="flex items-center space-x-2 text-secondary hover:text-secondary/80"
                data-testid="button-helpful"
              >
                <ThumbsUp className="h-4 w-4" />
                <span>Helpful</span>
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                className="flex items-center space-x-2"
                onClick={() => copyToClipboard(currentConversation.answer)}
                data-testid="button-copy-answer"
              >
                <Share className="h-4 w-4 rotate-90" />
                <span>Copy</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Analysis Result Section */}
      {analysisResult && (
        <Card className="surface shadow-sm border border-gray-200" data-testid="student-analysis-result">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                <Book className="text-white text-sm" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900">Notes Summary</h3>
            </div>
            {analysisResult.summary && (
              <div className="bg-blue-50 rounded-lg p-4 border border-blue-200 mb-4">
                <h4 className="font-semibold text-blue-900 mb-2">Summary</h4>
                <p className="text-blue-800 text-sm leading-relaxed">{analysisResult.summary}</p>
              </div>
            )}
            {analysisResult.mainTopics && analysisResult.mainTopics.length > 0 && (
              <div className="bg-purple-50 rounded-lg p-4 border border-purple-200 mb-4">
                <h4 className="font-semibold text-purple-900 mb-2">Main Topics</h4>
                <ul className="list-disc pl-5 text-sm text-purple-800">
                  {analysisResult.mainTopics.map((topic: string, idx: number) => (
                    <li key={idx}>{topic}</li>
                  ))}
                </ul>
              </div>
            )}
            {analysisResult.keyTerms && analysisResult.keyTerms.length > 0 && (
              <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
                <h4 className="font-semibold text-orange-900 mb-2">Key Terms</h4>
                <div className="flex flex-wrap gap-2">
                  {analysisResult.keyTerms.map((term: string, idx: number) => (
                    <span key={idx} className="px-3 py-1 bg-orange-100 text-orange-800 text-xs font-medium rounded-full">
                      {term}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Quiz Section */}
      {quiz && (
        <Card className="surface shadow-sm border border-gray-200" data-testid="student-quiz">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-purple-600 rounded-full flex items-center justify-center">
                <Book className="text-white text-sm" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900">Your Custom Quiz</h3>
            </div>
            <div className="space-y-5">
              {quiz.questions.map((q, idx) => (
                <div key={q.id || idx} className="p-4 border border-gray-200 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold">Q{idx + 1}. {q.question}</span>
                    <span className="text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-700">{q.difficulty}</span>
                  </div>
                  <RadioGroup
                    value={quizAnswers[q.id] !== undefined ? String(quizAnswers[q.id]) : undefined}
                    onValueChange={(v) => setQuizAnswers(prev => ({ ...prev, [q.id]: parseInt(v, 10) }))}
                    className="space-y-2"
                  >
                    {q.options.map((opt, oi) => (
                      <div key={oi} className="flex items-center space-x-2">
                        <RadioGroupItem id={`${q.id}-${oi}`} value={String(oi)} />
                        <Label htmlFor={`${q.id}-${oi}`} className="text-sm">{opt}</Label>
                      </div>
                    ))}
                  </RadioGroup>
                  {quizAnswers[q.id] !== undefined && (
                    <div className={`mt-3 text-sm ${quizAnswers[q.id] === q.correctIndex ? 'text-green-700' : 'text-red-700'}`}>
                      {quizAnswers[q.id] === q.correctIndex ? 'Correct!' : `Incorrect. Correct answer: ${q.options[q.correctIndex]}`}
                      {q.explanation && (
                        <div className="mt-1 text-gray-700">Explanation: {q.explanation}</div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}