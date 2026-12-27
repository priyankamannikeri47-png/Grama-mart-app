import React, { useState, useMemo } from 'react';
import {
  Calendar, Plus, Edit3, Trash2, Eye, RotateCcw, Upload,
  Check, X, Pin, Power, Sparkles,
} from 'lucide-react';
import {
  FestivalCampaign,
  FESTIVAL_THEME_PRESETS,
  getCurrentISTDate,
  getCampaignStatus,
  resolveActiveCampaigns,
} from '../data/festivalCalendar';
import { CATEGORY_IMAGES, categoryStripItems } from '../data/catalog';
import { GroceryImage } from './GroceryImage';

interface AdminFestivalManagerProps {
  campaigns: FestivalCampaign[];
  onSaveCampaign: (campaign: FestivalCampaign) => void;
  onToggleActive: (id: string) => void;
  onToggleOverride: (id: string) => void;
  onDeleteCampaign: (id: string) => void;
  onResetDefaults: () => void;
  onShowToast: (msg: string) => void;
}

const QUICK_SIMULATE_DATES = [
  { label: 'Today (Live IST)', value: '' },
  { label: 'Makar Sankranti (14 Jan 2027)', value: '2027-01-14' },
  { label: 'Republic Day (26 Jan 2027)', value: '2027-01-26' },
  { label: 'Holi (22 Mar 2027)', value: '2027-03-22' },
  { label: 'Ugadi (07 Apr 2027)', value: '2027-04-07' },
  { label: 'Independence Day (15 Aug 2027)', value: '2027-08-15' },
  { label: 'Ganesh Chaturthi (04 Sep 2027)', value: '2027-09-04' },
  { label: 'Dasara (09 Oct 2027)', value: '2027-10-09' },
  { label: 'Diwali (29 Oct 2027)', value: '2027-10-29' },
  { label: 'Christmas (25 Dec 2027)', value: '2027-12-25' },
  { label: 'Off-Season Default (10 Jun 2027)', value: '2027-06-10' },
];

const EMPTY_FORM: Omit<FestivalCampaign, 'schedules'> = {
  id: '',
  name: '',
  badge: 'Festival Special',
  subtitle: '',
  promoCode: '',
  discountLabel: 'Up to 25% OFF',
  targetCategory: 'Vegetables',
  keywords: ['milk', 'rice'],
  bgGradient: FESTIVAL_THEME_PRESETS[0].bgGradient,
  accentColor: FESTIVAL_THEME_PRESETS[0].accentColor,
  image: CATEGORY_IMAGES.fruits,
  priority: 85,
  active: true,
  manualOverride: false,
  startDate: getCurrentISTDate().dateStr,
  endDate: getCurrentISTDate().dateStr,
  motif: 'sparkle',
  isCustom: true,
};

export function AdminFestivalManager({
  campaigns,
  onSaveCampaign,
  onToggleActive,
  onToggleOverride,
  onDeleteCampaign,
  onResetDefaults,
  onShowToast,
}: AdminFestivalManagerProps) {
  const istNow = getCurrentISTDate();
  const [simulatedDate, setSimulatedDate] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'upcoming' | 'expired' | 'inactive'>('all');
  const [searchText, setSearchText] = useState('');
  const [previewCampaign, setPreviewCampaign] = useState<FestivalCampaign | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<FestivalCampaign, 'schedules'>>(EMPTY_FORM);
  const [keywordsText, setKeywordsText] = useState('milk, rice');
  const [formError, setFormError] = useState('');

  const evalDate = simulatedDate || istNow.dateStr;
  const resolved = useMemo(() => resolveActiveCampaigns(campaigns, evalDate), [campaigns, evalDate]);

  const filteredCampaigns = useMemo(() => {
    return campaigns
      .filter((c) => {
        if (searchText.trim()) {
          const q = searchText.toLowerCase();
          if (
            !c.name.toLowerCase().includes(q) &&
            !c.badge.toLowerCase().includes(q) &&
            !c.promoCode.toLowerCase().includes(q)
          ) {
            return false;
          }
        }
        const st = getCampaignStatus(c, evalDate);
        if (statusFilter === 'all') return true;
        if (statusFilter === 'active') return st === 'active' || st === 'override';
        return st === statusFilter;
      })
      .sort((a, b) => b.priority - a.priority);
  }, [campaigns, evalDate, statusFilter, searchText]);

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      id: `custom-${Date.now()}`,
      startDate: istNow.dateStr,
      endDate: istNow.dateStr,
    });
    setKeywordsText('rice, sugar, oil');
    setFormError('');
    setEditorOpen(true);
  };

  const openEditModal = (camp: FestivalCampaign) => {
    setEditingId(camp.id);
    setForm({
      id: camp.id,
      name: camp.name,
      badge: camp.badge,
      subtitle: camp.subtitle,
      promoCode: camp.promoCode,
      discountLabel: camp.discountLabel,
      targetCategory: camp.targetCategory,
      keywords: camp.keywords || [],
      bgGradient: camp.bgGradient,
      accentColor: camp.accentColor,
      image: camp.image,
      priority: camp.priority,
      active: camp.active,
      manualOverride: camp.manualOverride,
      startDate: camp.startDate,
      endDate: camp.endDate,
      motif: camp.motif,
      isCustom: camp.isCustom,
    });
    setKeywordsText((camp.keywords || []).join(', '));
    setFormError('');
    setEditorOpen(true);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFormError('Banner image must be smaller than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, image: reader.result as string }));
        setFormError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError('Festival name is required.');
      return;
    }
    if (!form.startDate || !form.endDate) {
      setFormError('Start and end dates are required.');
      return;
    }
    if (form.startDate > form.endDate) {
      setFormError('End date must be on or after the start date.');
      return;
    }
    if (!form.image.trim()) {
      setFormError('Please upload an image or provide a valid image URL.');
      return;
    }

    const existing = editingId ? campaigns.find((c) => c.id === editingId) : null;
    const year = Number(form.startDate.slice(0, 4)) || istNow.year;
    const updatedSchedules = existing?.schedules
      ? [
          ...existing.schedules.filter((s) => s.year !== year),
          { year, startDate: form.startDate, endDate: form.endDate },
        ].sort((a, b) => a.year - b.year)
      : [{ year, startDate: form.startDate, endDate: form.endDate }];

    const savedCampaign: FestivalCampaign = {
      ...form,
      name: form.name.trim(),
      badge: form.badge.trim() || 'Festival Special',
      subtitle: form.subtitle.trim() || 'Special festive savings delivered in 10 minutes.',
      promoCode: form.promoCode.trim().toUpperCase(),
      keywords: keywordsText.split(',').map((k) => k.trim()).filter(Boolean),
      priority: Math.max(1, Math.min(100, Number(form.priority) || 50)),
      schedules: updatedSchedules,
      isCustom: existing ? existing.isCustom : true,
    };

    onSaveCampaign(savedCampaign);
    setEditorOpen(false);
    onShowToast(editingId ? `Updated "${savedCampaign.name}".` : `Created "${savedCampaign.name}".`);
  };

  const statusStyles: Record<string, string> = {
    override: 'bg-[#FFF3CD] text-[#7A5900] border border-[#F8CB46]',
    active: 'bg-[#E8F5E9] text-[#0C831F] border border-[#0C831F]/25',
    upcoming: 'bg-blue-50 text-blue-700 border border-blue-200',
    expired: 'bg-gray-100 text-[#666666] border border-gray-200',
    inactive: 'bg-red-50 text-red-600 border border-red-200',
  };

  const statusLabels: Record<string, string> = {
    override: 'Override ON',
    active: 'Active Now',
    upcoming: 'Upcoming',
    expired: 'Expired',
    inactive: 'Inactive',
  };

  return (
    <div className="space-y-5">
      {/* Header & Actions */}
      <div className="bg-white border border-[#E8E8E8] rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-[17px] font-bold text-[#1F1F1F] flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#0C831F]" />
            Automatic Festival Banner System
          </h2>
          <p className="text-[12.5px] text-[#666666] mt-0.5">
            Timezone: <strong className="text-[#1F1F1F]">Asia/Kolkata (IST)</strong> · Live Date:{' '}
            <strong className="text-[#1F1F1F] tabular-nums">{istNow.dateStr}</strong> ({istNow.displayDate}) ·{' '}
            {campaigns.length} festivals configured
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 bg-[#0C831F] hover:bg-[#096818] text-white text-[12.5px] font-semibold px-3.5 py-2 rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Festival Campaign
          </button>
          <button
            type="button"
            onClick={() => {
              onResetDefaults();
              onShowToast('Reset to default 22-festival calendar (2025–2029).');
            }}
            className="inline-flex items-center gap-1.5 bg-white border border-[#E8E8E8] hover:border-[#0C831F] text-[#1F1F1F] text-[12.5px] font-semibold px-3 py-2 rounded-lg transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Calendar
          </button>
        </div>
      </div>

      {/* Live Preview / Date Simulator Bar */}
      <div className="bg-white border border-[#E8E8E8] rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-bold text-[#1F1F1F] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#0C831F]" />
              Automatic Selection Preview ({evalDate})
            </p>
            <p className="text-[11.5px] text-[#666666]">
              {resolved.isOverrideMode
                ? 'Manual override is active and shown first on the homepage.'
                : resolved.isFallback
                ? 'No festival is scheduled for this date — showing default Grama Mart banner.'
                : `${resolved.campaigns.length} active festival banner(s) sorted by priority.`}
            </p>
          </div>

          <select
            value={simulatedDate}
            onChange={(e) => setSimulatedDate(e.target.value)}
            aria-label="Simulate festival date"
            className="h-9 px-3 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg text-[12px] font-semibold text-[#1F1F1F] outline-none focus:border-[#0C831F]"
          >
            {QUICK_SIMULATE_DATES.map((d) => (
              <option key={d.label} value={d.value}>{d.label}</option>
            ))}
          </select>
        </div>

        {/* Mini Preview of the winning banner */}
        {resolved.campaigns[0] && (
          <div
            className="rounded-xl p-4 text-white flex items-center justify-between gap-4"
            style={{ background: resolved.campaigns[0].bgGradient }}
          >
            <div className="min-w-0">
              <p className="text-[10.5px] font-bold uppercase tracking-wide" style={{ color: resolved.campaigns[0].accentColor }}>
                {resolved.campaigns[0].badge} · Priority {resolved.campaigns[0].priority}
              </p>
              <p className="text-[16px] font-bold truncate mt-0.5">{resolved.campaigns[0].name}</p>
              <p className="text-[12px] text-white/90 line-clamp-1">{resolved.campaigns[0].subtitle}</p>
            </div>
            <img
              src={resolved.campaigns[0].image}
              alt={resolved.campaigns[0].name}
              className="w-14 h-14 rounded-lg object-cover bg-white/15 shrink-0"
            />
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(['all', 'active', 'upcoming', 'expired', 'inactive'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold capitalize whitespace-nowrap transition-colors ${
                statusFilter === st
                  ? 'bg-[#0C831F] text-white'
                  : 'bg-white border border-[#E8E8E8] text-[#444444] hover:border-[#0C831F]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Search festival or promo code..."
          className="h-9 sm:w-64 px-3 bg-white border border-[#E8E8E8] rounded-lg text-[12.5px] outline-none focus:border-[#0C831F]"
        />
      </div>

      {/* Campaign List Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {filteredCampaigns.map((camp) => {
          const st = getCampaignStatus(camp, evalDate);
          return (
            <div key={camp.id} className="bg-white border border-[#E8E8E8] rounded-xl overflow-hidden flex flex-col">
              {/* Mini theme bar */}
              <div
                className="px-3.5 py-2.5 text-white flex items-center justify-between gap-2"
                style={{ background: camp.bgGradient }}
              >
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wide opacity-90">{camp.badge}</p>
                  <h3 className="text-[14px] font-bold truncate">{camp.name}</h3>
                </div>
                <GroceryImage
                  src={camp.image}
                  fallbackSrc={CATEGORY_IMAGES.fruits}
                  alt={camp.name}
                  className="w-10 h-10 rounded-lg object-cover bg-white/20 shrink-0"
                />
              </div>

              <div className="p-3.5 flex flex-col flex-1 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded ${statusStyles[st]}`}>
                    {statusLabels[st]}
                  </span>
                  <span className="text-[11px] font-semibold text-[#666666] tabular-nums">
                    Priority: {camp.priority}
                  </span>
                </div>

                <p className="text-[12px] text-[#555555] line-clamp-2">{camp.subtitle}</p>

                <div className="text-[11px] text-[#444444] bg-[#F7F7F7] rounded-lg px-2.5 py-2 grid grid-cols-2 gap-1 tabular-nums">
                  <span>Start: <strong>{camp.startDate}</strong></span>
                  <span>End: <strong>{camp.endDate}</strong></span>
                  <span>Code: <strong>{camp.promoCode || 'None'}</strong></span>
                  <span className="truncate">Cat: <strong>{camp.targetCategory}</strong></span>
                </div>

                <div className="mt-auto pt-2 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleActive(camp.id)}
                    className={`flex-1 h-8 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors ${
                      camp.active
                        ? 'bg-[#E8F5E9] text-[#0C831F] hover:bg-red-50 hover:text-red-600'
                        : 'bg-[#F5F5F5] text-[#666666] hover:bg-[#E8F5E9] hover:text-[#0C831F]'
                    }`}
                  >
                    <Power className="w-3 h-3" />
                    {camp.active ? 'Active' : 'Off'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleOverride(camp.id)}
                    title={camp.manualOverride ? 'Remove manual override' : 'Force display on homepage'}
                    className={`flex-1 h-8 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors ${
                      camp.manualOverride
                        ? 'bg-[#F8CB46] text-[#1F1F1F]'
                        : 'bg-[#F5F5F5] text-[#444444] hover:bg-[#FFF3CD]'
                    }`}
                  >
                    <Pin className="w-3 h-3" />
                    {camp.manualOverride ? 'Pinned' : 'Override'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewCampaign(camp)}
                    aria-label="Preview banner"
                    className="h-8 w-8 rounded-lg bg-[#F5F5F5] hover:bg-[#E8F5E9] text-[#444444] hover:text-[#0C831F] flex items-center justify-center"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(camp)}
                    aria-label="Edit banner"
                    className="h-8 w-8 rounded-lg bg-[#F5F5F5] hover:bg-[#E8F5E9] text-[#444444] hover:text-[#0C831F] flex items-center justify-center"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteCampaign(camp.id);
                      onShowToast(`Deleted "${camp.name}".`);
                    }}
                    aria-label="Delete banner"
                    className="h-8 w-8 rounded-lg bg-[#F5F5F5] hover:bg-red-50 text-[#666666] hover:text-red-600 flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-[1000] bg-black/45 flex items-center justify-center p-4"
          onClick={() => setEditorOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
              <h3 className="text-[16px] font-bold text-[#1F1F1F]">
                {editingId ? 'Edit Festival Campaign' : 'Add New Festival Campaign'}
              </h3>
              <button type="button" onClick={() => setEditorOpen(false)} className="p-1 text-[#666666]">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Live preview inside editor */}
            <div
              className="rounded-xl p-4 text-white flex items-center justify-between gap-4"
              style={{ background: form.bgGradient }}
            >
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-wide" style={{ color: form.accentColor }}>
                  {form.badge || 'Festival Special'} · {form.discountLabel || 'Special Offers'}
                </p>
                <p className="text-[18px] font-bold truncate mt-0.5">{form.name || 'Festival Title Preview'}</p>
                <p className="text-[12px] text-white/90 line-clamp-2">{form.subtitle || 'Promotional message will appear here.'}</p>
              </div>
              {form.image && (
                <img src={form.image} alt="Preview" className="w-16 h-16 rounded-xl object-cover bg-white/15 shrink-0" />
              )}
            </div>

            {formError && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-[12px] font-semibold px-3 py-2 rounded-lg">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3 text-[12.5px]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#444444] mb-1">Festival Name *</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Diwali Grand Sale"
                    className="w-full h-9 px-3 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg outline-none focus:border-[#0C831F]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#444444] mb-1">Badge Label</label>
                  <input
                    type="text"
                    value={form.badge}
                    onChange={(e) => setForm({ ...form, badge: e.target.value })}
                    placeholder="e.g. Festival of Lights"
                    className="w-full h-9 px-3 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg outline-none focus:border-[#0C831F]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#444444] mb-1">Promotional Message</label>
                <textarea
                  rows={2}
                  value={form.subtitle}
                  onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                  placeholder="Describe festival discounts and relevant grocery items..."
                  className="w-full p-2.5 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg outline-none focus:border-[#0C831F]"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-[#444444] mb-1">Start Date *</label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    className="w-full h-9 px-2 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg outline-none focus:border-[#0C831F]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#444444] mb-1">End Date *</label>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    className="w-full h-9 px-2 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg outline-none focus:border-[#0C831F]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#444444] mb-1">Priority (1–100)</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })}
                    className="w-full h-9 px-2.5 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg outline-none focus:border-[#0C831F]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#444444] mb-1">Promo Code</label>
                  <input
                    type="text"
                    value={form.promoCode}
                    onChange={(e) => setForm({ ...form, promoCode: e.target.value })}
                    placeholder="FEST20"
                    className="w-full h-9 px-2.5 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg uppercase outline-none focus:border-[#0C831F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#444444] mb-1">Discount Text</label>
                  <input
                    type="text"
                    value={form.discountLabel}
                    onChange={(e) => setForm({ ...form, discountLabel: e.target.value })}
                    placeholder="Up to 30% OFF"
                    className="w-full h-9 px-2.5 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg outline-none focus:border-[#0C831F]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#444444] mb-1">Target Category</label>
                  <select
                    value={form.targetCategory}
                    onChange={(e) => setForm({ ...form, targetCategory: e.target.value })}
                    className="w-full h-9 px-2.5 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg outline-none focus:border-[#0C831F]"
                  >
                    {categoryStripItems.filter((c) => c.id !== 'All').map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#444444] mb-1">Product Keywords</label>
                  <input
                    type="text"
                    value={keywordsText}
                    onChange={(e) => setKeywordsText(e.target.value)}
                    placeholder="milk, oil, sugar"
                    className="w-full h-9 px-2.5 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg outline-none focus:border-[#0C831F]"
                  />
                </div>
              </div>

              {/* Image Upload or URL */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-[#444444] mb-1">Banner Image URL</label>
                  <input
                    type="text"
                    value={form.image}
                    onChange={(e) => setForm({ ...form, image: e.target.value })}
                    placeholder="https://... or upload image file"
                    className="w-full h-9 px-2.5 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg outline-none focus:border-[#0C831F]"
                  />
                </div>
                <label className="h-9 px-3 bg-[#E8F5E9] hover:bg-[#D4ECD6] text-[#0C831F] font-semibold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Upload Image
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
              </div>

              {/* Theme Preset Picker */}
              <div>
                <label className="block font-semibold text-[#444444] mb-1.5">Festival Theme Colors</label>
                <div className="flex flex-wrap gap-2">
                  {FESTIVAL_THEME_PRESETS.map((preset) => {
                    const selected = form.bgGradient === preset.bgGradient;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setForm({ ...form, bgGradient: preset.bgGradient, accentColor: preset.accentColor })}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-white flex items-center gap-1 border-2 ${
                          selected ? 'border-[#1F1F1F]' : 'border-transparent'
                        }`}
                        style={{ background: preset.bgGradient }}
                      >
                        {selected && <Check className="w-3 h-3" />}
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#EFEFEF]">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="h-9 px-4 rounded-lg border border-[#E8E8E8] text-[#444444] font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 px-5 rounded-lg bg-[#0C831F] hover:bg-[#096818] text-white font-bold"
                >
                  {editingId ? 'Save Changes' : 'Publish Campaign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full Preview Modal */}
      {previewCampaign && (
        <div
          className="fixed inset-0 z-[1000] bg-black/50 flex items-center justify-center p-4"
          onClick={() => setPreviewCampaign(null)}
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-2xl space-y-3">
            <div
              className="rounded-2xl p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xl"
              style={{ background: previewCampaign.bgGradient }}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: previewCampaign.accentColor }}>
                  {previewCampaign.badge} · {previewCampaign.discountLabel}
                </p>
                <h3 className="text-[24px] font-extrabold mt-1">{previewCampaign.name}</h3>
                <p className="text-[13px] text-white/90 mt-1">{previewCampaign.subtitle}</p>
                <p className="text-[11.5px] text-white/80 mt-3 tabular-nums">
                  Active Window: {previewCampaign.startDate} to {previewCampaign.endDate} (Asia/Kolkata)
                </p>
              </div>
              <img
                src={previewCampaign.image}
                alt={previewCampaign.name}
                className="w-28 h-28 rounded-xl object-cover bg-white/15 shrink-0"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewCampaign(null)}
                className="bg-white text-[#1F1F1F] text-[12.5px] font-bold px-4 py-2 rounded-lg shadow"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
