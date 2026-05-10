import { ClipboardList, Plus, BarChart2 } from 'lucide-react';

interface Props {
  accountId: number;
}

const MOCK_SURVEYS = [
  { id: 1, name: 'Post-Service Feedback', questions: 5, responses: 142, status: 'Active' },
  { id: 2, name: 'NPS Survey Q2', questions: 3, responses: 89, status: 'Active' },
  { id: 3, name: 'Onboarding Check-in', questions: 8, responses: 23, status: 'Draft' },
];

export default function AccountSurveys({ accountId }: Props) {
  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <ClipboardList className="w-6 h-6 text-indigo-600" />
          <h1 className="text-2xl font-semibold text-gray-900">Surveys</h1>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors">
          <Plus className="w-4 h-4" />
          New Survey
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="text-left text-xs font-medium text-gray-500 px-6 py-3">Survey Name</th>
              <th className="text-left text-xs font-medium text-gray-500 px-6 py-3">Questions</th>
              <th className="text-left text-xs font-medium text-gray-500 px-6 py-3">Responses</th>
              <th className="text-left text-xs font-medium text-gray-500 px-6 py-3">Status</th>
              <th className="text-left text-xs font-medium text-gray-500 px-6 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {MOCK_SURVEYS.map((survey) => (
              <tr key={survey.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-gray-400" />
                    <span className="text-sm font-medium text-gray-900">{survey.name}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-sm text-gray-600">{survey.questions}</td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-1.5">
                    <BarChart2 className="w-3.5 h-3.5 text-gray-400" />
                    <span className="text-sm text-gray-900">{survey.responses}</span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                    survey.status === 'Active'
                      ? 'bg-green-50 text-green-700'
                      : 'bg-gray-100 text-gray-600'
                  }`}>
                    {survey.status}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <button className="text-xs px-3 py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                      Edit
                    </button>
                    <button className="text-xs px-3 py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                      Results
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
