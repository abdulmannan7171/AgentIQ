import { BookOpen, Plus, Users, PlayCircle } from 'lucide-react';

interface Props {
  accountId: number;
}

const MOCK_COURSES = [
  { id: 1, name: 'HVAC Fundamentals', lessons: 12, enrolled: 48, completed: 31, status: 'Published' },
  { id: 2, name: 'Advanced Diagnosis', lessons: 8, enrolled: 22, completed: 9, status: 'Published' },
  { id: 3, name: 'Customer Service Pro', lessons: 6, enrolled: 0, completed: 0, status: 'Draft' },
];

export default function AccountCourses({ accountId }: Props) {
  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <BookOpen className="w-6 h-6 text-indigo-600" />
          <h1 className="text-2xl font-semibold text-gray-900">Courses</h1>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors">
          <Plus className="w-4 h-4" />
          New Course
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {MOCK_COURSES.map((course) => (
          <div key={course.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-sm transition-shadow">
            <div className="h-32 bg-gradient-to-br from-indigo-50 to-purple-50 flex items-center justify-center">
              <PlayCircle className="w-10 h-10 text-indigo-300" />
            </div>
            <div className="p-4">
              <div className="flex items-start justify-between mb-2">
                <h3 className="font-medium text-gray-900">{course.name}</h3>
                <span className={`text-xs px-2 py-0.5 rounded-full ${
                  course.status === 'Published'
                    ? 'bg-green-50 text-green-700'
                    : 'bg-gray-100 text-gray-600'
                }`}>
                  {course.status}
                </span>
              </div>
              <p className="text-xs text-gray-500 mb-3">{course.lessons} lessons</p>
              <div className="flex items-center gap-4 text-xs text-gray-500">
                <div className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  <span>{course.enrolled} enrolled</span>
                </div>
                <div>
                  <span>{course.completed} completed</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
