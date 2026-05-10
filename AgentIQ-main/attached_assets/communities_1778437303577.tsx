import { Users, Plus, MessageSquare, Heart } from 'lucide-react';

interface Props {
  accountId: number;
}

const MOCK_GROUPS = [
  { id: 1, name: 'VIP Clients', members: 34, posts: 128, private: true },
  { id: 2, name: 'General Community', members: 210, posts: 543, private: false },
  { id: 3, name: 'Beta Testers', members: 12, posts: 67, private: true },
];

export default function AccountCommunities({ accountId }: Props) {
  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Users className="w-6 h-6 text-indigo-600" />
          <h1 className="text-2xl font-semibold text-gray-900">Communities</h1>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors">
          <Plus className="w-4 h-4" />
          New Group
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {MOCK_GROUPS.map((group) => (
          <div key={group.id} className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-sm transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center">
                <Users className="w-5 h-5 text-indigo-600" />
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full ${
                group.private ? 'bg-orange-50 text-orange-700' : 'bg-green-50 text-green-700'
              }`}>
                {group.private ? 'Private' : 'Public'}
              </span>
            </div>
            <h3 className="font-medium text-gray-900 mb-1">{group.name}</h3>
            <div className="flex items-center gap-4 text-xs text-gray-500 mt-3">
              <div className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                <span>{group.members} members</span>
              </div>
              <div className="flex items-center gap-1">
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{group.posts} posts</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
