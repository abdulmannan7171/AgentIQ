import { TrendingUp } from 'lucide-react';

interface Props {
  accountId: number;
}

export default function AccountOpportunities({ accountId }: Props) {
  return (
    <div className="p-6">
      <div className="flex items-center gap-3 mb-6">
        <TrendingUp className="w-6 h-6 text-indigo-600" />
        <h1 className="text-2xl font-semibold text-gray-900">Opportunities</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Open', value: '24', color: 'bg-blue-50 text-blue-700' },
          { label: 'Won', value: '8', color: 'bg-green-50 text-green-700' },
          { label: 'Lost', value: '3', color: 'bg-red-50 text-red-700' },
          { label: 'Total Value', value: '$48,200', color: 'bg-purple-50 text-purple-700' },
        ].map((stat) => (
          <div key={stat.label} className="bg-white rounded-xl border border-gray-200 p-4">
            <p className="text-sm text-gray-500 mb-1">{stat.label}</p>
            <p className={`text-2xl font-semibold px-2 py-0.5 rounded-md inline-block ${stat.color}`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-gray-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="font-medium text-gray-900">All Opportunities</h2>
          <button className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors">
            + New Opportunity
          </button>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {['New Lead', 'Qualified', 'Proposal Sent'].map((stage) => (
              <div key={stage} className="bg-gray-50 rounded-lg p-4">
                <p className="text-sm font-medium text-gray-600 mb-3">{stage}</p>
                {[1, 2].map((i) => (
                  <div
                    key={i}
                    className="bg-white rounded-lg border border-gray-200 p-3 mb-2 hover:shadow-sm transition-shadow cursor-pointer"
                  >
                    <p className="text-sm font-medium text-gray-900">
                      {stage === 'New Lead' ? 'ABC Corp' : stage === 'Qualified' ? 'XYZ Ltd' : 'Acme Inc'} #{i}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">$2,400 · John Smith</p>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
