import React from 'react';
import {
  ANTENNA_DOMAINS,
  getApplicationsForDomain,
  getBandProfilesFor,
  getConnectorsForApplication,
  getFormFactorsForDomain,
  type AntennaApplicationId,
  type AntennaDomainId,
  type AntennaFormFactorId,
  type AntennaTaxonomy,
  type BandProfileId,
} from '../rf/taxonomy';
import type { ConnectorOption } from '../storage/antennaDb';

interface TaxonomySelectorProps {
  taxonomy: AntennaTaxonomy;
  onChange: (next: AntennaTaxonomy) => void;
  compact?: boolean;
}

export const TaxonomySelector: React.FC<TaxonomySelectorProps> = ({
  taxonomy,
  onChange,
  compact = false,
}) => {
  const apps = getApplicationsForDomain(taxonomy.domain);
  const profiles = getBandProfilesFor(taxonomy.domain, taxonomy.application);
  const forms = getFormFactorsForDomain(taxonomy.domain);

  const handleDomainChange = (domain: AntennaDomainId) => {
    const nextApps = getApplicationsForDomain(domain);
    const nextApp = nextApps[0]?.id ?? 'fpv_video';
    const nextProfiles = getBandProfilesFor(domain, nextApp);
    const nextForms = getFormFactorsForDomain(domain);
    const defaultProfiles: BandProfileId[] =
      domain === 'ham'
        ? ['ham_2m', 'ham_70cm']
        : nextProfiles[0]
          ? [nextProfiles[0].id]
          : [];
    onChange({
      domain,
      application: nextApp,
      bandProfiles: defaultProfiles,
      formFactor: nextForms[0]?.id ?? 'other',
    });
  };

  const handleApplicationChange = (application: AntennaApplicationId) => {
    const validProfiles = getBandProfilesFor(taxonomy.domain, application);
    const validIds = new Set(validProfiles.map((p) => p.id));
    const kept = taxonomy.bandProfiles.filter((id) => validIds.has(id));
    onChange({
      ...taxonomy,
      application,
      bandProfiles: kept.length ? kept : validProfiles[0] ? [validProfiles[0].id] : [],
    });
  };

  const toggleProfile = (pid: BandProfileId) => {
    const exists = taxonomy.bandProfiles.includes(pid);
    const next = exists
      ? taxonomy.bandProfiles.filter((x) => x !== pid)
      : [...taxonomy.bandProfiles, pid];
    onChange({
      ...taxonomy,
      bandProfiles: next.length ? next : [pid],
    });
  };

  return (
    <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
      {/* Domain Pills */}
      <div>
        <label className="block text-[11px] text-slate-400 mb-1">Domain</label>
        <div className="flex flex-wrap gap-1">
          {ANTENNA_DOMAINS.map((d) => {
            const active = taxonomy.domain === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => handleDomainChange(d.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                  active
                    ? 'bg-sky-600 text-white border-transparent'
                    : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-500'
                }`}
              >
                {d.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Application & Form Factor */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Application / Role</label>
          <select
            value={taxonomy.application}
            onChange={(e) => handleApplicationChange(e.target.value as AntennaApplicationId)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          >
            {apps.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Construction / Form Factor</label>
          <select
            value={taxonomy.formFactor}
            onChange={(e) =>
              onChange({ ...taxonomy, formFactor: e.target.value as AntennaFormFactorId })
            }
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          >
            {forms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Band Profiles (Multi-Select) */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
          <label className="text-[11px] text-slate-400">Target Band Profile(s)</label>
          {taxonomy.domain === 'ham' && (
            <div className="flex items-center gap-1 text-[10px]">
              <button
                type="button"
                onClick={() => onChange({ ...taxonomy, bandProfiles: ['ham_2m', 'ham_70cm'] })}
                className="px-1.5 py-0.5 rounded border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/15 cursor-pointer"
              >
                Dual 2m/70cm
              </button>
              <button
                type="button"
                onClick={() =>
                  onChange({ ...taxonomy, bandProfiles: ['ham_2m', 'ham_70cm', 'pmr446'] })
                }
                className="px-1.5 py-0.5 rounded border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/15 cursor-pointer"
              >
                2m/70cm + PMR
              </button>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {profiles.map((bp) => {
            const checked = taxonomy.bandProfiles.includes(bp.id);
            return (
              <button
                key={bp.id}
                type="button"
                onClick={() => toggleProfile(bp.id)}
                className={`px-2 py-1 rounded-md text-[11px] border cursor-pointer transition-colors ${
                  checked
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300 font-semibold'
                    : 'border-slate-300 dark:border-slate-700 text-slate-500 hover:border-sky-500'
                }`}
              >
                {bp.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface ContextualConnectorSelectProps {
  value: ConnectorOption;
  onChange: (c: ConnectorOption) => void;
  application?: AntennaApplicationId;
  className?: string;
}

export const ContextualConnectorSelect: React.FC<ContextualConnectorSelectProps> = ({
  value,
  onChange,
  application,
  className = 'w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs',
}) => {
  const { primary, secondary } = getConnectorsForApplication(application);
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as ConnectorOption)}
      className={className}
    >
      <option value="">— Unspecified —</option>
      <optgroup label="Common for this application">
        {primary.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </optgroup>
      {secondary.length > 0 && (
        <optgroup label="Other connectors">
          {secondary.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </optgroup>
      )}
    </select>
  );
};
