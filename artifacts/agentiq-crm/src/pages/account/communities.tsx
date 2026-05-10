import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  Plus, Search, MoreHorizontal, Trash2, Edit3, Users, MessageCircle,
  Heart, Share2, Globe, Lock, Bell, Settings, TrendingUp,
  ChevronRight, Hash, Image as ImageIcon, ThumbsUp, Send,
  BookOpen, Calendar, Star, Award,
} from "lucide-react";

interface CommunityPost {
  id: string;
  authorName: string;
  authorAvatar?: string;
  content: string;
  likes: number;
  comments: number;
  createdAt: string;
  isPinned: boolean;
}

interface CommunityGroup {
  id: string;
  name: string;
  description: string;
  type: "general" | "announcements" | "resources";
  postsCount: number;
}

interface Community {
  id: number;
  accountId: number;
  name: string;
  description: string;
  coverImage?: string;
  accessType: "public" | "private" | "paid";
  price?: number;
  memberCount: number;
  postCount: number;
  groups: CommunityGroup[];
  recentPosts: CommunityPost[];
  createdAt: string;
}

function mockCommunities(accountId: number): Community[] {
  return [
    {
      id:1, accountId, name:"Marketing Insiders Club", description:"Exclusive community for our clients to share strategies and get support",
      accessType:"private", memberCount:87, postCount:342,
      groups:[
        {id:"g1",name:"General Discussion",description:"",type:"general",postsCount:180},
        {id:"g2",name:"Announcements",description:"",type:"announcements",postsCount:12},
        {id:"g3",name:"Resources & Tools",description:"",type:"resources",postsCount:55},
      ],
      recentPosts:[
        {id:"p1",authorName:"Sarah Johnson",content:"Just hit my first $10k month using the strategies from last week's training! 🎉",likes:24,comments:8,createdAt:"2025-01-22T10:00:00Z",isPinned:false},
        {id:"p2",authorName:"Mike Chen",content:"Has anyone tried integrating the CRM with Zapier for their email sequences?",likes:12,comments:15,createdAt:"2025-01-21T14:00:00Z",isPinned:false},
      ],
      createdAt:"2024-10-01T00:00:00Z"
    },
    {
      id:2, accountId, name:"HVAC Pro Network", description:"Support and training community for our service partners",
      accessType:"private", memberCount:34, postCount:89,
      groups:[{id:"g1",name:"General",description:"",type:"general",postsCount:89}],
      recentPosts:[],
      createdAt:"2025-01-01T00:00:00Z"
    },
  ];
}

function PostCard({ post }: { post: CommunityPost }) {
  const [liked, setLiked] = useState(false);
  const initials = post.authorName.split(" ").map(n=>n[0]).join("").toUpperCase().slice(0,2);
  const ago = (() => {
    const diff = Date.now()-new Date(post.createdAt).getTime();
    const h = Math.floor(diff/3600000);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h/24)}d ago`;
  })();

  return (
    <div className={cn("bg-white border border-gray-200 rounded-xl p-4 space-y-3",post.isPinned&&"border-blue-200 bg-blue-50/30")}>
      {post.isPinned && <div className="flex items-center gap-1 text-xs text-blue-600 font-medium"><Star className="w-3 h-3" />Pinned</div>}
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center text-white text-xs font-bold shrink-0">{initials}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm text-gray-900">{post.authorName}</span>
            <span className="text-xs text-gray-400">{ago}</span>
          </div>
          <p className="text-sm text-gray-700 mt-1 leading-relaxed">{post.content}</p>
        </div>
      </div>
      <div className="flex items-center gap-4 pl-12 text-sm text-gray-500">
        <button onClick={()=>setLiked(!liked)} className={cn("flex items-center gap-1.5 hover:text-blue-600 transition-colors",liked&&"text-blue-600")}>
          <ThumbsUp className={cn("w-4 h-4",liked&&"fill-current")} />
          <span>{post.likes+(liked?1:0)}</span>
        </button>
        <button className="flex items-center gap-1.5 hover:text-blue-600 transition-colors">
          <MessageCircle className="w-4 h-4" />
          <span>{post.comments}</span>
        </button>
        <button className="flex items-center gap-1.5 hover:text-blue-600 transition-colors ml-auto">
          <Share2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function CommunityDetail({ community, onClose }: { community: Community; onClose: () => void }) {
  const [newPost, setNewPost] = useState("");
  const [posts, setPosts] = useState(community.recentPosts);
  const [activeGroup, setActiveGroup] = useState(community.groups[0]?.id ?? "");
  const { toast } = useToast();

  const handlePost = () => {
    if (!newPost.trim()) return;
    const post: CommunityPost = {
      id:`p${Date.now()}`, authorName:"You", content:newPost, likes:0, comments:0,
      createdAt:new Date().toISOString(), isPinned:false
    };
    setPosts(prev=>[post,...prev]);
    setNewPost("");
    toast({title:"Post published"});
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent className="w-[720px] sm:max-w-none flex flex-col p-0">
        <div className="h-28 bg-gradient-to-r from-violet-600 to-blue-600 relative shrink-0">
          <button onClick={onClose} className="absolute top-3 right-3 w-7 h-7 rounded-full bg-black/20 flex items-center justify-center text-white hover:bg-black/40 transition-colors">✕</button>
          <div className="absolute -bottom-8 left-6 w-16 h-16 rounded-2xl bg-white border-4 border-white shadow-lg flex items-center justify-center">
            <Users className="w-8 h-8 text-violet-600" />
          </div>
        </div>
        <div className="pt-10 px-6 pb-3 shrink-0">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-900">{community.name}</h2>
              <p className="text-sm text-gray-500 mt-0.5">{community.description}</p>
            </div>
            <div className="flex items-center gap-3 text-sm text-gray-500">
              <span className="flex items-center gap-1"><Users className="w-4 h-4" />{community.memberCount} members</span>
              <span className="flex items-center gap-1"><MessageCircle className="w-4 h-4" />{community.postCount} posts</span>
            </div>
          </div>
        </div>
        <div className="flex flex-1 min-h-0 border-t border-gray-100">
          {/* Sidebar */}
          <div className="w-52 border-r border-gray-100 p-3 overflow-y-auto shrink-0">
            <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2 px-2">Groups</div>
            {community.groups.map(g=>(
              <button key={g.id} onClick={()=>setActiveGroup(g.id)} className={cn("w-full text-left flex items-center gap-2 px-2 py-2 rounded-lg text-sm transition-colors",activeGroup===g.id?"bg-blue-50 text-blue-700":"text-gray-600 hover:bg-gray-50")}>
                <Hash className="w-3.5 h-3.5 shrink-0" />
                <span className="flex-1 truncate">{g.name}</span>
                <span className="text-xs text-gray-400">{g.postsCount}</span>
              </button>
            ))}
          </div>
          {/* Feed */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* Compose */}
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-3">
              <Textarea className="bg-white resize-none text-sm border-0 shadow-none focus-visible:ring-0" rows={3} placeholder="Share something with the community..." value={newPost} onChange={e=>setNewPost(e.target.value)} />
              <div className="flex items-center justify-between mt-2">
                <div className="flex gap-2">
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-gray-400"><ImageIcon className="w-4 h-4" /></Button>
                </div>
                <Button size="sm" onClick={handlePost} disabled={!newPost.trim()} className="h-7">
                  <Send className="w-3.5 h-3.5 mr-1.5" />Post
                </Button>
              </div>
            </div>
            {posts.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">No posts yet. Be the first to post!</p>
              </div>
            ) : (
              posts.map(p=><PostCard key={p.id} post={p} />)
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function AccountCommunities({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [viewCommunity, setViewCommunity] = useState<Community|null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");

  useEffect(()=>{
    setTimeout(()=>{ setCommunities(mockCommunities(accountId)); setLoading(false); },400);
  },[accountId]);

  const filtered = communities.filter(c=>!search||c.name.toLowerCase().includes(search.toLowerCase()));

  const handleCreate = () => {
    if (!newName.trim()) { toast({title:"Name required",variant:"destructive"}); return; }
    const nc: Community = {
      id:Date.now(), accountId, name:newName, description:newDesc, accessType:"private",
      memberCount:0, postCount:0,
      groups:[{id:"g1",name:"General Discussion",description:"",type:"general",postsCount:0}],
      recentPosts:[], createdAt:new Date().toISOString()
    };
    setCommunities(prev=>[nc,...prev]);
    setShowCreate(false); setNewName(""); setNewDesc("");
    toast({title:"Community created"});
  };

  if (loading) {
    return <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-6">{[...Array(2)].map((_,i)=><div key={i} className="h-52 bg-gray-100 rounded-2xl animate-pulse" />)}</div>;
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between px-6 py-4 border-b bg-white shrink-0">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Communities</h1>
          <p className="text-sm text-gray-500 mt-0.5">Build and manage private communities for your clients</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <Input className="pl-8 h-8 w-52 text-sm" placeholder="Search communities..." value={search} onChange={e=>setSearch(e.target.value)} />
          </div>
          <Button size="sm" onClick={()=>setShowCreate(true)} className="h-8">
            <Plus className="w-4 h-4 mr-1.5" />New Community
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 gap-4 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center"><Users className="w-8 h-8 text-gray-400" /></div>
            <div>
              <p className="font-semibold text-gray-700">No communities yet</p>
              <p className="text-sm text-gray-500 mt-1">Create a community to connect with your clients</p>
            </div>
            <Button onClick={()=>setShowCreate(true)}><Plus className="w-4 h-4 mr-2" />Create Community</Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filtered.map(community=>(
              <div key={community.id} className="bg-white border border-gray-200 rounded-2xl overflow-hidden hover:shadow-md transition-all group cursor-pointer" onClick={()=>setViewCommunity(community)}>
                <div className="h-24 bg-gradient-to-r from-violet-600 to-blue-600 relative">
                  <div className="absolute -bottom-7 left-5 w-14 h-14 rounded-2xl bg-white border-4 border-white shadow-lg flex items-center justify-center">
                    <Users className="w-7 h-7 text-violet-600" />
                  </div>
                  <div className="absolute top-3 right-3">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={e=>e.stopPropagation()}>
                        <Button variant="secondary" size="icon" className="h-7 w-7 bg-white/90 hover:bg-white opacity-0 group-hover:opacity-100 transition-opacity">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={e=>{e.stopPropagation();setViewCommunity(community);}}>Open Community</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-red-600" onClick={e=>{e.stopPropagation();setCommunities(prev=>prev.filter(c=>c.id!==community.id));toast({title:"Community deleted"});}}>Delete</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
                <div className="pt-9 px-5 pb-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-gray-900">{community.name}</h3>
                      <p className="text-sm text-gray-500 mt-0.5 line-clamp-1">{community.description}</p>
                    </div>
                    <Badge className={cn("text-[10px] border shrink-0",community.accessType==="public"?"bg-green-50 text-green-700 border-green-200":"bg-gray-100 text-gray-600 border-gray-200")}>
                      {community.accessType}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
                    <span className="flex items-center gap-1.5"><Users className="w-4 h-4 text-blue-500" /><span className="font-semibold text-gray-800">{community.memberCount}</span> members</span>
                    <span className="flex items-center gap-1.5"><MessageCircle className="w-4 h-4 text-green-500" /><span className="font-semibold text-gray-800">{community.postCount}</span> posts</span>
                    <span className="flex items-center gap-1.5"><Hash className="w-4 h-4 text-violet-500" /><span className="font-semibold text-gray-800">{community.groups.length}</span> groups</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Sheet open={showCreate} onOpenChange={setShowCreate}>
        <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0"><SheetTitle>Create Community</SheetTitle></SheetHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Community Name</Label>
              <Input className="mt-1" value={newName} onChange={e=>setNewName(e.target.value)} placeholder="e.g. Marketing Insiders Club" autoFocus />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea className="mt-1 resize-none" rows={3} value={newDesc} onChange={e=>setNewDesc(e.target.value)} placeholder="What is this community about?" />
            </div>
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={()=>setShowCreate(false)}>Cancel</Button>
            <Button onClick={handleCreate}>Create Community</Button>
          </div>
        </SheetContent>
      </Sheet>

      {viewCommunity && <CommunityDetail community={viewCommunity} onClose={()=>setViewCommunity(null)} />}
    </div>
  );
}