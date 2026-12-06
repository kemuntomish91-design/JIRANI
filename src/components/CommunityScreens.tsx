import React, { useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  Crosshair,
  GraduationCap,
  HeartPulse,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { calculateDistanceKm } from '../data/jiraniData';
import {
  AfyaFacility,
  AjiraJob,
  ChatMessage,
  ElimuSchool,
  ScreenId,
  SosAlert,
  UserLocation,
} from '../types';
import { ResilientImage } from './ResilientImage';

/* --- USALAMA NEIGHBORHOOD WATCH --- */
interface UsalamaScreenProps {
  location: UserLocation | null;
  alerts: SosAlert[];
  onDetectLocation: () => void;
  onTriggerSos: (category: string, locText: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

export const UsalamaScreen: React.FC<UsalamaScreenProps> = ({
  location,
  alerts,
  onDetectLocation,
  onTriggerSos,
  onNavigate,
}) => {
  const [category, setCategory] = useState('Fire');
  const [locInput, setLocInput] = useState(location?.name ?? '');

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button
          onClick={() => onNavigate('home')}
          className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#0B1E2D] cursor-pointer"
          aria-label="Back to home"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-[#0B1E2D]">Usalama Neighborhood Watch</h1>
          <p className="text-sm text-slate-500">Share community safety notices with neighbors in your sub-county</p>
        </div>
      </div>

      <div className="grid md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-6 space-y-5">
          <div className="rounded-2xl bg-red-50 border border-red-200 p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-600 text-white flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[#0B1E2D]">Community Safety Alert</h2>
              <p className="text-xs text-slate-600">
                Posts an urgent alert to the local neighborhood board for your detected area.
              </p>
            </div>
            <button
              onClick={() => onTriggerSos('Community Alert', location?.name ?? locInput)}
              className="w-full min-h-[54px] px-6 py-3.5 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-base font-extrabold tracking-tight transition-colors cursor-pointer"
            >
              Broadcast Neighborhood Alert
            </button>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0B1E2D]">Detected Location</h2>
              <button
                onClick={onDetectLocation}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#0B1E2D] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>
            <p className="text-sm font-mono tabular-nums text-slate-600">
              {location
                ? `${location.name}${location.lat !== null ? ` (${location.lat.toFixed(4)}, ${location.lng?.toFixed(4)})` : ''}`
                : 'Location not detected yet'}
            </p>
          </div>
        </div>

        <div className="md:col-span-6 space-y-5">
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <h2 className="text-base font-bold text-[#0B1E2D]">Report a Local Issue</h2>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
            >
              <option value="Fire">Fire Hazard</option>
              <option value="Security">Suspicious Activity</option>
              <option value="Power">Power / Water Outage</option>
              <option value="Road">Road Blockage</option>
            </select>
            <input
              type="text"
              value={locInput}
              onChange={(e) => setLocInput(e.target.value)}
              placeholder="Landmark or street name"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
            />
            <button
              onClick={() => onTriggerSos(category, locInput || location?.name || '')}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B1E2D] hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
            >
              Post Neighborhood Notice
            </button>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <h2 className="text-base font-bold text-[#0B1E2D]">Local Alert Feed</h2>
            {alerts.length === 0 ? (
              <p className="text-sm text-slate-500">No active neighborhood notices reported today.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {alerts.map((alert) => (
                  <div key={alert.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-red-600">{alert.category}</span>
                      <span className="font-mono tabular-nums text-slate-400">{alert.time}</span>
                    </div>
                    <p className="text-sm font-medium text-[#0B1E2D]">{alert.message}</p>
                    <p className="text-xs text-slate-500">{alert.location}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* --- AFYA --- */
interface AfyaScreenProps {
  facilities: AfyaFacility[];
  location: UserLocation | null;
  onBook: (facilityName: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

export const AfyaScreen: React.FC<AfyaScreenProps> = ({
  facilities,
  location,
  onBook,
  onNavigate,
}) => {
  const [bookedIds, setBookedIds] = useState<string[]>([]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button
          onClick={() => onNavigate('home')}
          className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#0B1E2D] cursor-pointer"
          aria-label="Back to home"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-[#0B1E2D]">Afya Care & Clinics</h1>
          <p className="text-sm text-slate-500">Neighborhood dispensaries, pharmacies, and veterinary care</p>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-5">
        {facilities.map((f) => {
          const dist = calculateDistanceKm(location?.lat ?? null, location?.lng ?? null, f.lat, f.lng);
          const isBooked = bookedIds.includes(f.id);
          return (
            <div key={f.id} className="rounded-2xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between">
              <div>
                <ResilientImage
                  src={f.img}
                  alt={f.name}
                  className="w-full h-44 object-cover"
                  fallbackIcon={HeartPulse}
                  fallbackLabel={f.service}
                  tone="blue"
                />
                <div className="p-5 space-y-1.5">
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
                    {f.service} · {dist !== null ? `${dist} km` : 'Nearby'}
                  </p>
                  <h2 className="text-lg font-bold text-[#0B1E2D]">{f.name}</h2>
                  <p className="text-sm text-slate-600">{f.fee} · {f.desc}</p>
                </div>
              </div>
              <div className="px-5 pb-5">
                <button
                  onClick={() => {
                    if (!isBooked) {
                      setBookedIds((prev) => [...prev, f.id]);
                      onBook(f.name);
                    }
                  }}
                  className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    isBooked
                      ? 'bg-emerald-50 text-[#15803D] border border-emerald-200'
                      : 'bg-[#16A34A] hover:bg-[#15803D] text-white'
                  }`}
                >
                  {isBooked ? 'Appointment Requested' : 'Book Appointment'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* --- AJIRA --- */
interface AjiraScreenProps {
  jobs: AjiraJob[];
  location: UserLocation | null;
  onApplyJob: (id: string) => void;
  onPostJob: (title: string, pay: string, employer: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

export const AjiraScreen: React.FC<AjiraScreenProps> = ({
  jobs,
  location,
  onApplyJob,
  onPostJob,
  onNavigate,
}) => {
  const [title, setTitle] = useState('');
  const [pay, setPay] = useState('');
  const [employer, setEmployer] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !pay.trim()) return;
    onPostJob(title.trim(), pay.trim(), employer.trim() || 'Neighborhood Business');
    setTitle('');
    setPay('');
    setEmployer('');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button
          onClick={() => onNavigate('home')}
          className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#0B1E2D] cursor-pointer"
          aria-label="Back to home"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-[#0B1E2D]">Ajira Local Jobs</h1>
          <p className="text-sm text-slate-500">Apply to verified neighborhood roles or post an opening</p>
        </div>
      </div>

      <div className="grid md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-7 rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
          {jobs.map((job) => {
            const dist = calculateDistanceKm(location?.lat ?? null, location?.lng ?? null, job.lat, job.lng);
            return (
              <div key={job.id} className="p-5 flex items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Briefcase className="w-3.5 h-3.5 text-[#0B1E2D]" />
                    <span>{job.employer}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {dist !== null ? `${dist} km` : 'Local'}
                    </span>
                  </div>
                  <p className="text-base font-bold text-[#0B1E2D]">{job.title}</p>
                  <p className="text-xs font-mono tabular-nums text-[#15803D] font-semibold">{job.pay}</p>
                  <p className="text-xs text-slate-500">{job.desc}</p>
                </div>
                <button
                  onClick={() => onApplyJob(job.id)}
                  disabled={job.applied}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    job.applied
                      ? 'bg-emerald-50 text-[#15803D] border border-emerald-200'
                      : 'bg-[#0B1E2D] hover:bg-slate-800 text-white'
                  }`}
                >
                  {job.applied ? 'Applied' : 'Apply'}
                </button>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="md:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <h2 className="text-base font-bold text-[#0B1E2D]">Post a Job</h2>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Role title e.g. Shop Assistant"
            required
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="text"
            value={pay}
            onChange={(e) => setPay(e.target.value)}
            placeholder="Pay e.g. KES 18,000 / mo"
            required
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="text"
            value={employer}
            onChange={(e) => setEmployer(e.target.value)}
            placeholder="Shop / Business name"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
          />
          <button
            type="submit"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold cursor-pointer"
          >
            Publish Opening
          </button>
        </form>
      </div>
    </div>
  );
};

/* --- ELIMU --- */
interface ElimuScreenProps {
  schools: ElimuSchool[];
  location: UserLocation | null;
  onToast: (msg: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

export const ElimuScreen: React.FC<ElimuScreenProps> = ({
  schools,
  location,
  onToast,
  onNavigate,
}) => {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button
          onClick={() => onNavigate('home')}
          className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#0B1E2D] cursor-pointer"
          aria-label="Back to home"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-[#0B1E2D]">Elimu Schools & Colleges</h1>
          <p className="text-sm text-slate-500">Compare local tuition, transport routes, and admissions</p>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-5">
        {schools.map((school) => {
          const dist = calculateDistanceKm(location?.lat ?? null, location?.lng ?? null, school.lat, school.lng);
          return (
            <div key={school.id} className="rounded-2xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between">
              <div>
                <ResilientImage
                  src={school.img}
                  alt={school.name}
                  className="w-full h-44 object-cover"
                  fallbackIcon={GraduationCap}
                  fallbackLabel="Elimu"
                  tone="slate"
                />
                <div className="p-5 space-y-1.5">
                  <p className="text-xs font-mono tabular-nums text-slate-500">
                    {school.fees} · {dist !== null ? `${dist} km` : 'Nearby'}
                  </p>
                  <h2 className="text-lg font-bold text-[#0B1E2D]">{school.name}</h2>
                  <p className="text-xs text-slate-600">{school.details}</p>
                  <p className="text-xs text-slate-500">{school.desc}</p>
                </div>
              </div>
              <div className="px-5 pb-5">
                <button
                  onClick={() => onToast(`Admissions inquiry sent to ${school.name}`)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B1E2D] hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
                >
                  Request Admissions Info
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* --- TUJUANE CHAT --- */
interface TujuaneScreenProps {
  messages: ChatMessage[];
  location: UserLocation | null;
  onSendMessage: (text: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

export const TujuaneScreen: React.FC<TujuaneScreenProps> = ({
  messages,
  location,
  onSendMessage,
  onNavigate,
}) => {
  const [draft, setDraft] = useState('');

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onSendMessage(draft.trim());
    setDraft('');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <button
          onClick={() => onNavigate('home')}
          className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#0B1E2D] cursor-pointer"
          aria-label="Back to home"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-[#0B1E2D]">Tujuane Hood Chat</h1>
          <p className="text-sm text-slate-500">
            {location ? `${location.name} community channel` : 'Connect with neighbors nearby'}
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                msg.isMe
                  ? 'ml-auto bg-emerald-50 border border-emerald-200 text-[#0B1E2D]'
                  : 'bg-slate-100 text-[#0B1E2D]'
              }`}
            >
              <div className="flex items-center justify-between gap-4 text-xs text-slate-500 mb-1">
                <span className="font-semibold text-[#0B1E2D]">{msg.sender}</span>
                <span className="font-mono tabular-nums">{msg.time}</span>
              </div>
              <p className="leading-relaxed">{msg.text}</p>
            </div>
          ))}
        </div>

        <form onSubmit={handleSend} className="flex items-center gap-2 pt-3 border-t border-slate-100">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Message your neighbors..."
            className="flex-1 min-h-[46px] px-4 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
          />
          <button
            type="submit"
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
