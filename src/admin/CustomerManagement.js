import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import api from '../utils/api';

const CustomerManagement = () => {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadCustomers();
  }, []);

  // Debounced server-side search (GET /admin/customers?search=)
  useEffect(() => {
    if (!searchQuery.trim()) {
      loadCustomers();
      return;
    }
    const t = setTimeout(() => loadCustomers(searchQuery.trim()), 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const loadCustomers = async (search) => {
    try {
      setLoading(true);
      setDataError(null);
      const token = localStorage.getItem('moorthi_token');
      if (!token) throw new Error('Authentication required. Please log in again.');

      const params = {};
      if (search) params.search = search;
      const response = await api.getAdminCustomers(params, token);
      if (response.success && response.data && Array.isArray(response.data.customers)) {
        setCustomers(response.data.customers.map(c => ({
          id: c.id,
          name: c.name,
          phone: c.phone,
          email: c.email,
          registeredAt: c.createdAt,
          totalOrders: c.totalOrders || 0,
          status: c.isActive === false ? 'inactive' : 'active'
        })));
      } else {
        throw new Error('Failed to load customers');
      }
    } catch (err) {
      setDataError(err.message || 'Failed to load customers');
      console.error('Failed to load customers:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = () => {
    const header = ['Name', 'Email', 'Phone', 'Registered', 'Total Orders', 'Status'];
    const lines = customers.map(c => [
      c.name, c.email || '', c.phone || '',
      c.registeredAt ? new Date(c.registeredAt).toLocaleDateString() : '',
      c.totalOrders, c.status
    ]);
    const csv = [header, ...lines]
      .map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `moorthi-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stats = {
    total: customers.length,
    active: customers.filter(c => c.status === 'active').length,
    inactive: customers.filter(c => c.status === 'inactive').length,
    totalOrders: customers.reduce((sum, c) => sum + c.totalOrders, 0)
  };

  return (
    <AdminLayout pageTitle="Customer Registry & Dining History" pageDescription="Registered patrons, visit counts, and contact details pulled live from the customer ledger.">
      <div className="stitch-dashboard-banner" style={{ marginBottom: '1.5rem' }}>
        <div>
          <div className="stitch-banner-overline">
            <span>Patron Module</span>
            <span>•</span>
            <span>Read-Only Registry</span>
          </div>
          <h1 className="stitch-banner-title">Customer Registry & Dining History</h1>
          <p className="stitch-banner-desc">Registered patrons, contact details, and visit counts pulled live from the customer ledger.</p>
        </div>
      </div>

      <div className="stitch-kpi-grid" style={{ marginBottom: '1.5rem' }}>
        <div className="stitch-kpi-card">
          <div className="stitch-kpi-bar primary"></div>
          <div className="stitch-kpi-header">
            <div>
              <span className="stitch-kpi-label">Total Customers</span>
              <span className="stitch-kpi-value">{loading ? '—' : stats.total}</span>
            </div>
            <div className="stitch-kpi-icon-box primary">
              <span className="material-symbols-outlined text-[22px]">group</span>
            </div>
          </div>
        </div>
        <div className="stitch-kpi-card">
          <div className="stitch-kpi-bar secondary"></div>
          <div className="stitch-kpi-header">
            <div>
              <span className="stitch-kpi-label">Active</span>
              <span className="stitch-kpi-value">{loading ? '—' : stats.active}</span>
            </div>
            <div className="stitch-kpi-icon-box secondary">
              <span className="material-symbols-outlined text-[22px]">person</span>
            </div>
          </div>
        </div>
        <div className="stitch-kpi-card">
          <div className="stitch-kpi-bar tertiary"></div>
          <div className="stitch-kpi-header">
            <div>
              <span className="stitch-kpi-label">Total Orders (All Time)</span>
              <span className="stitch-kpi-value">{loading ? '—' : stats.totalOrders}</span>
            </div>
            <div className="stitch-kpi-icon-box tertiary">
              <span className="material-symbols-outlined text-[22px]">receipt</span>
            </div>
          </div>
        </div>
      </div>

      <div className="stitch-card-panel" style={{ marginBottom: '1.5rem', padding: '1rem' }}>
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-xl">
            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline text-[20px]">search</span>
            <input
              className="w-full pl-12 pr-4 py-3 rounded-xl bg-surface-container-lowest font-body-md text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-sm transition-all"
              id="patronSearch"
              placeholder="Search by customer name, phone number, or email..."
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search customers"
            />
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button className="flex items-center gap-2 px-4 py-3 rounded-xl bg-surface-container-low hover:bg-surface-container font-label-lg text-label-lg text-on-surface transition-all shadow-sm" onClick={handleExportCSV} disabled={!customers.length}>
              <span className="material-symbols-outlined text-[18px]">file_download</span>
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </div>

      <div className="stitch-card-panel" style={{ overflow: 'hidden' }}>
        {dataError && (
          <div className="stitch-card-panel" style={{ borderLeft: '4px solid var(--stitch-error)', padding: '1.5rem', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <span className="material-symbols-outlined text-[20px]" style={{ color: 'var(--stitch-error)' }}>error</span>
              <span style={{ color: 'var(--stitch-on-surface)' }}>{dataError}</span>
              <button className="stitch-action-btn secondary" style={{ marginLeft: 'auto' }} onClick={() => loadCustomers(searchQuery)}>
                <span className="material-symbols-outlined text-[16px]">refresh</span>
                <span>Retry</span>
              </button>
            </div>
          </div>
        )}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--stitch-on-surface-variant)' }}>
            <div style={{ display: 'inline-block', width: '2rem', height: '2rem', border: '3px solid var(--stitch-surface-container-high)', borderTopColor: 'var(--stitch-primary)', borderRadius: '50%', animation: 'stitchSpin 1s infinite linear' }}></div>
            <p style={{ marginTop: '1rem' }}>Loading customer registry...</p>
          </div>
        ) : !dataError && customers.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--stitch-on-surface-variant)' }}>
            <span className="material-symbols-outlined" style={{ fontSize: '48px' }}>group_off</span>
            <h3 style={{ color: 'var(--stitch-on-surface)', marginTop: '1rem' }}>{searchQuery ? `No customers match “${searchQuery}”.` : 'No registered patrons found.'}</h3>
            {searchQuery && (
              <button className="stitch-action-btn secondary" style={{ marginTop: '1rem' }} onClick={() => setSearchQuery('')}>
                <span className="material-symbols-outlined text-[16px]">close</span>
                <span>Clear Search</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="stitch-orders-table" style={{ width: '100%' }}>
              <thead className="bg-surface-container-low">
                <tr>
                  <th className="py-3.5 px-5 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Patron</th>
                  <th className="py-3.5 px-5 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Contact Info</th>
                  <th className="py-3.5 px-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider text-center">Registered</th>
                  <th className="py-3.5 px-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider text-center">Visits</th>
                  <th className="py-3.5 px-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider text-center">Status</th>
                  <th className="py-3.5 px-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-high/60">
                {customers.map(customer => (
                  <tr key={customer.id} className="hover:bg-surface-container-low/40 transition-colors">
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary-fixed flex items-center justify-center font-title-md text-title-md text-on-primary-fixed font-bold shrink-0">
                          {(customer.name || 'Unknown').split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2)}
                        </div>
                        <span className="font-title-md text-title-md text-on-surface font-semibold">{customer.name}</span>
                      </div>
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex flex-col">
                        <span className="font-body-md text-body-md text-on-surface font-medium">{customer.phone || '—'}</span>
                        <span className="font-label-sm text-label-sm text-on-surface-variant">{customer.email || '—'}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4 text-center">
                      <span className="font-body-sm text-body-sm text-on-surface font-medium">
                        {customer.registeredAt ? new Date(customer.registeredAt).toLocaleDateString() : '—'}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-center">
                      <div className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-surface-container font-title-md text-title-md font-bold text-on-surface">
                        {customer.totalOrders}
                      </div>
                    </td>
                    <td className="py-4 px-4 text-center">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-label-sm text-label-sm font-bold ${customer.status === 'active' ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container text-on-surface-variant'}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${customer.status === 'active' ? 'bg-secondary' : 'bg-outline'}`}></span>
                        {customer.status === 'active' ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right">
                      <button className="stitch-action-btn secondary" style={{ fontSize: '0.8rem', padding: '0.4rem 0.7rem' }} onClick={() => navigate(`/admin/order-management?q=${encodeURIComponent(customer.name || '')}`)}>
                        <span className="material-symbols-outlined text-[16px]">receipt_long</span>
                        <span>Order History</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="stitch-card-panel" style={{ padding: '0.75rem 1rem', backgroundColor: 'var(--stitch-surface-container-low)' }}>
              <span className="font-label-sm text-label-sm text-on-surface-variant">
                Showing {customers.length} customer{customers.length === 1 ? '' : 's'}
                {searchQuery ? ` matching “${searchQuery}”` : ''}. Registry is read-only; patron changes are made by the customer in their profile.
              </span>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default CustomerManagement;
