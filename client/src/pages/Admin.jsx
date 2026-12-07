import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { 
  Users, 
  Tag, 
  Search, 
  RotateCcw, 
  Plus, 
  Edit, 
  Ban, 
  Check, 
  X, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  UserPlus, 
  Key
} from 'lucide-react';

export default function Admin() {
  const { t, i18n } = useTranslation();
  const { token, user } = useAuth();

  const [activeTab, setActiveTab] = useState('users'); // 'users' | 'types' | 'tickets' | 'reprints'
  const [statusMsg, setStatusMsg] = useState(null);

  // Users state
  const [usersList, setUsersList] = useState([]);
  const [showUserModal, setShowUserModal] = useState(false);
  const [userFormData, setUserFormData] = useState({ name: '', username: '', password: '', role: 'COUNTER' });
  const [editingUserId, setEditingUserId] = useState(null);

  // Ticket Types state
  const [typesList, setTypesList] = useState([]);
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [typeFormData, setTypeFormData] = useState({ name_en: '', name_ta: '', price: 0, is_active: true });
  const [editingTypeId, setEditingTypeId] = useState(null);

  // Tickets Directory state
  const [ticketsList, setTicketsList] = useState([]);
  const [ticketSearch, setTicketSearch] = useState('');
  const [ticketStatusFilter, setTicketStatusFilter] = useState('');
  const [cancelModalTicket, setCancelModalTicket] = useState(null);
  const [cancelReason, setCancelReason] = useState('');

  // Reprints state
  const [reprintsList, setReprintsList] = useState([]);

  useEffect(() => {
    if (activeTab === 'users') fetchUsers();
    if (activeTab === 'types') fetchTypes();
    if (activeTab === 'tickets') fetchTickets();
    if (activeTab === 'reprints') fetchReprints();
  }, [activeTab, token]);

  const fetchUsers = async () => {
    try {
      const res = await fetch('/api/users', { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const d = await res.json();
        setUsersList(d.data || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchTypes = async () => {
    try {
      const res = await fetch('/api/ticket-types', { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const d = await res.json();
        setTypesList(d.data || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchTickets = async () => {
    try {
      const params = new URLSearchParams();
      if (ticketSearch) params.append('code', ticketSearch);
      if (ticketStatusFilter) params.append('status', ticketStatusFilter);
      const res = await fetch(`/api/tickets?${params.toString()}`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const d = await res.json();
        setTicketsList(d.data || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchReprints = async () => {
    try {
      const res = await fetch('/api/reprint-requests', { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const d = await res.json();
        setReprintsList(d.data || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // User Actions
  const handleSaveUser = async (e) => {
    e.preventDefault();
    try {
      const url = editingUserId ? `/api/users/${editingUserId}` : '/api/users';
      const method = editingUserId ? 'PUT' : 'POST';
      const payload = { ...userFormData };
      if (editingUserId && !payload.password) {
        delete payload.password;
      }
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload)
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.message || 'Failed to save user');
      setShowUserModal(false);
      setUserFormData({ name: '', username: '', password: '', role: 'COUNTER' });
      setEditingUserId(null);
      fetchUsers();
      setStatusMsg({ type: 'success', text: 'User saved successfully' });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  const handleDeactivateUser = async (id) => {
    if (!window.confirm('Are you sure you want to deactivate this staff user?')) return;
    try {
      const res = await fetch(`/api/users/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.message);
      fetchUsers();
      setStatusMsg({ type: 'success', text: 'User deactivated' });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  // Ticket Type Actions
  const handleSaveType = async (e) => {
    e.preventDefault();
    try {
      const url = editingTypeId ? `/api/ticket-types/${editingTypeId}` : '/api/ticket-types';
      const method = editingTypeId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          ...typeFormData,
          price: parseFloat(typeFormData.price)
        })
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.message);
      setShowTypeModal(false);
      setEditingTypeId(null);
      fetchTypes();
      setStatusMsg({ type: 'success', text: 'Ticket type saved' });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  // Ticket Cancel Action
  const handleCancelTicket = async () => {
    if (!cancelModalTicket || !cancelReason.trim()) return;
    try {
      const res = await fetch(`/api/tickets/${cancelModalTicket.ticket_code}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ reason: cancelReason })
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.message);
      setCancelModalTicket(null);
      setCancelReason('');
      fetchTickets();
      setStatusMsg({ type: 'success', text: `Ticket ${cancelModalTicket.ticket_code} cancelled successfully` });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  // Reprint Approval
  const handleApproveReprint = async (id, status) => {
    try {
      const res = await fetch(`/api/reprint-requests/${id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status })
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.message);
      fetchReprints();
      setStatusMsg({ type: 'success', text: `Reprint request ${status.toLowerCase()}` });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  const isTamil = i18n.language.startsWith('ta');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 select-none">
      
      {/* Notifications */}
      {statusMsg && (
        <div className={`mb-4 p-3 rounded-xl flex items-center justify-between text-xs font-semibold ${
          statusMsg.type === 'success' ? 'bg-green-100 text-green-900 border border-green-300' : 'bg-red-100 text-red-900 border border-red-300'
        }`}>
          <span>{statusMsg.text}</span>
          <button onClick={() => setStatusMsg(null)}><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Admin Tabs */}
      <div className="flex border-b border-gray-200 bg-white rounded-t-xl px-4 pt-2 shadow-sm space-x-4">
        {[
          { key: 'users', label: t('admin.users_tab'), icon: Users },
          { key: 'types', label: t('admin.types_tab'), icon: Tag },
          { key: 'tickets', label: t('admin.tickets_tab'), icon: Search },
          { key: 'reprints', label: t('admin.reprints_tab'), icon: RotateCcw }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center space-x-2 py-3 px-3 text-xs sm:text-sm font-bold border-b-2 transition ${
                isActive
                  ? 'border-temple-maroon text-temple-maroon'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Contents */}
      <div className="bg-white rounded-b-xl shadow-sm border-x border-b border-gray-200 p-6 min-h-[500px]">
        
        {/* USERS TAB */}
        {activeTab === 'users' && (
          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-base text-gray-800">Staff Accounts</h3>
              <button
                onClick={() => {
                  setEditingUserId(null);
                  setUserFormData({ name: '', username: '', password: '', role: 'COUNTER' });
                  setShowUserModal(true);
                }}
                className="flex items-center space-x-1.5 px-3 py-2 bg-temple-maroon hover:bg-temple-maroon-dark text-white rounded-lg text-xs font-bold transition shadow"
              >
                <UserPlus className="w-4 h-4 text-amber-300" />
                <span>{t('admin.add_user')}</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b text-gray-600 uppercase font-semibold">
                    <th className="p-3">Name</th>
                    <th className="p-3">Username</th>
                    <th className="p-3">Role</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">PW Change Req.</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {usersList.map((u) => (
                    <tr key={u.id} className="hover:bg-amber-50/40">
                      <td className="p-3 font-semibold text-gray-900">{u.name}</td>
                      <td className="p-3 font-mono text-gray-700">{u.username}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                          {u.role}
                        </span>
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          u.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {u.is_active ? t('admin.active') : t('admin.inactive')}
                        </span>
                      </td>
                      <td className="p-3">{u.must_change_password ? 'Yes' : 'No'}</td>
                      <td className="p-3 text-right space-x-2">
                        <button
                          onClick={() => {
                            setEditingUserId(u.id);
                            setUserFormData({ name: u.name, username: u.username, password: '', role: u.role });
                            setShowUserModal(true);
                          }}
                          className="p-1 hover:bg-gray-100 rounded text-gray-600"
                          title="Edit"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        {u.id !== user.id && (
                          <button
                            onClick={() => handleDeactivateUser(u.id)}
                            className="p-1 hover:bg-red-100 rounded text-red-600"
                            title="Deactivate"
                          >
                            <Ban className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TICKET TYPES TAB */}
        {activeTab === 'types' && (
          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-base text-gray-800">Ticket Types & Pricing</h3>
              <button
                onClick={() => {
                  setEditingTypeId(null);
                  setTypeFormData({ name_en: '', name_ta: '', price: 0, is_active: true });
                  setShowTypeModal(true);
                }}
                className="flex items-center space-x-1.5 px-3 py-2 bg-temple-maroon hover:bg-temple-maroon-dark text-white rounded-lg text-xs font-bold transition shadow"
              >
                <Plus className="w-4 h-4 text-amber-300" />
                <span>{t('admin.add_ticket_type')}</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b text-gray-600 uppercase font-semibold">
                    <th className="p-3">English Name</th>
                    <th className="p-3">Tamil Name (தமிழ்)</th>
                    <th className="p-3">Price (₹)</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {typesList.map((tt) => (
                    <tr key={tt.id} className="hover:bg-amber-50/40">
                      <td className="p-3 font-semibold text-gray-900">{tt.name_en}</td>
                      <td className="p-3 font-tamil text-gray-900 font-bold">{tt.name_ta}</td>
                      <td className="p-3 font-mono font-bold text-base text-gray-900">₹{tt.price}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          tt.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {tt.is_active ? t('admin.active') : t('admin.inactive')}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => {
                            setEditingTypeId(tt.id);
                            setTypeFormData({ name_en: tt.name_en, name_ta: tt.name_ta, price: tt.price, is_active: tt.is_active });
                            setShowTypeModal(true);
                          }}
                          className="p-1 hover:bg-gray-100 rounded text-gray-600"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TICKETS DIRECTORY TAB */}
        {activeTab === 'tickets' && (
          <div>
            <div className="flex flex-col sm:flex-row gap-3 mb-4">
              <input
                type="text"
                placeholder="Search ticket code (e.g. T20261127...)"
                value={ticketSearch}
                onChange={(e) => setTicketSearch(e.target.value)}
                className="px-3 py-2 border rounded-lg text-xs outline-none focus:ring-2 focus:ring-temple-saffron flex-1"
              />
              <select
                value={ticketStatusFilter}
                onChange={(e) => setTicketStatusFilter(e.target.value)}
                className="px-3 py-2 border rounded-lg text-xs outline-none focus:ring-2 focus:ring-temple-saffron"
              >
                <option value="">All Statuses</option>
                <option value="ISSUED">ISSUED</option>
                <option value="USED">USED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
              <button
                onClick={fetchTickets}
                className="px-4 py-2 bg-temple-maroon text-white rounded-lg text-xs font-bold"
              >
                Search
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b text-gray-600 uppercase font-semibold">
                    <th className="p-3">Ticket Code</th>
                    <th className="p-3">Bill No</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Valid Date</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {ticketsList.map((tkt) => (
                    <tr key={tkt.id} className="hover:bg-amber-50/40">
                      <td className="p-3 font-mono font-bold text-gray-900">{tkt.ticket_code}</td>
                      <td className="p-3 font-mono text-gray-600">{tkt.bill_no}</td>
                      <td className="p-3 font-semibold">{tkt.ticket_type_name_en}</td>
                      <td className="p-3">{new Date(tkt.valid_date).toLocaleDateString('en-IN')}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          tkt.status === 'ISSUED' ? 'bg-blue-100 text-blue-800' :
                          tkt.status === 'USED' ? 'bg-green-100 text-green-800' :
                          'bg-red-100 text-red-800'
                        }`}>
                          {tkt.status}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        {tkt.status === 'ISSUED' && (
                          <button
                            onClick={() => {
                              setCancelModalTicket(tkt);
                              setCancelReason('');
                            }}
                            className="px-2 py-1 bg-red-50 text-red-700 hover:bg-red-100 rounded text-[11px] font-semibold"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* REPRINT APPROVALS TAB */}
        {activeTab === 'reprints' && (
          <div>
            <h3 className="font-bold text-base text-gray-800 mb-3">Pending Reprint Requests</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b text-gray-600 uppercase font-semibold">
                    <th className="p-3">Ticket Code</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Requested By</th>
                    <th className="p-3">Reason</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Approval</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {reprintsList.map((rr) => (
                    <tr key={rr.id} className="hover:bg-amber-50/40">
                      <td className="p-3 font-mono font-bold text-gray-900">{rr.ticket_code}</td>
                      <td className="p-3">{rr.ticket_type_name_en}</td>
                      <td className="p-3 font-semibold">{rr.requested_by_name}</td>
                      <td className="p-3 italic text-gray-700">{rr.reason}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                          {rr.status}
                        </span>
                      </td>
                      <td className="p-3 text-right space-x-2">
                        {rr.status === 'PENDING' && (
                          <>
                            <button
                              onClick={() => handleApproveReprint(rr.id, 'APPROVED')}
                              className="px-2.5 py-1 bg-green-600 hover:bg-green-700 text-white rounded text-xs font-bold"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleApproveReprint(rr.id, 'REJECTED')}
                              className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-bold"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>

      {/* User Modal */}
      {showUserModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 space-y-4 shadow-xl">
            <h4 className="font-bold text-sm text-gray-800">
              {editingUserId ? t('admin.edit_user') : t('admin.add_user')}
            </h4>
            <form onSubmit={handleSaveUser} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={userFormData.name}
                  onChange={(e) => setUserFormData({ ...userFormData, name: e.target.value })}
                  className="w-full p-2 border rounded"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Username</label>
                <input
                  type="text"
                  required
                  disabled={!!editingUserId}
                  value={userFormData.username}
                  onChange={(e) => setUserFormData({ ...userFormData, username: e.target.value })}
                  className="w-full p-2 border rounded disabled:bg-gray-100"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Password {editingUserId && '(Leave blank to keep)'}</label>
                <input
                  type="password"
                  required={!editingUserId}
                  value={userFormData.password}
                  onChange={(e) => setUserFormData({ ...userFormData, password: e.target.value })}
                  className="w-full p-2 border rounded"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Role</label>
                <select
                  value={userFormData.role}
                  onChange={(e) => setUserFormData({ ...userFormData, role: e.target.value })}
                  className="w-full p-2 border rounded"
                >
                  <option value="COUNTER">COUNTER</option>
                  <option value="GATE">GATE</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowUserModal(false)}
                  className="px-3 py-1.5 border rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-temple-maroon text-white font-bold rounded"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ticket Type Modal */}
      {showTypeModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 space-y-4 shadow-xl">
            <h4 className="font-bold text-sm text-gray-800">
              {editingTypeId ? t('admin.edit_ticket_type') : t('admin.add_ticket_type')}
            </h4>
            <form onSubmit={handleSaveType} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">English Name</label>
                <input
                  type="text"
                  required
                  value={typeFormData.name_en}
                  onChange={(e) => setTypeFormData({ ...typeFormData, name_en: e.target.value })}
                  className="w-full p-2 border rounded"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Tamil Name (தமிழ்)</label>
                <input
                  type="text"
                  required
                  value={typeFormData.name_ta}
                  onChange={(e) => setTypeFormData({ ...typeFormData, name_ta: e.target.value })}
                  className="w-full p-2 border rounded font-tamil"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Price (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  required
                  value={typeFormData.price}
                  onChange={(e) => setTypeFormData({ ...typeFormData, price: e.target.value })}
                  className="w-full p-2 border rounded"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTypeModal(false)}
                  className="px-3 py-1.5 border rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-temple-maroon text-white font-bold rounded"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ticket Cancel Reason Modal */}
      {cancelModalTicket && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 space-y-4 shadow-xl">
            <h4 className="font-bold text-sm text-red-700">Cancel Ticket</h4>
            <p className="text-xs text-gray-600">
              Are you sure you want to cancel ticket <b className="font-mono">{cancelModalTicket.ticket_code}</b>? This action cannot be reversed.
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1">Cancellation Reason (Mandatory)</label>
              <textarea
                required
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Enter devotee refund reason / cashier void note..."
                className="w-full p-2 border rounded text-xs outline-none focus:ring-2 focus:ring-red-500"
              />
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setCancelModalTicket(null)}
                className="px-3 py-1.5 border rounded text-xs"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleCancelTicket}
                disabled={!cancelReason.trim()}
                className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded text-xs disabled:opacity-50"
              >
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
