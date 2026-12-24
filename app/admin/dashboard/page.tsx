'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  deleteNewsPost,
  fetchAllNewsPostsForAdmin,
  updateNewsPostPublished,
} from '@/lib/website-data';
import NewsEditor from '@/components/admin/NewsEditor';
import MediaLibrary from '@/components/admin/MediaLibrary';
import { formatUaeDate, newsPath, newsStatus, type NewsPost } from '@/lib/news';
import Image from 'next/image';
import Link from 'next/link';
import {
  LEAD_SOURCES,
  LEAD_SOURCE_LABELS,
  filterLeads,
  filtersToSearchParams,
  formatUaeDateTime,
  type LeadFilters,
  type LeadRecord,
  type LeadSource,
  type LeadType,
} from '@/lib/leads';

type Lead = LeadRecord;

const LEAD_TYPES: { value: LeadType | 'all'; label: string; color: string }[] = [
  { value: 'all', label: 'All Leads', color: '#6b7280' },
  { value: 'get_in_touch', label: 'Get In Touch', color: '#2563eb' },
  { value: 'request_quote', label: 'Request Quote', color: '#7c3aed' },
  { value: 'test_drive', label: 'Test Drive', color: '#059669' },
  { value: 'service', label: 'Service', color: '#d97706' },
];

export default function AdminDashboard() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState<'news' | 'leads' | 'media'>('news');
  const [newsPosts, setNewsPosts] = useState<NewsPost[]>([]);
  const [isLoadingPosts, setIsLoadingPosts] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingPost, setEditingPost] = useState<NewsPost | null>(null);

  // Leads state
  const [leads, setLeads] = useState<Lead[]>([]);
  const [isLoadingLeads, setIsLoadingLeads] = useState(false);
  const [leadsError, setLeadsError] = useState<string | null>(null);
  const [leadTypeFilter, setLeadTypeFilter] = useState<LeadType | 'all'>('all');
  const [leadSourceFilter, setLeadSourceFilter] = useState<LeadSource | 'all'>('all');
  const [leadDateFrom, setLeadDateFrom] = useState('');
  const [leadDateTo, setLeadDateTo] = useState('');
  const [leadSearch, setLeadSearch] = useState('');
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);

  const router = useRouter();

  // Access is enforced server-side: proxy.ts gates this page and every admin API checks the session cookie.
  useEffect(() => {
    setIsAuthenticated(true);
    fetchNewsPosts();
    fetchLeads();
  }, []);

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
    setIsAuthenticated(false);
    setShowForm(false);
    setEditingPost(null);
    router.push('/admin/login');
  };

  const fetchLeads = async () => {
    setIsLoadingLeads(true);
    setLeadsError(null);
    try {
      const res = await fetch('/api/admin/leads');
      if (res.status === 401) {
        router.push('/admin/login');
        return;
      }
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.error || 'Failed to fetch leads');
      }

      if (json.errors?.length) {
        setLeadsError(json.errors.join('\n'));
      }

      setLeads(json.leads || []);
    } catch (err: any) {
      setLeadsError('Error fetching leads: ' + err.message);
    } finally {
      setIsLoadingLeads(false);
    }
  };

  const handleDeleteLead = async (lead: Lead) => {
    if (!confirm('Are you sure you want to delete this lead?')) return;
    try {
      const res = await fetch('/api/admin/leads', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ table: lead.type, id: lead.raw.id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Delete failed');
      if (selectedLead?.key === lead.key) setSelectedLead(null);
      fetchLeads();
    } catch (err: any) {
      alert('Error deleting lead: ' + err.message);
    }
  };

  const leadFilters: LeadFilters = {
    from: leadDateFrom || undefined,
    to: leadDateTo || undefined,
    type: leadTypeFilter,
    source: leadSourceFilter,
    q: leadSearch || undefined,
  };
  const filteredLeads = filterLeads(leads, leadFilters);
  const exportUrl = (format: 'csv' | 'xlsx') => {
    const sp = filtersToSearchParams(leadFilters);
    sp.set('format', format);
    return `/api/admin/leads/export?${sp.toString()}`;
  };
  const hasLeadFilters =
    leadTypeFilter !== 'all' || leadSourceFilter !== 'all' || !!leadDateFrom || !!leadDateTo || !!leadSearch;
  const clearLeadFilters = () => {
    setLeadTypeFilter('all');
    setLeadSourceFilter('all');
    setLeadDateFrom('');
    setLeadDateTo('');
    setLeadSearch('');
  };

  const fetchNewsPosts = async () => {
    try {
      setIsLoadingPosts(true);
      const data = await fetchAllNewsPostsForAdmin();
      setNewsPosts(data || []);
    } catch (error: any) {
      console.error('Error fetching news posts:', error);
      if (error?.message) {
        alert(`Error: ${error.message}`);
      } else {
        alert('Failed to fetch news posts. Check your PostgreSQL configuration.');
      }
    } finally {
      setIsLoadingPosts(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this news post?')) return;

    try {
      await deleteNewsPost(id);
      fetchNewsPosts();
    } catch (error: any) {
      alert('Error deleting post: ' + error.message);
    }
  };

  const handleTogglePublish = async (post: NewsPost) => {
    if (!post.published && (!post.image_url || !post.seo_description)) {
      alert('Open the post in the editor to publish it: a featured image and meta description are required.');
      return;
    }
    try {
      await updateNewsPostPublished(post.id, {
        published: !post.published,
        published_at: !post.published ? new Date().toISOString() : null,
      });
      fetchNewsPosts();
    } catch (error: any) {
      alert('Error updating post: ' + error.message);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p style={{ fontFamily: 'Effra, Arial, sans-serif', color: '#666666' }}>
            Redirecting to login...
          </p>
        </div>
      </div>
    );
  }

  const getLeadTypeMeta = (type: LeadType) =>
    LEAD_TYPES.find((t) => t.value === type) ?? LEAD_TYPES[0];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Image
                src="/logo/header-logo.svg"
                alt="FORLAND Logo"
                width={150}
                height={45}
                className="object-contain"
              />
              <h1
                className="text-2xl"
                style={{ fontFamily: 'Effra, Arial, sans-serif', fontWeight: 400, color: '#000000' }}
              >
                Admin Dashboard
              </h1>
            </div>
            <div className="flex items-center gap-4">
              <Link
                href="/newsfeed"
                className="text-[#DF0011] hover:underline"
                style={{ fontFamily: 'Effra, Arial, sans-serif' }}
              >
                View Newsfeed
              </Link>
              <button
                onClick={handleLogout}
                className="px-4 py-2 text-white rounded-lg"
                style={{ fontFamily: 'Effra, Arial, sans-serif', background: '#DF0011' }}
              >
                Logout
              </button>
            </div>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex gap-0 border-t border-gray-200">
            {[
              { key: 'news', label: 'News Posts' },
              { key: 'leads', label: `Leads${leads.length ? ` (${leads.length})` : ''}` },
              { key: 'media', label: 'Media' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as 'news' | 'leads' | 'media')}
                className="px-6 py-3 text-sm border-b-2 transition-colors"
                style={{
                  fontFamily: 'Effra, Arial, sans-serif',
                  borderBottomColor: activeTab === tab.key ? '#DF0011' : 'transparent',
                  color: activeTab === tab.key ? '#DF0011' : '#6b7280',
                  background: 'transparent',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* ── NEWS POSTS TAB ── */}
        {activeTab === 'news' && (
          <>
            <div className="mb-6 flex justify-between items-center">
              <h2
                className="text-2xl"
                style={{ fontFamily: 'Effra, Arial, sans-serif', fontWeight: 400, color: '#000000' }}
              >
                News Posts
              </h2>
              <button
                onClick={() => { setShowForm(true); setEditingPost(null); }}
                className="px-6 py-2 text-white rounded-lg"
                style={{ fontFamily: 'Effra, Arial, sans-serif', background: '#DF0011' }}
              >
                + New Post
              </button>
            </div>

            {showForm && (
              <NewsEditor
                key={editingPost?.id ?? 'new'}
                post={editingPost}
                onClose={() => { setShowForm(false); setEditingPost(null); fetchNewsPosts(); }}
                onSaved={() => fetchNewsPosts()}
              />
            )}

            <div className="bg-white rounded-lg shadow overflow-hidden">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      {['Title', 'Status', 'Date', 'Actions'].map((h) => (
                        <th
                          key={h}
                          className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                          style={{ fontFamily: 'Effra, Arial, sans-serif' }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {newsPosts.map((post) => {
                      const status = newsStatus(post);
                      return (
                      <tr key={post.id}>
                        <td className="px-6 py-4 max-w-md">
                          <div className="text-sm font-medium text-gray-900 truncate" style={{ fontFamily: 'Effra, Arial, sans-serif' }}>
                            {post.title}
                          </div>
                          <div className="text-xs text-gray-400 truncate" style={{ fontFamily: 'Effra, Arial, sans-serif' }}>
                            {newsPath(post)}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex flex-col gap-1">
                            <span
                              className={`px-2 py-1 text-xs rounded-full ${status === 'published' ? 'bg-green-100 text-green-800' : status === 'scheduled' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'}`}
                              style={{ fontFamily: 'Effra, Arial, sans-serif' }}
                              title={status === 'scheduled' ? `Goes live ${formatUaeDate(post.published_at, true)} (UAE)` : undefined}
                            >
                              {status === 'published' ? 'Published' : status === 'scheduled' ? 'Scheduled' : 'Draft'}
                            </span>
                            {post.featured && (
                              <span className="px-2 py-1 text-xs rounded-full bg-[#DF0011] text-white" style={{ fontFamily: 'Effra, Arial, sans-serif' }}>
                                Featured
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500" style={{ fontFamily: 'Effra, Arial, sans-serif' }}>
                          {status === 'draft'
                            ? `Edited ${formatUaeDate(post.updated_at || post.created_at)}`
                            : status === 'scheduled'
                              ? formatUaeDate(post.published_at, true)
                              : formatUaeDate(post.published_at || post.created_at)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => { setEditingPost(post); setShowForm(true); }}
                              className="px-4 py-2 rounded-lg text-white hover:opacity-90 transition-opacity"
                              style={{ fontFamily: 'Effra, Arial, sans-serif', background: '#2563eb' }}
                            >
                              Edit
                            </button>
                            <a
                              href={status === 'published' ? newsPath(post) : `/admin/preview/${post.id}`}
                              target="_blank"
                              rel="noopener"
                              className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
                              style={{ fontFamily: 'Effra, Arial, sans-serif' }}
                            >
                              {status === 'published' ? 'View' : 'Preview'}
                            </a>
                            <button
                              onClick={() => handleTogglePublish(post)}
                              className={`px-4 py-2 rounded-lg text-white hover:opacity-90 transition-opacity ${post.published ? 'bg-orange-600' : 'bg-blue-600'}`}
                              style={{ fontFamily: 'Effra, Arial, sans-serif' }}
                            >
                              {post.published ? 'Unpublish' : 'Publish'}
                            </button>
                            <button
                              onClick={() => handleDelete(post.id)}
                              className="px-4 py-2 rounded-lg text-white bg-red-600 hover:opacity-90 transition-opacity"
                              style={{ fontFamily: 'Effra, Arial, sans-serif' }}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
                {isLoadingPosts && (
                  <div className="text-center py-12 text-gray-500" style={{ fontFamily: 'Effra, Arial, sans-serif' }}>
                    Loading posts...
                  </div>
                )}
                {!isLoadingPosts && newsPosts.length === 0 && (
                  <div className="text-center py-12 text-gray-500" style={{ fontFamily: 'Effra, Arial, sans-serif' }}>
                    No news posts yet. Create your first post!
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* ── MEDIA TAB ── */}
        {activeTab === 'media' && (
          <>
            <div className="mb-6">
              <h2 className="text-2xl" style={{ fontFamily: 'Effra, Arial, sans-serif', fontWeight: 400, color: '#000000' }}>
                Media library
              </h2>
              <p className="text-sm text-gray-500 mt-1" style={{ fontFamily: 'Effra, Arial, sans-serif' }}>
                Upload images and keep their ALT text up to date. Images marked “No ALT” need a description.
              </p>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <MediaLibrary mode="manage" />
            </div>
          </>
        )}

        {/* ── LEADS TAB ── */}
        {activeTab === 'leads' && (
          <>
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h2
                className="text-2xl"
                style={{ fontFamily: 'Effra, Arial, sans-serif', fontWeight: 400, color: '#000000' }}
              >
                Leads
              </h2>
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <a
                  href={exportUrl('xlsx')}
                  download
                  aria-disabled={filteredLeads.length === 0}
                  className={`px-4 py-2 rounded-lg text-sm text-white transition-opacity ${filteredLeads.length === 0 ? 'opacity-40 pointer-events-none' : 'hover:opacity-90'}`}
                  style={{ fontFamily: 'Effra, Arial, sans-serif', background: '#047857' }}
                  title="Download the filtered leads as an Excel workbook (one sheet per lead type)"
                >
                  ⬇ Excel ({filteredLeads.length})
                </a>
                <a
                  href={exportUrl('csv')}
                  download
                  aria-disabled={filteredLeads.length === 0}
                  className={`px-4 py-2 rounded-lg text-sm text-white transition-opacity ${filteredLeads.length === 0 ? 'opacity-40 pointer-events-none' : 'hover:opacity-90'}`}
                  style={{ fontFamily: 'Effra, Arial, sans-serif', background: '#374151' }}
                  title="Download the filtered leads as CSV"
                >
                  ⬇ CSV
                </a>
                <button
                  onClick={fetchLeads}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 transition-colors"
                  style={{ fontFamily: 'Effra, Arial, sans-serif', color: '#374151' }}
                >
                  ↻ Refresh
                </button>
              </div>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-lg shadow p-4 mb-4 flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-3">
              {/* Type filter pills */}
              <div className="flex flex-wrap gap-2">
                {LEAD_TYPES.map((t) => (
                  <button
                    key={t.value}
                    onClick={() => setLeadTypeFilter(t.value)}
                    className="px-3 py-1.5 rounded-full text-xs transition-all"
                    style={{
                      fontFamily: 'Effra, Arial, sans-serif',
                      background: leadTypeFilter === t.value ? t.color : '#f3f4f6',
                      color: leadTypeFilter === t.value ? '#ffffff' : '#374151',
                      border: `1.5px solid ${leadTypeFilter === t.value ? t.color : '#e5e7eb'}`,
                    }}
                  >
                    {t.label}
                    {t.value !== 'all' && (
                      <span className="ml-1 opacity-75">
                        ({leads.filter((l) => l.type === t.value).length})
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {/* Source filter */}
              <label className="flex items-center gap-2 text-xs text-gray-500" style={{ fontFamily: 'Effra, Arial, sans-serif' }}>
                Source
                <select
                  value={leadSourceFilter}
                  onChange={(e) => setLeadSourceFilter(e.target.value as LeadSource | 'all')}
                  className="px-2 py-1.5 border border-gray-300 rounded-lg text-xs text-gray-900 bg-white focus:ring-2 focus:ring-[#DF0011] outline-none"
                >
                  <option value="all">All sources</option>
                  {LEAD_SOURCES.map((s) => (
                    <option key={s} value={s}>
                      {LEAD_SOURCE_LABELS[s]} ({leads.filter((l) => l.source === s).length})
                    </option>
                  ))}
                </select>
              </label>

              {/* Date range (UAE time, inclusive) */}
              <div className="flex items-center gap-2 text-xs text-gray-500" style={{ fontFamily: 'Effra, Arial, sans-serif' }}>
                <label className="flex items-center gap-1">
                  From
                  <input
                    type="date"
                    value={leadDateFrom}
                    max={leadDateTo || undefined}
                    onChange={(e) => setLeadDateFrom(e.target.value)}
                    className="px-2 py-1 border border-gray-300 rounded-lg text-xs text-gray-900 focus:ring-2 focus:ring-[#DF0011] outline-none"
                  />
                </label>
                <label className="flex items-center gap-1">
                  To
                  <input
                    type="date"
                    value={leadDateTo}
                    min={leadDateFrom || undefined}
                    onChange={(e) => setLeadDateTo(e.target.value)}
                    className="px-2 py-1 border border-gray-300 rounded-lg text-xs text-gray-900 focus:ring-2 focus:ring-[#DF0011] outline-none"
                  />
                </label>
                {hasLeadFilters && (
                  <button onClick={clearLeadFilters} className="underline text-gray-600 hover:text-gray-900">
                    Clear filters
                  </button>
                )}
              </div>

              {/* Search */}
              <div className="sm:ml-auto">
                <input
                  type="text"
                  placeholder="Search name, email, phone…"
                  value={leadSearch}
                  onChange={(e) => setLeadSearch(e.target.value)}
                  className="w-full sm:w-64 px-4 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#DF0011] focus:border-[#DF0011] outline-none"
                  style={{ fontFamily: 'Effra, Arial, sans-serif', color: '#000000' }}
                />
              </div>
            </div>

            {/* Error banner */}
            {leadsError && (
              <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                <p
                  className="text-sm font-medium text-red-700 mb-1"
                  style={{ fontFamily: 'Effra, Arial, sans-serif' }}
                >
                  Could not fetch leads
                </p>
                <pre
                  className="text-xs text-red-600 whitespace-pre-wrap"
                  style={{ fontFamily: 'Effra, Arial, sans-serif' }}
                >
                  {leadsError}
                </pre>
              </div>
            )}

            {/* Leads table */}
            <div className="bg-white rounded-lg shadow overflow-hidden">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      {['Type', 'Name', 'Email', 'Phone', 'Source', 'Date', 'Actions'].map((h) => (
                        <th
                          key={h}
                          className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                          style={{ fontFamily: 'Effra, Arial, sans-serif' }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filteredLeads.map((lead) => {
                      const meta = getLeadTypeMeta(lead.type);
                      return (
                        <tr key={lead.key} className="hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span
                              className="px-2 py-1 text-xs rounded-full text-white"
                              style={{ fontFamily: 'Effra, Arial, sans-serif', background: meta.color }}
                            >
                              {meta.label}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900" style={{ fontFamily: 'Effra, Arial, sans-serif' }}>
                            {lead.name || '—'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600" style={{ fontFamily: 'Effra, Arial, sans-serif' }}>
                            {lead.email || '—'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600" style={{ fontFamily: 'Effra, Arial, sans-serif' }}>
                            {lead.phone || '—'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm" style={{ fontFamily: 'Effra, Arial, sans-serif' }}>
                            <span
                              className={`px-2 py-0.5 rounded text-xs ${
                                lead.source === 'qr'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : lead.source === 'unknown'
                                    ? 'text-gray-400'
                                    : 'bg-gray-100 text-gray-800'
                              }`}
                              title={typeof lead.raw.utm_campaign === 'string' ? `Campaign: ${lead.raw.utm_campaign}` : undefined}
                            >
                              {LEAD_SOURCE_LABELS[lead.source]}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500" style={{ fontFamily: 'Effra, Arial, sans-serif' }}>
                            {new Date(lead.created_at).toLocaleDateString('en-GB', {
                              timeZone: 'Asia/Dubai', day: '2-digit', month: 'short', year: 'numeric',
                            })}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => setSelectedLead(lead)}
                                className="px-4 py-1.5 rounded-lg text-white text-xs hover:opacity-90 transition-opacity"
                                style={{ fontFamily: 'Effra, Arial, sans-serif', background: '#2563eb' }}
                              >
                                View
                              </button>
                              <button
                                onClick={() => handleDeleteLead(lead)}
                                className="px-4 py-1.5 rounded-lg text-white text-xs bg-red-600 hover:opacity-90 transition-opacity"
                                style={{ fontFamily: 'Effra, Arial, sans-serif' }}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {isLoadingLeads && (
                  <div className="text-center py-12 text-gray-500" style={{ fontFamily: 'Effra, Arial, sans-serif' }}>
                    Loading leads…
                  </div>
                )}
                {!isLoadingLeads && filteredLeads.length === 0 && (
                  <div className="text-center py-12 text-gray-400" style={{ fontFamily: 'Effra, Arial, sans-serif' }}>
                    {leads.length === 0 ? 'No leads yet.' : 'No leads match your filters.'}
                  </div>
                )}
              </div>
            </div>

            {/* Results count */}
            {!isLoadingLeads && filteredLeads.length > 0 && (
              <p className="mt-3 text-sm text-gray-400" style={{ fontFamily: 'Effra, Arial, sans-serif' }}>
                Showing {filteredLeads.length} of {leads.length} total leads
              </p>
            )}
          </>
        )}
      </div>

      {/* Lead Detail Modal */}
      {selectedLead && (
        <LeadDetailModal lead={selectedLead} onClose={() => setSelectedLead(null)} onDelete={(lead) => { handleDeleteLead(lead); }} />
      )}
    </div>
  );
}

function LeadDetailModal({
  lead,
  onClose,
  onDelete,
}: {
  lead: Lead;
  onClose: () => void;
  onDelete: (lead: Lead) => void;
}) {
  const meta = LEAD_TYPES.find((t) => t.value === lead.type)!;

  const FIELD_LABELS: Record<string, string> = {
    first_name: 'First Name',
    last_name: 'Last Name',
    full_name: 'Full Name',
    email: 'Email',
    phone: 'Phone',
    message: 'Message',
    company_name: 'Company Name',
    company_size: 'Company Size',
    position: 'Position',
    time_of_purchase: 'Time of Purchase',
    model: 'Model',
    emirates: 'Emirate',
    additional_info: 'Additional Info',
    source: 'Source Tag',
    lead_source: 'Lead Source',
    utm_source: 'UTM Source',
    utm_medium: 'UTM Medium',
    utm_campaign: 'UTM Campaign',
    utm_term: 'UTM Term',
    utm_content: 'UTM Content',
    gclid: 'Google Ads Click ID',
    fbclid: 'Facebook Click ID',
    referrer: 'Referrer',
    landing_page: 'Landing Page',
    form_page: 'Form Page',
    created_at: 'Submitted At (UAE)',
  };

  const SKIP_FIELDS = new Set(['id', 'updated_at', 'lead_source']);

  const fields: [string, unknown][] = [
    ['lead_source', LEAD_SOURCE_LABELS[lead.source]],
    ...Object.entries(lead.raw).filter(([k]) => !SKIP_FIELDS.has(k)),
  ];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="p-6">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3">
              <span
                className="px-3 py-1 text-sm rounded-full text-white"
                style={{ fontFamily: 'Effra, Arial, sans-serif', background: meta.color }}
              >
                {meta.label}
              </span>
              <h2
                className="text-xl"
                style={{ fontFamily: 'Effra, Arial, sans-serif', fontWeight: 400, color: '#000000' }}
              >
                Lead Details
              </h2>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 text-xl leading-none"
            >
              ✕
            </button>
          </div>

          <dl className="space-y-4">
            {fields.map(([key, value]) => {
              if (value === null || value === undefined || value === '') return null;
              const label = FIELD_LABELS[key] || key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
              const display =
                key === 'created_at'
                  ? formatUaeDateTime(String(value))
                  : key === 'source'
                    ? (value === 'qr' ? 'QR code' : String(value))
                    : String(value);
              return (
                <div key={key} className="border-b border-gray-100 pb-3 last:border-0 last:pb-0">
                  <dt
                    className="text-xs uppercase tracking-wider text-gray-400 mb-1"
                    style={{ fontFamily: 'Effra, Arial, sans-serif' }}
                  >
                    {label}
                  </dt>
                  <dd
                    className="text-sm text-gray-900 whitespace-pre-wrap break-words"
                    style={{ fontFamily: 'Effra, Arial, sans-serif' }}
                  >
                    {display}
                  </dd>
                </div>
              );
            })}
          </dl>

          <div className="flex justify-between items-center mt-6 pt-4 border-t border-gray-100">
            <button
              onClick={() => { onDelete(lead); onClose(); }}
              className="px-5 py-2 rounded-lg text-white text-sm bg-red-600 hover:opacity-90 transition-opacity"
              style={{ fontFamily: 'Effra, Arial, sans-serif' }}
            >
              Delete Lead
            </button>
            <button
              onClick={onClose}
              className="px-5 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 transition-colors"
              style={{ fontFamily: 'Effra, Arial, sans-serif', color: '#374151' }}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
