import { Layers, Plus, Eye, MousePointer } from 'lucide-react';

interface Props {
  accountId: number;
}

const MOCK_FUNNELS = [
  { id: 1, name: 'Lead Magnet Funnel', steps: 3, views: 1240, optins: 87, convRate: '7.0%' },
  { id: 2, name: 'Webinar Registration', steps: 4, views: 834, optins: 210, convRate: '25.2%' },
  { id: 3, name: 'Free Trial Signup', steps: 2, views: 3100, optins: 430, convRate: '13.9%' },
];

export default function AccountFunnels({ accountId }: Props) {
  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Layers className="w-6 h-6 text-indigo-600" />
          <h1 className="text-2xl font-semibold text-gray-900">Funnels</h1>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors">
          <Plus className="w-4 h-4" />
          New Funnel
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {MOCK_FUNNELS.map((funnel) => (
          <div
            key={funnel.id}
            className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-sm transition-shadow"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium text-gray-900">{funnel.name}</h3>
                <p className="text-sm text-gray-500 mt-0.5">{funnel.steps} steps</p>
              </div>
              <div className="flex items-center gap-6">
                <div className="text-center">
                  <div className="flex items-center gap-1 text-gray-400 mb-0.5">
                    <Eye className="w-3.5 h-3.5" />
                    <span className="text-xs">Views</span>
                  </div>
                  <p className="text-sm font-semibold text-gray-900">{funnel.views.toLocaleString()}</p>
                </div>
                <div className="text-center">
                  <div className="flex items-center gap-1 text-gray-400 mb-0.5">
                    <MousePointer className="w-3.5 h-3.5" />
                    <span className="text-xs">Opt-ins</span>
                  </div>
                  <p className="text-sm font-semibold text-gray-900">{funnel.optins}</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-gray-400 mb-0.5">Conv. Rate</p>
                  <p className="text-sm font-semibold text-green-600">{funnel.convRate}</p>
                </div>
                <button className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                  Edit
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
