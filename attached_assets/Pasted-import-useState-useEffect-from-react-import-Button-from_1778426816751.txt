import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  Plus, Search, MoreHorizontal, Trash2, Edit3, Copy,
  BookOpen, Play, Users, Star, Clock, Video,
  FileText, Lock, Unlock, ChevronRight, Award,
  BarChart3, TrendingUp, Eye, Settings, Globe,
  CheckCircle2, PlayCircle, Image as ImageIcon, Layers,
} from "lucide-react";

interface CourseLesson {
  id: string;
  title: string;
  type: "video" | "text" | "quiz" | "download";
  duration?: number;
  isPublished: boolean;
  isFree: boolean;
}

interface CourseModule {
  id: string;
  title: string;
  lessons: CourseLesson[];
  isPublished: boolean;
}

interface Course {
  id: number;
  accountId: number;
  title: string;
  description: string;
  thumbnail?: string;
  status: "draft" | "published" | "archived";
  accessType: "free" | "paid" | "members_only";
  price?: number;
  modules: CourseModule[];
  enrolledCount: number;
  completionRate: number;
  rating: number;
  totalLessons: number;
  totalDuration: number;
  createdAt: string;
}

function mockCourses(accountId: number): Course[] {
  return [
    {
      id:1, accountId, title:"Ultimate Marketing Masterclass", description:"Learn to build a marketing engine from scratch",
      status:"published", accessType:"paid", price:297,
      modules:[
        {id:"m1",title:"Getting Started",isPublished:true,lessons:[
          {id:"l1",title:"Welcome & Overview",type:"video",duration:8,isPublished:true,isFree:true},
          {id:"l2",title:"Setting Your Goals",type:"video",duration:15,isPublished:true,isFree:false},
        ]},
        {id:"m2",title:"Building Your Funnel",isPublished:true,lessons:[
          {id:"l3",title:"Funnel Basics",type:"video",duration:22,isPublished:true,isFree:false},
          {id:"l4",title:"Copywriting Secrets",type:"text",isPublished:true,isFree:false},
        ]},
      ],
      enrolledCount:142, completionRate:68, rating:4.8, totalLessons:24, totalDuration:380, createdAt:"2025-01-01T00:00:00Z"
    },
    {
      id:2, accountId, title:"Social Media Mastery", description:"Grow your brand across all major platforms",
      status:"published", accessType:"free",
      modules:[
        {id:"m1",title:"Introduction",isPublished:true,lessons:[
          {id:"l1",title:"Course Overview",type:"video",duration:5,isPublished:true,isFree:true},
        ]},
      ],
      enrolledCount:89, completionRate:45, rating:4.5, totalLessons:12, totalDuration:180, createdAt:"2025-01-10T00:00:00Z"
    },
    {
      id:3, accountId, title:"Advanced Automation Workshop", description:"Build complex automations and workflows",
      status:"draft", accessType:"members_only",
      modules:[], enrolledCount:0, completionRate:0, rating:0, totalLessons:0, totalDuration:0, createdAt:"2025-01-20T00:00:00Z"
    },
  ];
}

function CourseLessonIcon({ type }: { type: CourseLesson["type"] }) {
  if (type==="video") return <PlayCircle className="w-3.5 h-3.5 text-blue-500" />;
  if (type==="text") return <FileText className="w-3.5 h-3.5 text-green-500" />;
  if (type==="quiz") return <CheckCircle2 className="w-3.5 h-3.5 text-violet-500" />;
  return <FileText className="w-3.5 h-3.5 text-orange-500" />;
}

function CourseCard({ course, onEdit, onDelete, onDuplicate }: {
  course: Course;
  onEdit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
}) {
  const stars = Math.round(course.rating);
  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden hover:shadow-md transition-all group">
      <div className="h-36 bg-gradient-to-br from-violet-500 to-blue-600 flex items-center justify-center relative">
        <BookOpen className="w-14 h-14 text-white/40" />
        <div className="absolute top-3 right-3 flex gap-2">
          <Badge className={cn("text-[10px] border",course.status==="published"?"bg-green-500/90 text-white border-green-400":course.status==="draft"?"bg-amber-500/90 text-white border-amber-400":"bg-gray-500/90 text-white border-gray-400")}>
            {course.status}
          </Badge>
          <Badge className={cn("text-[10px] border",course.accessType==="free"?"bg-blue-500/90 text-white border-blue-400":course.accessType==="paid"?"bg-green-500/90 text-white border-green-400":"bg-violet-500/90 text-white border-violet-400")}>
            {course.accessType==="paid" ? `$${course.price}` : course.accessType==="free" ? "Free" : "Members"}
          </Badge>
        </div>
        <div className="absolute top-3 left-3 opacity-0 group-hover:opacity-100 transition-opacity">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="icon" className="h-7 w-7 bg-white/90 hover:bg-white">
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={onEdit}><Edit3 className="w-4 h-4 mr-2"/>Edit Course</DropdownMenuItem>
              <DropdownMenuItem onClick={onDuplicate}><Copy className="w-4 h-4 mr-2"/>Duplicate</DropdownMenuItem>
              <DropdownMenuItem><Globe className="w-4 h-4 mr-2"/>View Public Page</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-red-600" onClick={onDelete}><Trash2 className="w-4 h-4 mr-2"/>Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="p-4">
        <h3 className="font-bold text-gray-900 line-clamp-1">{course.title}</h3>
        <p className="text-sm text-gray-500 mt-1 line-clamp-2">{course.description}</p>
        <div className="flex items-center gap-3 mt-3 text-xs text-gray-500">
          <span className="flex items-center gap-1"><Play className="w-3 h-3" />{course.totalLessons} lessons</span>
          <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{Math.floor(course.totalDuration/60)}h {course.totalDuration%60}m</span>
          {course.rating > 0 && (
            <span className="flex items-center gap-0.5 text-amber-500 font-medium">
              <Star className="w-3 h-3 fill-current" />{course.rating}
            </span>
          )}
        </div>
        <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
          <div className="flex items-center gap-1 text-sm text-gray-600">
            <Users className="w-4 h-4 text-blue-500" />
            <span className="font-semibold">{course.enrolledCount}</span>
            <span className="text-gray-400">enrolled</span>
          </div>
          {course.enrolledCount > 0 && (
            <div className="flex items-center gap-2">
              <div className="w-20 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-green-500 rounded-full" style={{width:`${course.completionRate}%`}} />
              </div>
              <span className="text-xs text-gray-500">{course.completionRate}%</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CourseEditor({ course, onClose, onSave }: {
  course: Course | null;
  onClose: () => void;
  onSave: (data: Partial<Course>) => void;
}) {
  const [title, setTitle] = useState(course?.title ?? "");
  const [description, setDescription] = useState(course?.description ?? "");
  const [accessType, setAccessType] = useState(course?.accessType ?? "free");
  const [price, setPrice] = useState(String(course?.price ?? 97));
  const [modules, setModules] = useState<CourseModule[]>(course?.modules ?? []);
  const [activeTab, setActiveTab] = useState("details");
  const { toast } = useToast();

  const addModule = () => {
    setModules(prev=>[...prev,{id:`m${Date.now()}`,title:"New Module",lessons:[],isPublished:false}]);
  };
  const addLesson = (moduleId: string) => {
    setModules(prev=>prev.map(m=>m.id===moduleId?{...m,lessons:[...m.lessons,{id:`l${Date.now()}`,title:"New Lesson",type:"video",isPublished:false,isFree:false}]}:m));
  };
  const updateModuleTitle = (id: string, title: string) => setModules(prev=>prev.map(m=>m.id===id?{...m,title}:m));
  const updateLessonTitle = (moduleId: string, lessonId: string, title: string) => {
    setModules(prev=>prev.map(m=>m.id===moduleId?{...m,lessons:m.lessons.map(l=>l.id===lessonId?{...l,title}:l)}:m));
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl h-[85vh] flex flex-col p-0">
        <DialogHeader className="px-6 py-4 border-b shrink-0">
          <DialogTitle>{course?"Edit Course":"Create Course"}</DialogTitle>
        </DialogHeader>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
          <TabsList className="mx-6 mt-4 shrink-0">
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="curriculum">Curriculum</TabsTrigger>
            <TabsTrigger value="pricing">Pricing & Access</TabsTrigger>
          </TabsList>
          <div className="flex-1 overflow-y-auto p-6">
            {activeTab==="details" && (
              <div className="space-y-4">
                <div>
                  <Label>Course Title</Label>
                  <Input className="mt-1" value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Ultimate Marketing Masterclass" />
                </div>
                <div>
                  <Label>Description</Label>
                  <Textarea className="mt-1 resize-none" rows={4} value={description} onChange={e=>setDescription(e.target.value)} placeholder="What will students learn?" />
                </div>
                <div>
                  <Label>Thumbnail</Label>
                  <div className="mt-1 border-2 border-dashed border-gray-200 rounded-xl p-8 text-center cursor-pointer hover:border-gray-300 transition-colors">
                    <ImageIcon className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                    <p className="text-sm text-gray-400">Click to upload thumbnail</p>
                    <p className="text-xs text-gray-300 mt-1">Recommended: 1280x720px</p>
                  </div>
                </div>
              </div>
            )}
            {activeTab==="curriculum" && (
              <div className="space-y-4">
                {modules.map((mod,mi)=>(
                  <div key={mod.id} className="border border-gray-200 rounded-xl overflow-hidden">
                    <div className="flex items-center gap-3 p-3 bg-gray-50 border-b border-gray-200">
                      <span className="text-xs font-bold text-gray-400 uppercase">Module {mi+1}</span>
                      <Input value={mod.title} onChange={e=>updateModuleTitle(mod.id,e.target.value)} className="h-7 text-sm flex-1 border-0 bg-transparent p-0 shadow-none focus-visible:ring-0" />
                      <button onClick={()=>setModules(prev=>prev.filter(m=>m.id!==mod.id))} className="text-gray-300 hover:text-red-500 transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="divide-y divide-gray-100">
                      {mod.lessons.map((lesson,li)=>(
                        <div key={lesson.id} className="flex items-center gap-2.5 px-3 py-2.5">
                          <CourseLessonIcon type={lesson.type} />
                          <Input value={lesson.title} onChange={e=>updateLessonTitle(mod.id,lesson.id,e.target.value)} className="h-7 text-sm flex-1 border-0 bg-transparent p-0 shadow-none focus-visible:ring-0" />
                          <Select value={lesson.type} onValueChange={type=>setModules(prev=>prev.map(m=>m.id===mod.id?{...m,lessons:m.lessons.map(l=>l.id===lesson.id?{...l,type:type as any}:l)}:m))}>
                            <SelectTrigger className="h-6 text-xs w-24 border-gray-200"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="video">Video</SelectItem>
                              <SelectItem value="text">Text</SelectItem>
                              <SelectItem value="quiz">Quiz</SelectItem>
                              <SelectItem value="download">Download</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      ))}
                    </div>
                    <div className="p-2 border-t border-gray-100">
                      <button onClick={()=>addLesson(mod.id)} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-700 py-1.5 px-2 rounded-lg hover:bg-gray-50 transition-colors w-full">
                        <Plus className="w-3.5 h-3.5" />Add lesson
                      </button>
                    </div>
                  </div>
                ))}
                <Button variant="outline" onClick={addModule} className="w-full border-dashed">
                  <Plus className="w-4 h-4 mr-2" />Add Module
                </Button>
              </div>
            )}
            {activeTab==="pricing" && (
              <div className="space-y-5">
                <div>
                  <Label>Access Type</Label>
                  <div className="grid grid-cols-3 gap-3 mt-2">
                    {[
                      {id:"free",label:"Free",desc:"Anyone can enroll",icon:Unlock},
                      {id:"paid",label:"Paid",desc:"One-time payment",icon:Award},
                      {id:"members_only",label:"Members Only",desc:"Membership required",icon:Lock},
                    ].map(opt=>(
                      <button key={opt.id} onClick={()=>setAccessType(opt.id as any)} className={cn("text-left p-4 rounded-xl border-2 transition-all",accessType===opt.id?"border-blue-500 bg-blue-50":"border-gray-200 hover:border-gray-300")}>
                        <opt.icon className={cn("w-5 h-5 mb-2",accessType===opt.id?"text-blue-600":"text-gray-400")} />
                        <div className="font-semibold text-sm">{opt.label}</div>
                        <div className="text-xs text-gray-500 mt-0.5">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
                {accessType==="paid" && (
                  <div>
                    <Label>Price (USD)</Label>
                    <div className="relative mt-1 w-40">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">$</span>
                      <Input className="pl-7" type="number" value={price} onChange={e=>setPrice(e.target.value)} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </Tabs>
        <div className="px-6 py-4 border-t flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={()=>onSave({title,description,accessType:accessType as any,price:accessType==="paid"?Number(price):undefined,modules})}>
            {course?"Save Changes":"Create Course"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AccountCourses({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState<Course|null|"new">(null);

  useEffect(()=>{
    setTimeout(()=>{ setCourses(mockCourses(accountId)); setLoading(false); },400);
  },[accountId]);

  const filtered = courses.filter(c=>!search || c.title.toLowerCase().includes(search.toLowerCase()));

  const handleSave = (data: Partial<Course>) => {
    if (editor && editor !== "new") {
      setCourses(prev=>prev.map(c=>c.id===(editor as Course).id?{...c,...data}:c));
      toast({title:"Course updated"});
    } else {
      const nc: Course = {id:Date.now(),accountId,enrolledCount:0,completionRate:0,rating:0,totalLessons:0,totalDuration:0,status:"draft",createdAt:new Date().toISOString(),...data as any};
      setCourses(prev=>[nc,...prev]);
      toast({title:"Course created"});
    }
    setEditor(null);
  };

  if (loading) {
    return <div className="p-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">{[...Array(3)].map((_,i)=><div key={i} className="h-64 bg-gray-100 rounded-2xl animate-pulse" />)}</div>;
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between px-6 py-4 border-b bg-white shrink-0">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Courses</h1>
          <p className="text-sm text-gray-500 mt-0.5">Create and sell online courses & training programs</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <Input className="pl-8 h-8 w-52 text-sm" placeholder="Search courses..." value={search} onChange={e=>setSearch(e.target.value)} />
          </div>
          <Button size="sm" onClick={()=>setEditor("new")} className="h-8">
            <Plus className="w-4 h-4 mr-1.5" />New Course
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-8 px-6 py-3 bg-gray-50 border-b text-sm shrink-0">
        <div><span className="text-gray-500">Courses: </span><span className="font-bold">{courses.length}</span></div>
        <div><span className="text-gray-500">Total Students: </span><span className="font-bold">{courses.reduce((s,c)=>s+c.enrolledCount,0)}</span></div>
        <div><span className="text-gray-500">Avg Completion: </span><span className="font-bold text-green-700">{courses.filter(c=>c.enrolledCount>0).length ? Math.round(courses.filter(c=>c.enrolledCount>0).reduce((s,c)=>s+c.completionRate,0)/courses.filter(c=>c.enrolledCount>0).length) : 0}%</span></div>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 gap-4 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center"><BookOpen className="w-8 h-8 text-gray-400" /></div>
            <div>
              <p className="font-semibold text-gray-700">No courses yet</p>
              <p className="text-sm text-gray-500 mt-1">Create your first course to start teaching</p>
            </div>
            <Button onClick={()=>setEditor("new")}><Plus className="w-4 h-4 mr-2" />Create Course</Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filtered.map(course=>(
              <CourseCard
                key={course.id}
                course={course}
                onEdit={()=>setEditor(course)}
                onDelete={()=>{ setCourses(prev=>prev.filter(c=>c.id!==course.id)); toast({title:"Course deleted"}); }}
                onDuplicate={()=>{ const dup={...course,id:Date.now(),title:`${course.title} (Copy)`,status:"draft" as const,enrolledCount:0}; setCourses(prev=>[dup,...prev]); toast({title:"Course duplicated"}); }}
              />
            ))}
          </div>
        )}
      </div>

      {editor !== null && (
        <CourseEditor
          course={editor==="new"?null:editor as Course}
          onClose={()=>setEditor(null)}
          onSave={handleSave}
        />
      )}
    </div>
  );
}