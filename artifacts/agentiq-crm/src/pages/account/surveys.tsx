import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  Plus, Search, MoreHorizontal, Trash2, Edit3, Copy,
  ClipboardList, BarChart3, Eye, Send, Star, ThumbsUp,
  CheckSquare, AlignLeft, List, Hash, Radio, ChevronRight,
  Users, TrendingUp, Download, ExternalLink, RefreshCw,
  Settings, Check, GripVertical,
} from "lucide-react";

type QuestionType = "text" | "textarea" | "radio" | "checkbox" | "rating" | "scale" | "dropdown";

interface SurveyQuestion {
  id: string;
  type: QuestionType;
  title: string;
  required: boolean;
  options?: string[];
  scaleMin?: number;
  scaleMax?: number;
}

interface SurveyResponse {
  id: string;
  contactName: string;
  submittedAt: string;
  answers: Record<string, any>;
}

interface Survey {
  id: number;
  accountId: number;
  name: string;
  description: string;
  status: "draft" | "active" | "closed";
  questions: SurveyQuestion[];
  responses: SurveyResponse[];
  submissions: number;
  completionRate: number;
  avgRating?: number;
  createdAt: string;
}

const QUESTION_TYPE_ICONS: Record<QuestionType, React.ElementType> = {
  text: AlignLeft, textarea: AlignLeft, radio: Radio, checkbox: CheckSquare,
  rating: Star, scale: Hash, dropdown: List,
};

const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  text:"Short Text", textarea:"Long Text", radio:"Multiple Choice", checkbox:"Checkboxes",
  rating:"Star Rating", scale:"Scale (1-10)", dropdown:"Dropdown",
};

function mockSurveys(accountId: number): Survey[] {
  return [
    {
      id:1, accountId, name:"Customer Satisfaction Survey", description:"Rate your recent experience with us",
      status:"active", submissions:47, completionRate:82, avgRating:4.6,
      questions:[
        {id:"q1",type:"rating",title:"How would you rate your overall experience?",required:true,scaleMax:5},
        {id:"q2",type:"radio",title:"How did you hear about us?",required:false,options:["Google","Referral","Social Media","Other"]},
        {id:"q3",type:"textarea",title:"Any additional comments?",required:false},
      ],
      responses:[
        {id:"r1",contactName:"John Smith",submittedAt:"2025-01-22T10:00:00Z",answers:{q1:5,q2:"Google",q3:"Excellent service!"}},
        {id:"r2",contactName:"Sarah Lee",submittedAt:"2025-01-21T14:00:00Z",answers:{q1:4,q2:"Referral",q3:"Very good"}},
      ],
      createdAt:"2025-01-01T00:00:00Z"
    },
    {
      id:2, accountId, name:"Post-Service Feedback", description:"Help us improve our service quality",
      status:"active", submissions:23, completionRate:91, avgRating:4.8,
      questions:[
        {id:"q1",type:"scale",title:"How likely are you to recommend us? (1-10)",required:true,scaleMin:1,scaleMax:10},
        {id:"q2",type:"checkbox",title:"Which services did you use?",required:false,options:["HVAC","Plumbing","Electrical","Landscaping"]},
      ],
      responses:[],
      createdAt:"2025-01-10T00:00:00Z"
    },
    {
      id:3, accountId, name:"New Client Onboarding Survey", description:"Help us understand your needs better",
      status:"draft", submissions:0, completionRate:0,
      questions:[{id:"q1",type:"text",title:"What is your main goal?",required:true}],
      responses:[],
      createdAt:"2025-01-20T00:00:00Z"
    },
  ];
}

function QuestionItem({ question, onUpdate, onDelete }: {
  question: SurveyQuestion;
  onUpdate: (q: SurveyQuestion) => void;
  onDelete: () => void;
}) {
  const Icon = QUESTION_TYPE_ICONS[question.type];
  const [editing, setEditing] = useState(false);

  return (
    <div className="border border-gray-200 rounded-xl p-4 bg-white hover:border-gray-300 transition-colors">
      <div className="flex items-start gap-3">
        <GripVertical className="w-4 h-4 text-gray-300 mt-1 cursor-grab shrink-0" />
        <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
          <Icon className="w-4 h-4 text-blue-600" />
        </div>
        <div className="flex-1 min-w-0">
          {editing ? (
            <Input
              value={question.title}
              onChange={e=>onUpdate({...question,title:e.target.value})}
              onBlur={()=>setEditing(false)}
              autoFocus
              className="font-medium text-sm"
            />
          ) : (
            <div className="font-medium text-sm text-gray-900 cursor-text" onClick={()=>setEditing(true)}>
              {question.title}
              {question.required && <span className="text-red-500 ml-0.5">*</span>}
            </div>
          )}
          <div className="text-xs text-gray-400 mt-0.5">{QUESTION_TYPE_LABELS[question.type]}</div>
          {(question.type==="radio"||question.type==="checkbox"||question.type==="dropdown") && question.options && (
            <div className="mt-2 space-y-1">
              {question.options.map((opt,i)=>(
                <div key={i} className="flex items-center gap-2">
                  {question.type==="radio"?<div className="w-3 h-3 rounded-full border border-gray-300"/>:<div className="w-3 h-3 rounded border border-gray-300"/>}
                  <span className="text-xs text-gray-500">{opt}</span>
                </div>
              ))}
            </div>
          )}
          {question.type==="rating" && (
            <div className="flex gap-1 mt-2">
              {[1,2,3,4,5].map(i=><Star key={i} className="w-4 h-4 text-amber-400 fill-current" />)}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-gray-400">Required</span>
            <Switch checked={question.required} onCheckedChange={v=>onUpdate({...question,required:v})} className="scale-75" />
          </div>
          <Button variant="ghost" size="icon" className="h-7 w-7 text-gray-400 hover:text-red-500" onClick={onDelete}>
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function SurveyEditor({ survey, onClose, onSave }: {
  survey: Survey | null;
  onClose: () => void;
  onSave: (data: Partial<Survey>) => void;
}) {
  const [name, setName] = useState(survey?.name ?? "");
  const [description, setDescription] = useState(survey?.description ?? "");
  const [questions, setQuestions] = useState<SurveyQuestion[]>(survey?.questions ?? []);
  const [activeTab, setActiveTab] = useState("build");

  const addQuestion = (type: QuestionType) => {
    const newQ: SurveyQuestion = {
      id:`q${Date.now()}`, type, title:"Untitled Question", required: false,
      ...(["radio","checkbox","dropdown"].includes(type) ? {options:["Option 1","Option 2","Option 3"]} : {}),
      ...(type==="scale" ? {scaleMin:1,scaleMax:10} : {}),
      ...(type==="rating" ? {scaleMax:5} : {}),
    };
    setQuestions(prev=>[...prev,newQ]);
  };

  const updateQuestion = (id: string, q: SurveyQuestion) => setQuestions(prev=>prev.map(old=>old.id===id?q:old));
  const deleteQuestion = (id: string) => setQuestions(prev=>prev.filter(q=>q.id!==id));

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent className="w-[720px] sm:max-w-none flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
          <SheetTitle>{survey?"Edit Survey":"Create Survey"}</SheetTitle>
        </SheetHeader>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
          <TabsList className="mx-6 mt-4 shrink-0">
            <TabsTrigger value="build">Build</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>
          <div className="flex-1 overflow-y-auto p-6">
            {activeTab==="build" && (
              <div className="space-y-4">
                <div className="space-y-3">
                  <div>
                    <Label>Survey Name</Label>
                    <Input className="mt-1" value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Customer Satisfaction Survey" />
                  </div>
                  <div>
                    <Label>Description (optional)</Label>
                    <Textarea className="mt-1 resize-none" rows={2} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Brief description shown to respondents" />
                  </div>
                </div>
                <div className="space-y-3">
                  {questions.map(q=>(
                    <QuestionItem key={q.id} question={q} onUpdate={updated=>updateQuestion(q.id,updated)} onDelete={()=>deleteQuestion(q.id)} />
                  ))}
                </div>
                <div className="border-2 border-dashed border-gray-200 rounded-xl p-4">
                  <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Add Question</div>
                  <div className="grid grid-cols-4 gap-2">
                    {(Object.keys(QUESTION_TYPE_ICONS) as QuestionType[]).map(type=>{
                      const Icon = QUESTION_TYPE_ICONS[type];
                      return (
                        <button key={type} onClick={()=>addQuestion(type)} className="flex flex-col items-center gap-1.5 p-3 rounded-xl border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-all text-center">
                          <Icon className="w-4 h-4 text-gray-500" />
                          <span className="text-xs text-gray-600 leading-tight">{QUESTION_TYPE_LABELS[type]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
            {activeTab==="settings" && (
              <div className="space-y-4 max-w-md">
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                  <div>
                    <div className="font-medium text-sm">Confirmation Message</div>
                    <div className="text-xs text-gray-400">Show after submission</div>
                  </div>
                  <Switch />
                </div>
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                  <div>
                    <div className="font-medium text-sm">Redirect on Submit</div>
                    <div className="text-xs text-gray-400">Redirect to custom URL</div>
                  </div>
                  <Switch />
                </div>
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                  <div>
                    <div className="font-medium text-sm">One Response Per Contact</div>
                    <div className="text-xs text-gray-400">Prevent duplicate submissions</div>
                  </div>
                  <Switch defaultChecked />
                </div>
              </div>
            )}
          </div>
        </Tabs>
        <div className="px-6 py-4 border-t flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={()=>onSave({name,description,questions})}>
            {survey?"Save Changes":"Create Survey"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function AccountSurveys({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState<Survey|null|"new">(null);
  const [viewResponses, setViewResponses] = useState<Survey|null>(null);

  useEffect(()=>{
    setTimeout(()=>{ setSurveys(mockSurveys(accountId)); setLoading(false); },400);
  },[accountId]);

  const filtered = surveys.filter(s=>!search||s.name.toLowerCase().includes(search.toLowerCase()));

  const handleSave = (data: Partial<Survey>) => {
    if (editor && editor!=="new") {
      setSurveys(prev=>prev.map(s=>s.id===(editor as Survey).id?{...s,...data}:s));
      toast({title:"Survey updated"});
    } else {
      const ns: Survey = {id:Date.now(),accountId,status:"draft",submissions:0,completionRate:0,responses:[],createdAt:new Date().toISOString(),...data as any};
      setSurveys(prev=>[ns,...prev]);
      toast({title:"Survey created"});
    }
    setEditor(null);
  };

  if (loading) {
    return <div className="p-8 space-y-4">{[...Array(3)].map((_,i)=><div key={i} className="h-28 bg-gray-100 rounded-2xl animate-pulse" />)}</div>;
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between px-6 py-4 border-b bg-white shrink-0">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Surveys</h1>
          <p className="text-sm text-gray-500 mt-0.5">Collect feedback and insights from your contacts</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <Input className="pl-8 h-8 w-52 text-sm" placeholder="Search surveys..." value={search} onChange={e=>setSearch(e.target.value)} />
          </div>
          <Button size="sm" onClick={()=>setEditor("new")} className="h-8">
            <Plus className="w-4 h-4 mr-1.5" />New Survey
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 gap-4 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center"><ClipboardList className="w-8 h-8 text-gray-400" /></div>
            <div>
              <p className="font-semibold text-gray-700">No surveys yet</p>
              <p className="text-sm text-gray-500 mt-1">Create your first survey to collect feedback</p>
            </div>
            <Button onClick={()=>setEditor("new")}><Plus className="w-4 h-4 mr-2" />Create Survey</Button>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map(survey=>(
              <div key={survey.id} className="bg-white border border-gray-200 rounded-2xl p-5 hover:shadow-sm transition-all">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                    <ClipboardList className="w-6 h-6 text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <h3 className="font-bold text-gray-900">{survey.name}</h3>
                      <Badge className={cn("text-[10px] border",survey.status==="active"?"bg-green-50 text-green-700 border-green-200":survey.status==="draft"?"bg-amber-50 text-amber-700 border-amber-200":"bg-gray-100 text-gray-500 border-gray-200")}>
                        {survey.status}
                      </Badge>
                    </div>
                    {survey.description && <p className="text-sm text-gray-500">{survey.description}</p>}
                    <div className="flex items-center gap-5 mt-3 text-sm">
                      <span className="text-gray-500">{survey.questions.length} questions</span>
                      <span className="flex items-center gap-1.5 text-gray-700 font-medium"><Users className="w-4 h-4 text-blue-500" />{survey.submissions} responses</span>
                      <span className="flex items-center gap-1.5 text-gray-700"><TrendingUp className="w-4 h-4 text-green-500" />{survey.completionRate}% completion</span>
                      {survey.avgRating && <span className="flex items-center gap-1 text-amber-600 font-medium"><Star className="w-3.5 h-3.5 fill-current" />{survey.avgRating.toFixed(1)} avg</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {survey.submissions > 0 && (
                      <Button variant="outline" size="sm" className="h-8 text-xs" onClick={()=>setViewResponses(survey)}>
                        <Eye className="w-3.5 h-3.5 mr-1.5" />Responses
                      </Button>
                    )}
                    <Button variant="outline" size="sm" className="h-8 text-xs" onClick={()=>setEditor(survey)}>
                      <Edit3 className="w-3.5 h-3.5 mr-1.5" />Edit
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="w-4 h-4"/></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem><Copy className="w-4 h-4 mr-2"/>Duplicate</DropdownMenuItem>
                        <DropdownMenuItem><ExternalLink className="w-4 h-4 mr-2"/>Share Link</DropdownMenuItem>
                        <DropdownMenuItem><Download className="w-4 h-4 mr-2"/>Export Responses</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-red-600" onClick={()=>{setSurveys(prev=>prev.filter(s=>s.id!==survey.id));toast({title:"Survey deleted"});}}>
                          <Trash2 className="w-4 h-4 mr-2"/>Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {editor !== null && <SurveyEditor survey={editor==="new"?null:editor as Survey} onClose={()=>setEditor(null)} onSave={handleSave} />}

      {viewResponses && (
        <Sheet open onOpenChange={()=>setViewResponses(null)}>
          <SheetContent className="w-[640px] sm:max-w-none flex flex-col p-0">
            <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0"><SheetTitle>Responses — {viewResponses.name}</SheetTitle></SheetHeader>
            <div className="space-y-3 max-h-96 overflow-y-auto py-2">
              {viewResponses.responses.length === 0 ? (
                <p className="text-center text-gray-400 py-8">No responses yet</p>
              ) : viewResponses.responses.map(r=>(
                <div key={r.id} className="border border-gray-200 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-sm text-gray-900">{r.contactName}</span>
                    <span className="text-xs text-gray-400">{new Date(r.submittedAt).toLocaleDateString()}</span>
                  </div>
                  {Object.entries(r.answers).map(([qId,answer])=>{
                    const q = viewResponses.questions.find(q=>q.id===qId);
                    return q ? (
                      <div key={qId} className="text-xs text-gray-600 mb-1">
                        <span className="font-medium text-gray-700">{q.title}: </span>
                        <span>{String(answer)}</span>
                      </div>
                    ) : null;
                  })}
                </div>
              ))}
            </div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}