import React, { useState, useEffect } from 'react';
import AdminLayout from './AdminLayout';
import api from '../utils/api';
import { getBusinessDateRange, addBusinessDays, getTodayBusinessDate, formatBusinessDate } from '../utils/businessDate';

const PERIODS = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: 'Last 7 Days' },
  { key: '30d', label: 'Last 30 Days' },
];

const SalesReports = () => {
  const [period, setPeriod] = useState('7d');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dailyReport, setDailyReport] = useState([]);
  const [bestSellers, setBestSellers] = useState([]);
  const [rangeLabel, setRangeLabel] = useState('');

  useEffect(() => {
    loadReport();
  }, [period]);

  const getRange = () => {
    if (period === 'today') {
      const t = getTodayBusinessDate();
      return { from: t, to: t };
    }
    if (period === '30d') return getBusinessDateRange(30);
    return getBusinessDateRange(7);
  };

  const loadReport = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem('moorthi_token');
      if (!token) throw new Error('Authentication required. Please log in again.');

      const { from, to } = getRange();
      const response = await api.getSalesReport(from, to, token);
      if (response.success && response.data) {
        setDailyReport(response.data.dailyReport || []);
        setBestSellers(response.data.bestSellers || []);
        setRangeLabel(`${formatBusinessDate(from)} – ${formatBusinessDate(to)}`);
      } else {
        throw new Error(response.message || 'Failed to load sales report');
      }
    } catch (err) {
      setError(err.message || 'Failed to load sales report');
      setDailyReport([]);
      setBestSellers([]);
      console.error('Failed to load sales report:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (val) => '₹' + (Number(val || 0)).toLocaleString('en-IN');

  // Aggregates over the returned (real) daily report
  const totals = dailyReport.reduce((acc, d) => {
    acc.sales += d.sales || 0;
    acc.orders += d.orders || 0;
    acc.gst += d.gst || 0;
    return acc;
  }, { sales: 0, orders: 0, gst: 0 });
  const avgOrderValue = totals.orders > 0 ? totals.sales / totals.orders : 0;

  // Bar chart geometry driven by the real dailyReport (not hardcoded)
  const maxSales = Math.max(...dailyReport.map(d => d.sales || 0), 1);
  const chartBars = dailyReport.map(d => ({
    date: d.date,
    heightPct: Math.round(((d.sales || 0) / maxSales) * 100),
    sales: d.sales,
    orders: d.orders,
  }));

  const handleExportCSV = () => {
    const header = ['Date', 'Orders', 'Sales', 'GST', 'Avg Order Value'];
    const lines = dailyReport.map(d => [d.date, d.orders, d.sales, d.gst, d.avgOrderValue]);
    const csv = [header, ...lines]
      .map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `moorthi-sales-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminLayout pageTitle="Culinary Sales & Revenue Analytics" pageDescription="Counter sales summaries, tiffin demand trends, and billing breakdowns pulled live from the order ledger.">
      <div className="stitch-dashboard-banner" style={{ marginBottom: '1.5rem' }}>
        <div>
          <div className="stitch-banner-overline">
            <span>Financial Ledger</span>
            <span>•</span>
            <span>Live Order Data</span>
          </div>
          <h1 className="stitch-banner-title">Culinary Sales &amp; Revenue Analytics</h1>
          <p className="stitch-banner-desc">Counter sales summaries, tiffin demand trends, and billing breakdowns pulled live from the order ledger.</p>
        </div>
        <div className="stitch-banner-actions">
          <button className="stitch-badge-btn" onClick={handleExportCSV} disabled={!dailyReport.length}>
            <span className="material-symbols-outlined text-[18px]">file_download</span>
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Period Filter */}
      <div className="stitch-card-panel" style={{ marginBottom: '1.5rem', padding: '1rem' }}>
        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5" id="presetFilters" role="tablist" aria-label="Report period">
            {PERIODS.map(p => (
              <button
                key={p.key}
                role="tab"
                aria-selected={period === p.key}
                className={`px-3.5 py-1.5 rounded-md font-label-md text-label-md transition-colors ${period === p.key ? 'bg-primary-container text-on-primary font-bold shadow-sm' : 'text-on-surface-variant hover:bg-surface-container'}`}
                onClick={() => setPeriod(p.key)}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-surface-container-lowest text-on-surface shadow-sm">
              <span className="material-symbols-outlined text-primary text-[18px]">calendar_today</span>
              <span className="font-title-md text-title-md font-medium">{rangeLabel || '—'}</span>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="stitch-card-panel" style={{ borderLeft: '4px solid var(--stitch-error)', padding: '1.5rem', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <span className="material-symbols-outlined text-[20px]" style={{ color: 'var(--stitch-error)' }}>error</span>
            <span style={{ color: 'var(--stitch-on-surface)' }}>{error}</span>
            <button className="stitch-action-btn secondary" style={{ marginLeft: 'auto' }} onClick={loadReport}>
              <span className="material-symbols-outlined text-[16px]">refresh</span>
              <span>Retry</span>
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--stitch-on-surface-variant)' }}>
          <div style={{ display: 'inline-block', width: '2.5rem', height: '2.5rem', border: '3px solid var(--stitch-surface-container-high)', borderTopColor: 'var(--stitch-primary)', borderRadius: '50%', animation: 'stitchSpin 1s infinite linear' }}></div>
          <p style={{ marginTop: '1rem' }}>Loading sales report...</p>
        </div>
      ) : !error ? (
        <>
          {/* Metric Cards (computed from real data) */}
          <div className="stitch-kpi-grid" style={{ marginBottom: '1.5rem' }}>
            <div className="stitch-kpi-card">
              <div className="stitch-kpi-bar primary"></div>
              <div className="stitch-kpi-header">
                <div>
                  <span className="stitch-kpi-label">Gross Sales</span>
                  <span className="stitch-kpi-value">{formatCurrency(totals.sales)}</span>
                </div>
                <div className="stitch-kpi-icon-box primary">
                  <span className="material-symbols-outlined text-[22px]">payments</span>
                </div>
              </div>
              <div className="stitch-kpi-meta">
                <span className="font-body-sm text-body-sm text-on-surface-variant">Inclusive of {formatCurrency(totals.gst)} GST</span>
              </div>
            </div>
            <div className="stitch-kpi-card">
              <div className="stitch-kpi-bar tertiary"></div>
              <div className="stitch-kpi-header">
                <div>
                  <span className="stitch-kpi-label">Total Orders</span>
                  <span className="stitch-kpi-value">{totals.orders}</span>
                </div>
                <div className="stitch-kpi-icon-box tertiary">
                  <span className="material-symbols-outlined text-[22px]">receipt_long</span>
                </div>
              </div>
              <div className="stitch-kpi-footer-bar">
                <span className="font-body-sm text-body-sm text-on-surface-variant">Avg Order Value</span>
                <span className="font-title-md text-title-md font-bold text-on-surface">{formatCurrency(avgOrderValue)}</span>
              </div>
            </div>
            <div className="stitch-kpi-card">
              <div className="stitch-kpi-bar secondary"></div>
              <div className="stitch-kpi-header">
                <div>
                  <span className="stitch-kpi-label">Days With Sales</span>
                  <span className="stitch-kpi-value">{dailyReport.length}</span>
                </div>
                <div className="stitch-kpi-icon-box secondary">
                  <span className="material-symbols-outlined text-[22px]">calendar_month</span>
                </div>
              </div>
              <div className="stitch-kpi-footer-bar">
                <span className="font-body-sm text-body-sm text-on-surface-variant">{rangeLabel}</span>
              </div>
            </div>
          </div>

          {/* Daily Sales Trend */}
          <div className="stitch-card-panel" style={{ marginBottom: '1.5rem' }}>
            <div className="stitch-panel-header">
              <div className="stitch-panel-title-group">
                <div className="stitch-panel-icon-box">
                  <span className="material-symbols-outlined text-[20px]">trending_up</span>
                </div>
                <div>
                  <h2 className="stitch-panel-title">Daily Sales Trend</h2>
                  <p className="stitch-panel-subtitle">Sales per business day within the selected period</p>
                </div>
              </div>
            </div>
            {dailyReport.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--stitch-on-surface-variant)' }}>
                <span className="material-symbols-outlined" style={{ fontSize: '44px' }}>bar_chart</span>
                <p style={{ marginTop: '1rem' }}>No sales recorded in this period yet.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem', height: '200px', padding: '0.5rem 0.5rem 0', overflowX: 'auto' }} role="img" aria-label={`Daily sales bars, ${dailyReport.length} days`}>
                {chartBars.map(bar => (
                  <div key={bar.date} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem', flex: '1 0 48px', maxHeight: '100%' }} title={`${formatBusinessDate(bar.date)}: ${formatCurrency(bar.sales)} across ${bar.orders} order${bar.orders === 1 ? '' : 's'}`}>
                    <div style={{ width: '60%', maxWidth: '32px', height: `${Math.max(bar.heightPct, 2)}%`, backgroundColor: 'var(--stitch-primary-container)', borderRadius: '3px 3px 0 0', transition: 'height 200ms ease', minHeight: '2px' }}></div>
                    <span style={{ fontSize: '0.625rem', color: 'var(--stitch-on-surface-variant)', whiteSpace: 'nowrap' }}>{formatBusinessDate(bar.date).slice(0, 6)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Best Sellers */}
          <div className="stitch-card-panel">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span className="material-symbols-outlined text-[20px]" style={{ color: 'var(--stitch-primary)' }}>local_fire_department</span>
                <h3 style={{ margin: 0, fontFamily: 'Noto Serif, Georgia, serif', fontSize: '1.125rem', fontWeight: 700 }}>
                  Top Sellers
                </h3>
              </div>
            </div>
            {bestSellers.length === 0 ? (
              <p style={{ color: 'var(--stitch-on-surface-variant)', padding: '1rem 0' }}>No individual items sold in this period yet.</p>
            ) : (
              <div>
                {bestSellers.slice(0, 5).map((item, idx) => (
                  <div key={item.name} className="stitch-top-item">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div className="stitch-item-thumb" style={{ backgroundColor: 'var(--stitch-surface-container-high)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span className="material-symbols-outlined" style={{ color: 'var(--stitch-on-surface-variant)' }}>restaurant</span>
                      </div>
                      <div>
                        <strong style={{ fontSize: '0.875rem', color: 'var(--stitch-on-surface)', display: 'block' }}>{item.name}</strong>
                        <span style={{ fontSize: '0.75rem', color: 'var(--stitch-on-surface-variant)' }}>{item.quantitySold} sold</span>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <strong style={{ color: 'var(--stitch-primary)', display: 'block' }}>{formatCurrency(item.revenueGenerated)}</strong>
                      <span style={{ fontSize: '0.6875rem', color: 'var(--stitch-on-surface-variant)' }}>{idx === 0 ? 'Top Seller' : `#${idx + 1}`}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : null}
    </AdminLayout>
  );
};

export default SalesReports;
