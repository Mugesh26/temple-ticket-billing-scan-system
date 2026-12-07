import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from 'recharts';
import { 
  Download, 
  Filter, 
  IndianRupee, 
  Receipt, 
  Ticket, 
  UserCheck, 
  Calendar 
} from 'lucide-react';

export default function Reports() {
  const { t, i18n } = useTranslation();
  const { token } = useAuth();

  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);

  const [dailyData, setDailyData] = useState(null);
  const [soldVsEntered, setSoldVsEntered] = useState([]);
  const [staffData, setStaffData] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchReportData();
  }, [token]);

  const fetchReportData = async () => {
    setLoading(true);
    try {
      const q = `from=${fromDate}&to=${toDate}`;
      const [resDaily, resSve, resStaff] = await Promise.all([
        fetch(`/api/reports/daily?${q}`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`/api/reports/sold-vs-entered?${q}`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`/api/reports/by-staff?${q}`, { headers: { Authorization: `Bearer ${token}` } })
      ]);

      if (resDaily.ok) {
        const d = await resDaily.json();
        setDailyData(d.data);
      }
      if (resSve.ok) {
        const d = await resSve.json();
        setSoldVsEntered(d.data || []);
      }
      if (resStaff.ok) {
        const d = await resStaff.json();
        setStaffData(d.data || []);
      }
    } catch (err) {
      console.error('Error fetching reports:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleExportCsv = (type = 'sold-vs-entered') => {
    const url = `/api/reports/export-csv?type=${type}&from=${fromDate}&to=${toDate}`;
    // Fetch with auth header and trigger browser download
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.blob())
      .then(blob => {
        const link = document.createElement('a');
        link.href = window.URL.createObjectURL(blob);
        link.download = `temple-report-${type}-${fromDate}-to-${toDate}.csv`;
        link.click();
      });
  };

  const summary = dailyData?.summary || {};
  const isTamil = i18n.language.startsWith('ta');

  // Chart data formatting
  const chartData = soldVsEntered.map(item => ({
    name: isTamil ? item.name_ta : item.name_en,
    Sold: parseInt(item.sold_count, 10),
    Entered: parseInt(item.entered_count, 10),
    Pending: parseInt(item.pending_count, 10)
  }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 select-none space-y-6">
      
      {/* Date Filter & Export Header */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-temple-maroon">{t('reports.title')}</h2>
          <p className="text-xs text-gray-500">{t('reports.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center space-x-1 text-xs text-gray-600">
            <span>{t('reports.date_from')}:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2 py-1.5 border rounded-lg text-xs"
            />
          </div>

          <div className="flex items-center space-x-1 text-xs text-gray-600">
            <span>{t('reports.date_to')}:</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2 py-1.5 border rounded-lg text-xs"
            />
          </div>

          <button
            onClick={fetchReportData}
            className="px-3 py-1.5 bg-temple-maroon hover:bg-temple-maroon-dark text-white rounded-lg text-xs font-bold transition flex items-center space-x-1"
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{t('reports.filter')}</span>
          </button>

          <button
            onClick={() => handleExportCsv('sold-vs-entered')}
            className="px-3 py-1.5 bg-green-700 hover:bg-green-800 text-white rounded-lg text-xs font-bold transition flex items-center space-x-1 shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('reports.export_csv')}</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
          <div className="flex items-center space-x-2 text-gray-500 text-xs">
            <IndianRupee className="w-4 h-4 text-temple-saffron" />
            <span>{t('reports.total_revenue')}</span>
          </div>
          <div className="mt-2 text-2xl font-black text-gray-900">
            ₹ {parseFloat(summary.total_revenue || 0).toFixed(2)}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">
            Cash: ₹{summary.cash_revenue || 0} • UPI: ₹{summary.upi_revenue || 0}
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
          <div className="flex items-center space-x-2 text-gray-500 text-xs">
            <Receipt className="w-4 h-4 text-blue-600" />
            <span>{t('reports.total_bills')}</span>
          </div>
          <div className="mt-2 text-2xl font-black text-gray-900">
            {summary.total_bills || 0}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">
            Total transactions processed
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
          <div className="flex items-center space-x-2 text-gray-500 text-xs">
            <Ticket className="w-4 h-4 text-amber-600" />
            <span>{t('reports.total_sold')}</span>
          </div>
          <div className="mt-2 text-2xl font-black text-gray-900">
            {summary.total_tickets || 0}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">
            Issued barcode tickets
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
          <div className="flex items-center space-x-2 text-gray-500 text-xs">
            <UserCheck className="w-4 h-4 text-green-600" />
            <span>{t('reports.total_entered')}</span>
          </div>
          <div className="mt-2 text-2xl font-black text-green-700">
            {soldVsEntered.reduce((sum, item) => sum + parseInt(item.entered_count || 0, 10), 0)}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">
            Scanned through gate
          </div>
        </div>

      </div>

      {/* Visual Chart: Sold vs Entered */}
      <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
        <h3 className="font-bold text-sm text-gray-800 mb-4">{t('reports.sold_vs_entered')}</h3>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
              <Bar dataKey="Sold" fill="#D97706" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Entered" fill="#16A34A" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Pending" fill="#93C5FD" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Staff Collections Breakdown Table */}
      <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
        <h3 className="font-bold text-sm text-gray-800 mb-3">{t('reports.by_staff')}</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b text-gray-600 uppercase font-semibold">
                <th className="p-3">Staff Name</th>
                <th className="p-3">Username</th>
                <th className="p-3">Bills Count</th>
                <th className="p-3">Tickets Sold</th>
                <th className="p-3 text-right">Collection (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {staffData.map((s) => (
                <tr key={s.user_id} className="hover:bg-amber-50/40">
                  <td className="p-3 font-semibold text-gray-900">{s.name}</td>
                  <td className="p-3 font-mono text-gray-600">{s.username}</td>
                  <td className="p-3">{s.bills_generated}</td>
                  <td className="p-3 font-bold">{s.tickets_sold}</td>
                  <td className="p-3 text-right font-mono font-black text-sm text-gray-900">
                    ₹ {parseFloat(s.total_collected || 0).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
