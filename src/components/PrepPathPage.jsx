import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  FaArrowDown,
  FaArrowRight,
  FaChevronDown,
  FaChevronLeft,
  FaChevronRight,
  FaChevronUp,
  FaComments,
  FaFileAlt,
  FaHistory,
  FaSpinner,
  FaTimes,
  FaTrash,
} from "react-icons/fa";
import { companyAPI, prepPathAPI } from "../utils/api";
import { useAuth } from "../utils/AuthContext";
import { consumeTestEmailFeature } from "../utils/testEmailAccess.js";
import {
  buildPrepPathCompanyCardHref,
  buildPrepPathCompanyHref,
  buildPrepPathMockInterviewHref,
  displayPrepEvidenceLabel,
  tabForPrepEvidence,
} from "../utils/prepPathCompanyFocus.js";
import { listStudyScheduleOptions } from "../utils/prepPathStudySchedule.js";
import { resolvePrepResourceLink } from "../utils/prepPathResourceLinks.js";
import {
  buildTrackedPrepDays,
  checkState,
  loadPrepProgress,
  prepPlanStorageKey,
  progressSummary,
  toggleTrackedId,
  toggleTrackedIds,
  writePrepProgress,
} from "../utils/prepPathProgress.js";
import { PLATFORM_FRESHER_ROLES } from "../constants/interviewCatalog.js";
import {
  FEATURE_CONSENT_COPY,
  FEATURE_CONSENT_IDS,
} from "../constants/featureConsents.js";
import { useFeatureConsent } from "../hooks/useFeatureConsent.js";
import { useTenantShell } from "../context/TenantShellContext.jsx";
import FeatureConsentInline from "./FeatureConsentInline.jsx";
import PaywallModal from "./PaywallPanel.jsx";
import PlatformEnhanceConfirmModal from "./platform/PlatformEnhanceConfirmModal.jsx";
import ThemedSelect from "./ThemedSelect.jsx";
import {
  PageBackButton,
  PageBackNavRow,
  PageHeroFontStyles,
  PageHeroHeader,
  pageShellInnerClass,
  pageShellOuterClassCompact,
} from "./PageBackNav.jsx";

const INPUT =
  "w-full rounded-lg border border-theme bg-theme-card px-3 py-2 text-sm text-theme-primary outline-none focus:border-theme-accent";

const LABEL = "mb-1 block text-xs font-medium text-theme-secondary whitespace-nowrap";

function normalizeSavedResumes(payload) {
  const list = Array.isArray(payload?.resumes) ? payload.resumes : [];
  const cleaned = list.filter((row) => row?.hasDigest && row?.id);
  if (cleaned.length) return cleaned;
  const single = payload?.resume;
  return single?.hasDigest && single?.id ? [single] : [];
}

function resumeOptionLabel(row) {
  const name = String(row?.resumeMeta?.fileName || "").trim() || "Saved resume";
  const when = row?.updatedAt
    ? new Date(row.updatedAt).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "";
  return when ? `${name} · ${when}` : name;
}

const PrepTrackContext = React.createContext({
  completedIds: new Set(),
  onToggleTopic: () => {},
  onToggleLeaf: () => {},
});

function PrepCheck({ state, onToggle, label }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={state === "mixed" ? "mixed" : state === "checked"}
      aria-label={label}
      data-state={state}
      onClick={onToggle}
      className="prep-check"
    />
  );
}

function PrepPathProgressBar({ done, total, percent }) {
  return (
    <section className="w-full min-w-0 rounded-2xl border border-theme bg-theme-card px-4 py-3 sm:px-5">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-xs font-semibold text-theme-primary">Prep progress</p>
        <p className="ml-auto text-right text-xs tabular-nums text-theme-secondary">
          {done} of {total} complete · {percent}%
        </p>
      </div>
      <div
        className="prep-progress-track"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="PrepPath completion"
      >
        <div className="prep-progress-fill" style={{ width: `${percent}%` }} />
      </div>
    </section>
  );
}

/** Off-platform resource links — sky blue, distinct from accent (internal) links. */
const PREP_PATH_EXTERNAL_LINK_CLASS =
  "mt-0.5 inline-block max-w-full break-all text-[10px] font-medium text-external-link underline-offset-2 hover:text-external-link-hover hover:underline";

function trackLabel(track) {
  return String(track) === "summer_internship" ? "Summer internship" : "Full-time";
}

const TRACK_OPTIONS = [
  { value: "full_time", label: "Full-time" },
  { value: "summer_internship", label: "Summer internship" },
];

const FRESHER_ROLE_OPTIONS = PLATFORM_FRESHER_ROLES.map((role) => ({
  value: role,
  label: role,
}));

/** Theme-aware track picker — matches PrepPath INPUT styling in light/dark (avoids native OS select chrome). */
function PrepPathTrackSelect({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const selected = TRACK_OPTIONS.find((o) => o.value === value) || TRACK_OPTIONS[0];

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative w-full">
      <button
        type="button"
        className={`${INPUT} flex items-center justify-between gap-2 text-left`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((p) => !p)}
      >
        <span className="truncate text-theme-primary">{selected.label}</span>
        <FaChevronDown
          className={`h-3 w-3 shrink-0 text-theme-secondary transition-transform ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden
        />
      </button>
      {open ? (
        <ul
          role="listbox"
          className="absolute z-40 mt-1 w-full overflow-hidden rounded-lg border border-theme bg-theme-card py-1 shadow-lg"
        >
          {TRACK_OPTIONS.map((opt) => {
            const active = opt.value === value;
            return (
              <li key={opt.value} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`flex w-full px-3 py-2 text-left text-sm transition-colors ${
                    active
                      ? "bg-theme-hero font-medium text-theme-primary"
                      : "text-theme-primary hover:bg-theme-hero"
                  }`}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                >
                  {opt.label}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function clampPrepNumber(value, min, max, step) {
  let n = Number(value);
  if (!Number.isFinite(n)) n = min;
  const steps = Math.round((n - min) / step);
  n = min + steps * step;
  n = Math.min(max, Math.max(min, n));
  return Number(n.toFixed(4));
}

/** Theme-aware number field — hides native spinners (they clash in dark mode). */
function PrepPathNumberField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  ariaLabel,
}) {
  const bump = (delta) => onChange(clampPrepNumber(Number(value) + delta, min, max, step));
  return (
    <div className="w-full">
      {label ? <label className={LABEL}>{label}</label> : null}
      <div className="cgpa-filter-field relative w-full">
        <input
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={ariaLabel || label}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === "") return;
            onChange(clampPrepNumber(raw, min, max, step));
          }}
          onBlur={() => onChange(clampPrepNumber(value, min, max, step))}
          className={`${INPUT} cgpa-filter-input pr-9`}
        />
        <div className="cgpa-filter-stepper">
          <button
            type="button"
            tabIndex={-1}
            aria-label={`Increase ${ariaLabel || label || "value"}`}
            onClick={() => bump(step)}
          >
            <FaChevronUp aria-hidden />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={`Decrease ${ariaLabel || label || "value"}`}
            onClick={() => bump(-step)}
          >
            <FaChevronDown aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}

function formatResumeSize(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n < 0) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function PrepPathDocumentField({
  id,
  label,
  required = false,
  optional = false,
  file,
  onChange,
  inputRef,
}) {
  const removeLabel = `Remove ${label.toLowerCase()}`;
  return (
    <div className="min-w-0 w-full">
      <div className="mb-1 flex min-w-0 items-baseline gap-1.5">
        <label className="truncate text-xs font-medium text-theme-secondary" htmlFor={id}>
          {label}
          {required ? <span className="text-theme-accent"> *</span> : null}
        </label>
        {optional ? (
          <span className="shrink-0 text-[10px] font-normal text-theme-muted">optional</span>
        ) : null}
      </div>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="sr-only"
        onChange={(e) => onChange(e.target.files?.[0] || null)}
      />
      <div
        className={`${INPUT} flex h-[38px] min-w-0 items-center gap-1.5 py-0 pl-2 pr-1 ${
          file ? "border-theme-accent/50" : ""
        }`}
      >
        <label htmlFor={id} className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 overflow-hidden">
          <FaFileAlt className="h-3.5 w-3.5 shrink-0 text-theme-accent" aria-hidden />
          <span className="min-w-0 truncate text-xs sm:text-sm">
            {file ? (
              <>
                <span className="text-theme-primary">{file.name}</span>
                {formatResumeSize(file.size) ? (
                  <span className="hidden text-theme-muted sm:inline">
                    {" "}
                    · {formatResumeSize(file.size)}
                  </span>
                ) : null}
              </>
            ) : (
              <span className="text-theme-muted">PDF / DOCX</span>
            )}
          </span>
        </label>
        {file ? (
          <button
            type="button"
            aria-label={removeLabel}
            onClick={() => {
              onChange(null);
              if (inputRef?.current) inputRef.current.value = "";
            }}
            className="shrink-0 rounded-md p-1.5 text-theme-muted hover:bg-theme-hero hover:text-theme-primary"
          >
            <FaTimes className="h-3 w-3" aria-hidden />
          </button>
        ) : (
          <label
            htmlFor={id}
            className="shrink-0 cursor-pointer rounded-md bg-theme-hero px-2 py-1 text-[10px] font-semibold text-theme-secondary hover:text-theme-primary sm:text-[11px]"
          >
            Browse
          </label>
        )}
      </div>
    </div>
  );
}

function CampusEvidenceChips({ items, companyId }) {
  const { appPath, isGeneral } = useTenantShell();
  const location = useLocation();
  const list = Array.isArray(items) ? items.filter((e) => e?.label || e?.snippet) : [];
  if (!list.length) return null;
  return (
    <div className="mt-3 flex flex-col gap-2.5">
      {list.map((ev, i) => {
        const tab = tabForPrepEvidence(ev.sourceType, { isGeneral });
        const href =
          companyId && tab
            ? buildPrepPathCompanyHref(appPath, companyId, {
                tab,
                focus: ev.snippet,
              })
            : "";
        const label = displayPrepEvidenceLabel(ev.label, { isGeneral });
        const className =
          "block rounded-lg border border-theme-accent/40 bg-theme-accent/5 px-2.5 py-2 text-[10px] leading-snug text-theme-secondary";
        const inner = (
          <>
            <span className="font-semibold text-theme-accent">{label}</span>
            {ev.snippet ? (
              <span className="mt-0.5 block break-words whitespace-pre-wrap text-theme-muted">
                “{ev.snippet}”
              </span>
            ) : null}
            {href ? (
              <span className="mt-0.5 block font-medium text-theme-accent">
                Open full item →
              </span>
            ) : null}
          </>
        );
        if (!href) {
          return (
            <div key={`${label}-${i}`} className={className} title={ev.snippet || label}>
              {inner}
            </div>
          );
        }
        return (
          <Link
            key={`${label}-${i}`}
            to={href}
            state={{ fromPrepPath: true, from: location.pathname + location.search }}
            className={`${className} cursor-pointer transition hover:border-theme-accent hover:bg-theme-accent/25 hover:text-theme-primary hover:ring-2 hover:ring-theme-accent/70`}
            title="Open this item on the company page"
          >
            {inner}
          </Link>
        );
      })}
    </div>
  );
}

function PeerDemandBanner({ peerDemand, compact = false }) {
  if (!peerDemand?.label) return null;
  const hot = Boolean(peerDemand.hot);
  return (
    <div
      className={`rounded-xl border px-3 py-2 text-sm ${
        hot
          ? "border-[color:var(--status-warning-border)] bg-[color:var(--status-warning-subtle-bg)] text-status-warning"
          : "border-theme bg-theme-hero text-theme-secondary"
      } ${compact ? "text-xs" : ""}`}
    >
      <span className={`font-semibold ${hot ? "text-status-warning" : "text-theme-primary"}`}>
        Peer demand ·{" "}
      </span>
      {peerDemand.label}
      {hot ? <span className="ml-1 font-medium">(high interest this week)</span> : null}
    </div>
  );
}

function formatPlanDate(iso) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return String(iso);
  }
}

function SlotSubtopicPoints({ items, dayFocus, companyId, appPath, isGeneral, taskTitle }) {
  const { completedIds, onToggleLeaf } = React.useContext(PrepTrackContext);
  const list = Array.isArray(items) ? items.filter((s) => s?.title) : [];
  if (!list.length) return null;
  return (
    <div className="mt-2">
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-theme-muted">
        Subtopics to cover
      </p>
      <ul className="min-w-0 space-y-3 border-l-2 border-theme-accent/50 pl-2.5 sm:space-y-2">
      {list.map((sub, idx) => {
        const resolved =
          sub.isPlatformItem
            ? null
            : resolvePrepResourceLink({
                resourceId: sub.resourceId,
                title: sub.title,
                topicTitle: sub.topicTitle || dayFocus,
                taskTitle,
                notes: sub.notes,
              });
        const linkUrl = resolved?.url || sub.linkUrl || sub.link?.url || "";
        const linkTitle = resolved?.title || sub.linkTitle || sub.link?.title || "Resource";
        const linkWhy = resolved?.why || sub.linkWhy || sub.link?.why || "";
        const platformHref =
          sub.isPlatformItem && companyId
            ? buildPrepPathCompanyHref(appPath, companyId, {
                tab: tabForPrepEvidence(sub.sourceType, { isGeneral }),
                focus: sub.platformSnippet || sub.notes,
              })
            : "";
        const showTopic =
          sub.topicTitle &&
          normTopicLabel(sub.topicTitle) !== normTopicLabel(dayFocus);
        const done = Boolean(sub.trackId) && completedIds.has(sub.trackId);
        return (
          <li key={sub.trackId || sub.key || `${sub.title}-${idx}`} className="flex min-w-0 items-start gap-2.5 text-[11px] leading-snug sm:gap-2">
            {sub.trackId ? (
              <PrepCheck
                state={done ? "checked" : "unchecked"}
                onToggle={() => onToggleLeaf(sub.trackId)}
                label={`Mark ${sub.title} complete`}
              />
            ) : null}
            <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
              <div className="min-w-0">
                {showTopic ? (
                  <span className="mb-0.5 block text-[10px] font-medium uppercase tracking-wide text-theme-muted">
                    {sub.topicTitle}
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => sub.trackId && onToggleLeaf(sub.trackId)}
                  className={`inline-block max-w-full break-words bg-transparent p-0 text-left font-medium ${
                    done ? "prep-item-done" : "text-theme-primary"
                  }`}
                >
                  {sub.title}
                </button>
                {sub.notes && !sub.isPlatformItem ? (
                  <div className="mt-0.5 break-words text-[10px] text-theme-muted">{sub.notes}</div>
                ) : sub.isPlatformItem && sub.notes ? (
                  <div className="mt-0.5 line-clamp-2 break-words text-[10px] text-theme-muted">
                    {sub.notes}
                  </div>
                ) : null}
              </div>
              {sub.minutes || sub.hours ? (
                <span className="shrink-0 font-semibold text-theme-accent">
                  {sub.minutes ? `${sub.minutes} min` : `${sub.hours}h`}
                </span>
              ) : null}
            </div>
            {platformHref ? (
              <Link
                to={platformHref}
                className="mt-0.5 inline-block max-w-full break-all text-[10px] font-medium text-theme-accent underline-offset-2 hover:underline"
              >
                {isGeneral ? "Open on company page" : "Open in campus visit data"}
              </Link>
            ) : linkUrl ? (
              <a
                href={linkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={PREP_PATH_EXTERNAL_LINK_CLASS}
                title={linkWhy || linkTitle}
              >
                {linkTitle}
              </a>
            ) : null}
            </div>
          </li>
        );
      })}
      </ul>
    </div>
  );
}

function normTopicLabel(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function DayTaskList({
  day,
  tasks,
  emptyLabel = "No tasks listed for this block.",
  companyId,
  appPath,
  isGeneral,
}) {
  const { completedIds, onToggleTopic } = React.useContext(PrepTrackContext);
  const list = Array.isArray(tasks) ? tasks : [];
  return (
    <ul className="mt-2.5 space-y-3 text-xs text-theme-secondary">
      {list.map((task, idx) => {
        const topicState = checkState(task.leafIds, completedIds);
        const topicDone = topicState === "checked";
        return (
          <li
            key={task.trackId || `${day.day}-${idx}-${task.title}`}
            className="min-w-0 rounded-lg border border-theme/50 bg-theme-card/60 px-2.5 py-2.5 sm:py-2"
          >
            <div className="flex min-w-0 items-start gap-2.5 sm:gap-2">
              {Array.isArray(task.leafIds) && task.leafIds.length ? (
                <PrepCheck
                  state={topicState}
                  onToggle={() => onToggleTopic(task.leafIds)}
                  label={`Mark ${task.title} complete`}
                />
              ) : null}
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() =>
                    Array.isArray(task.leafIds) && task.leafIds.length
                      ? onToggleTopic(task.leafIds)
                      : undefined
                  }
                  className={`inline-block max-w-full break-words bg-transparent p-0 text-left font-medium ${
                    topicDone ? "prep-item-done" : "text-theme-primary"
                  }`}
                >
                  {task.title}
                </button>
                {task.minutes ? (
                  <span className="text-theme-muted"> · {task.minutes} min</span>
                ) : null}
                {task.resourceHint ? (
                  <div className="mt-0.5 break-words text-[10px] text-theme-muted">
                    {task.resourceHint}
                  </div>
                ) : null}
                {task.notes ? (
                  <div className="mt-0.5 break-words text-[10px] text-theme-secondary">
                    {task.notes}
                  </div>
                ) : null}
                <SlotSubtopicPoints
                  items={task.subtopics}
                  dayFocus={day.focus}
                  companyId={companyId}
                  appPath={appPath}
                  isGeneral={isGeneral}
                  taskTitle={task.title}
                />
              </div>
            </div>
          </li>
        );
      })}
      {!list.length ? <li className="text-theme-muted">{emptyLabel}</li> : null}
    </ul>
  );
}

function DayPrepBox({ day, showNext, onNext, isLatest, companyId, appPath, isGeneral }) {
  const slots = Array.isArray(day.slots) ? day.slots : [];
  const useSlots = slots.length > 0;
  const hasPlatformEvidence = (Array.isArray(day.campusEvidence) ? day.campusEvidence : []).some(
    (ev) => ev?.label || ev?.snippet
  );
  const platformHeadlineSuffix = hasPlatformEvidence
    ? isGeneral
      ? " + quick look at company favourite questions and topics"
      : " + quick look at company favourite questions and topics"
    : "";

  return (
    <div
      className={`flex w-full min-w-0 flex-col rounded-2xl border-2 px-3.5 py-4 ${
        isLatest
          ? "border-theme-accent bg-theme-hero shadow-sm"
          : "border-theme-accent/45 bg-theme-card"
      }`}
      style={{ minHeight: "unset", height: "auto" }}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 break-words text-sm leading-snug text-theme-primary">
          <span className="text-base font-bold text-theme-accent">Day {day.day}:</span>
          {day.focus || platformHeadlineSuffix ? (
            <>
              {" "}
              <span className="font-medium">
                {day.focus}
                {platformHeadlineSuffix ? (
                  <span className="font-normal text-theme-secondary">{platformHeadlineSuffix}</span>
                ) : null}
              </span>
            </>
          ) : null}
        </p>
        <span className="shrink-0 pt-0.5 text-[11px] text-theme-muted">{day.hours}h</span>
      </div>

      <CampusEvidenceChips items={day.campusEvidence} companyId={companyId} />

      {useSlots ? (
        <div
          className={`mt-3.5 grid grid-cols-1 gap-4 ${
            slots.length > 1 ? "lg:grid-cols-2" : ""
          }`}
        >
          {slots.map((slot) => (
            <div
              key={`${day.day}-slot-${slot.index}`}
              className="rounded-xl border-2 border-theme-accent/55 bg-theme-card px-3 py-3"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-theme-accent">
                Slot {slot.index}
                {slot.minutes ? ` · ${slot.minutes} min` : ""}
              </p>
              <DayTaskList
                day={day}
                tasks={slot.tasks}
                companyId={companyId}
                appPath={appPath}
                isGeneral={isGeneral}
              />
            </div>
          ))}
        </div>
      ) : (
        <DayTaskList
          day={day}
          tasks={day.tasks}
          emptyLabel="No tasks listed for this day."
          companyId={companyId}
          appPath={appPath}
          isGeneral={isGeneral}
        />
      )}

      {showNext ? (
        <button
          type="button"
          onClick={onNext}
          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-theme-accent px-3 py-2 text-xs font-semibold text-white hover:opacity-90"
        >
          Next day
          <FaArrowDown className="h-3 w-3" />
        </button>
      ) : isLatest ? (
        <p className="mt-3 text-center text-[10px] font-medium uppercase tracking-wide text-theme-muted">
          Final day
        </p>
      ) : null}
    </div>
  );
}

const PREP_PATH_UNLOCKED_PREFIX = "prepPath:unlocked:";

function prepPathUnlockedStorageKey(planKey) {
  return `${PREP_PATH_UNLOCKED_PREFIX}${String(planKey || "").trim()}`;
}

function readPrepPathUnlockedDay(planKey, totalDays = 0) {
  if (!planKey) return 1;
  try {
    const raw = localStorage.getItem(prepPathUnlockedStorageKey(planKey));
    const n = Math.floor(Number(raw));
    if (!Number.isFinite(n) || n < 1) return 1;
    if (totalDays > 0) return Math.min(n, totalDays);
    return n;
  } catch {
    return 1;
  }
}

function writePrepPathUnlockedDay(planKey, day) {
  if (!planKey) return;
  try {
    localStorage.setItem(prepPathUnlockedStorageKey(planKey), String(day));
  } catch {
    // ignore quota / private browsing
  }
}

function DayByDayFlowchart({ days, planKey, companyId }) {
  const { appPath, isGeneral } = useTenantShell();
  const total = days.length;
  const [unlocked, setUnlocked] = useState(() => readPrepPathUnlockedDay(planKey, total));

  useEffect(() => {
    setUnlocked(readPrepPathUnlockedDay(planKey, total));
  }, [planKey, total]);

  useEffect(() => {
    writePrepPathUnlockedDay(planKey, unlocked);
  }, [planKey, unlocked]);

  const visibleDays = useMemo(
    () => days.filter((d) => Number(d.day) <= unlocked),
    [days, unlocked]
  );
  const canNext = unlocked < total;

  const revealNext = () => {
    if (!canNext) return;
    setUnlocked((n) => Math.min(total, n + 1));
  };

  return (
    <section className="rounded-2xl border border-theme bg-theme-card p-4 sm:p-6">
      <div>
        <h3 className="text-lg font-semibold text-theme-primary">Day-by-day flowchart</h3>
        <p className="mt-1 text-xs text-theme-muted">
          Day {unlocked} of {total} · use Next day to reveal the next full-width day below
          {days.some((d) => Array.isArray(d.slots) && d.slots.length > 1)
            ? " · hours are split into your study slots"
            : ""}
          {days.some((d) =>
            [...(d.slots || [{ tasks: d.tasks }])].some((slot) =>
              (slot.tasks || []).some((task) => (task.subtopics || []).length)
            )
          )
            ? " · each task lists the subtopics to cover · tick a topic or subtopic when you finish it"
            : " · tick a topic when you finish it"}
        </p>
      </div>

      <div className="mt-5 flex w-full min-w-0 flex-col">
        {visibleDays.map((day, idx) => {
          const dayNum = Number(day.day);
          const isLatest = dayNum === unlocked;
          const showNext = Boolean(isLatest && canNext);
          return (
            <React.Fragment key={`day-${day.day}`}>
              {idx > 0 ? (
                <div className="flex justify-center py-3 sm:py-4" aria-hidden>
                  <FaArrowDown className="h-5 w-5 text-theme-accent" />
                </div>
              ) : null}
              <DayPrepBox
                day={day}
                isLatest={isLatest}
                showNext={showNext}
                onNext={revealNext}
                companyId={companyId}
                appPath={appPath}
                isGeneral={isGeneral}
              />
            </React.Fragment>
          );
        })}
      </div>
    </section>
  );
}

function PrepPathPlanView({ plan, days = [] }) {
  const { isGeneral, appPath } = useTenantShell();
  if (!plan) return null;
  const companyId = String(plan.companyId || plan.company?._id || "").trim();
  const roadmap = plan.roadmap || {};
  const companySignals = Array.isArray(roadmap.companySignals)
    ? roadmap.companySignals
    : [];
  const motivationSlogans = Array.isArray(roadmap.motivationSlogans)
    ? roadmap.motivationSlogans
    : [];
  const flags = plan.contextFlags || {};
  const peerDemand = plan.peerDemand || null;
  const planKey = String(plan._id || `${plan.companyName}-${plan.role}-${plan.createdAt}`);
  const mockSuggestion = plan.mockSuggestion || null;
  const mockRounds = (Array.isArray(mockSuggestion?.rounds) ? mockSuggestion.rounds : []).filter(
    (round) => String(round || "").trim() !== "HR"
  );
  const mockDifficulty = String(mockSuggestion?.difficulty || "medium");
  const mockDifficultyLabel =
    mockDifficulty.charAt(0).toUpperCase() + mockDifficulty.slice(1);
  const companyCardHref =
    isGeneral && companyId ? buildPrepPathCompanyCardHref(appPath, companyId) : "";

  const signalLabel = (type) => {
    switch (String(type || "").toLowerCase()) {
      case "oa":
        return "OA";
      case "coding":
        return "Coding";
      case "interview_question":
        return "Interview Q";
      case "interview_experience":
        return "Experience";
      case "must_do":
        return "Must-do";
      case "platform_role":
        return "Platform roles";
      default:
        return "Campus data";
    }
  };

  return (
    <div className="w-full min-w-0 space-y-6 overflow-x-hidden">
      <section className="rounded-2xl border border-theme bg-theme-card p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="break-words text-xl font-semibold text-theme-primary sm:text-2xl">
              {plan.companyName || "Company"} · {plan.role}
            </h2>
            <p className="mt-1 text-sm text-theme-secondary">
              {trackLabel(plan.track)} · {plan.days} days · {plan.hoursPerDay} h/day
              {roadmap.totalHours != null ? ` · ~${roadmap.totalHours} total hours` : ""}
              {plan.studySchedule?.label ? ` · ${plan.studySchedule.label}` : ""}
              <span className="text-theme-muted"> · Fresher-focused plan</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {flags.jdProvided ? (
              <span className="rounded-full border border-theme-accent/40 bg-theme-accent/5 px-2.5 py-1 text-theme-secondary">
                JD-informed
              </span>
            ) : null}
            {flags.webAugmented ? (
              <span className="rounded-full border border-theme px-2.5 py-1 text-theme-secondary">
                Web-augmented
              </span>
            ) : null}
          </div>
        </div>

        {peerDemand?.label ? (
          <div className="mt-4">
            <PeerDemandBanner peerDemand={peerDemand} />
          </div>
        ) : null}
        {roadmap.summary ? (
          <p className="mt-4 text-sm leading-relaxed text-theme-secondary sm:text-base">
            {roadmap.summary}
          </p>
        ) : null}

        {Array.isArray(roadmap.resumeStrengths) && roadmap.resumeStrengths.length > 0 ? (
          <div className="mt-5">
            <h3 className="text-sm font-semibold text-status-success">
              Strengths for this company
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-theme-secondary">
              {roadmap.resumeStrengths.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {Array.isArray(roadmap.resumeMissing) && roadmap.resumeMissing.length > 0 ? (
          <div className="mt-4">
            <h3 className="text-sm font-semibold text-status-warning">
              Missing on the resume
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-theme-secondary">
              {roadmap.resumeMissing.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {Array.isArray(roadmap.companyExpectations) &&
        roadmap.companyExpectations.length > 0 ? (
          <div className="mt-4">
            <h3 className="text-sm font-semibold text-theme-accent">
              What the company expects most
            </h3>
            {flags.jdProvided ? (
              <p className="mt-1 text-xs text-theme-muted">
                Aligned to your uploaded JD and this company&apos;s platform data.
              </p>
            ) : null}
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-theme-secondary">
              {roadmap.companyExpectations.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {Array.isArray(roadmap.skillGaps) && roadmap.skillGaps.length > 0 ? (
          <div className="mt-4">
            <h3 className="text-sm font-semibold text-theme-primary">Skill gaps</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-theme-secondary">
              {roadmap.skillGaps.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {companySignals.length > 0 ? (
          <div className="mt-5 rounded-xl border border-theme bg-theme-hero px-4 py-3">
            <h3 className="text-sm font-semibold text-theme-primary">
              {isGeneral
                ? "From this company's platform data"
                : "From this company's campus data"}
            </h3>
            <ul className="mt-2 space-y-2 text-sm text-theme-secondary">
              {companySignals.map((sig, i) => (
                <li key={`${sig.point}-${i}`}>
                  <CampusEvidenceChips
                    items={[
                      {
                        sourceType: sig.sourceType,
                        snippet: sig.snippet || sig.point,
                        label:
                          displayPrepEvidenceLabel(sig.label, { isGeneral }) ||
                          signalLabel(sig.sourceType),
                      },
                    ]}
                    companyId={companyId}
                  />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {companyCardHref ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-theme bg-theme-card px-4 py-3 sm:px-5">
          <p className="min-w-0 text-sm text-theme-secondary">
            This plan was generated for{" "}
            <span className="font-semibold text-theme-primary">
              {plan.companyName || "this company"}
            </span>
            .
          </p>
          <Link
            to={companyCardHref}
            className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-theme-accent hover:underline"
          >
            Open company card
            <FaArrowRight className="h-3 w-3" aria-hidden />
          </Link>
        </div>
      ) : null}

      {isGeneral && mockSuggestion?.role && mockRounds.length > 0 ? (
        <section className="rounded-2xl border border-theme bg-theme-card p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-theme-primary">
                <FaComments className="h-4 w-4 shrink-0 text-theme-accent" aria-hidden />
                Suggested AI mock
              </h3>
              <p className="mt-1 text-xs text-theme-muted">
                Mapped onto this platform&apos;s mock catalog — you can still change role,
                difficulty, or rounds before starting.
              </p>
            </div>
          </div>
          <p className="mt-3 text-sm text-theme-secondary">
            <span className="font-medium text-theme-primary">{mockSuggestion.role}</span>
            {" · "}
            {mockDifficultyLabel}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {mockRounds.map((round) => (
              <span
                key={round}
                className="rounded-full border border-theme-accent/30 bg-theme-accent/5 px-2.5 py-1 text-xs font-medium text-theme-secondary"
              >
                {round}
              </span>
            ))}
          </div>
          {mockSuggestion.why ? (
            <p className="mt-3 text-sm leading-relaxed text-theme-secondary">
              {mockSuggestion.why}
            </p>
          ) : null}
          {companyId ? (
            <Link
              to={buildPrepPathMockInterviewHref(appPath, companyId, mockSuggestion)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-theme-accent px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
            >
              Open this mock
              <FaArrowRight className="h-3 w-3" aria-hidden />
            </Link>
          ) : null}
        </section>
      ) : null}

      {days.length > 0 ? (
        <DayByDayFlowchart
          days={days}
          planKey={planKey}
          companyId={companyId}
        />
      ) : null}

      {motivationSlogans.length > 0 ? (
        <section className="rounded-2xl border border-theme-accent/40 bg-theme-hero p-5 sm:p-6">
          <h3 className="text-lg font-semibold text-theme-primary">Stay motivated</h3>
          <ul className="mt-3 space-y-2">
            {motivationSlogans.map((line) => (
              <li
                key={line}
                className="rounded-lg border border-theme/60 bg-theme-card/70 px-3 py-2 text-sm italic text-theme-secondary"
              >
                “{line}”
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function StudyStylePrompt({
  days,
  hoursPerDay,
  options,
  selectedId,
  generating,
  applying,
  planReady,
  onSelect,
}) {
  const busy = applying;
  return (
    <section className="rounded-2xl border border-theme bg-theme-card p-4 sm:p-6">
      <h3 className="text-lg font-semibold text-theme-primary">How do you prefer to study?</h3>
      <p className="mt-1 text-sm text-theme-secondary">
        Your window is {days} day{Number(days) === 1 ? "" : "s"} × {hoursPerDay} h/day. Pick how to
        split each day — we&apos;ll lay the plan out in those blocks.
      </p>
      <p className="mt-2 text-xs text-theme-muted">
        {generating && !planReady
          ? "Building your PrepPath… choose a style now and we will apply it when the plan is ready."
          : planReady
            ? "Plan is ready. Choose a style to open your day-by-day path."
            : "Choose a study style."}
      </p>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {options.map((option) => {
          const selected = option.id === selectedId;
          return (
            <button
              key={option.id}
              type="button"
              disabled={busy}
              onClick={() => onSelect(option)}
              className={`rounded-xl border px-4 py-3 text-left transition-opacity disabled:cursor-not-allowed disabled:opacity-60 ${
                selected
                  ? "border-theme-accent bg-theme-accent/10"
                  : "border-theme bg-theme-hero hover:border-theme-accent/50"
              }`}
            >
              <span className="block text-sm font-semibold text-theme-primary">
                {option.label}
              </span>
              <span className="mt-1 block text-xs text-theme-secondary">{option.detail}</span>
            </button>
          );
        })}
      </div>
      {applying ? (
        <p className="mt-4 inline-flex items-center gap-2 text-sm text-theme-secondary">
          <FaSpinner className="animate-spin" /> Laying out your slots…
        </p>
      ) : null}
    </section>
  );
}

function PrepPathPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isGeneral, appPath } = useTenantShell();
  const { user, setUser } = useAuth();
  const {
    needsConsent: needsFeatureConsent,
    ensureAccepted: ensureFeatureConsent,
    busy: featureConsentBusy,
    error: featureConsentError,
    setError: setFeatureConsentError,
  } = useFeatureConsent();
  const prepPathConsentNeeded =
    isGeneral && needsFeatureConsent(FEATURE_CONSENT_IDS.PREP_PATH);
  const prepPathConsentCopy = FEATURE_CONSENT_COPY[FEATURE_CONSENT_IDS.PREP_PATH];
  const [prepPathConsentChecked, setPrepPathConsentChecked] = useState(false);
  const suggestRootRef = useRef(null);
  const companiesLoadPromiseRef = useRef(null);

  const [companies, setCompanies] = useState([]);
  const [companiesLoading, setCompaniesLoading] = useState(false);
  const [companiesLoaded, setCompaniesLoaded] = useState(false);
  const [companyQuery, setCompanyQuery] = useState("");
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [suggestOpen, setSuggestOpen] = useState(false);

  const [role, setRole] = useState("");
  const [track, setTrack] = useState("full_time");
  const [days, setDays] = useState(5);
  const [hoursPerDay, setHoursPerDay] = useState(2);
  const [resumeFile, setResumeFile] = useState(null);
  const [jdFile, setJdFile] = useState(null);
  const resumeInputRef = useRef(null);
  const jdInputRef = useRef(null);
  const [savedResumes, setSavedResumes] = useState([]);
  const [selectedResumeId, setSelectedResumeId] = useState("");
  /** null = undecided when a saved digest exists; true = reuse; false = upload new */
  const [reuseSavedResume, setReuseSavedResume] = useState(null);

  const [quota, setQuota] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [activePlan, setActivePlan] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [paywallMessage, setPaywallMessage] = useState("");
  const [paywallFeature, setPaywallFeature] = useState("prep_path");
  const [paywallCategoryId, setPaywallCategoryId] = useState("");
  const [loadingPlanId, setLoadingPlanId] = useState("");
  const [confirmDeletePlan, setConfirmDeletePlan] = useState(null);
  const [deletingPlanId, setDeletingPlanId] = useState("");
  const [formPeerDemand, setFormPeerDemand] = useState(null);
  const [studyPromptOpen, setStudyPromptOpen] = useState(false);
  const [pendingPlan, setPendingPlan] = useState(null);
  const [selectedStudyOption, setSelectedStudyOption] = useState(null);
  const [applyingSchedule, setApplyingSchedule] = useState(false);
  const selectedStudyOptionRef = useRef(null);

  const filteredCompanies = useMemo(() => {
    const q = companyQuery.trim().toLocaleLowerCase("en");
    const list = Array.isArray(companies) ? companies : [];
    if (!q) return list.slice(0, 12);
    return list
      .filter((c) => String(c?.name || "").toLocaleLowerCase("en").includes(q))
      .slice(0, 12);
  }, [companies, companyQuery]);

  const studyOptions = useMemo(
    () => listStudyScheduleOptions(hoursPerDay),
    [hoursPerDay]
  );

  const planKey = prepPlanStorageKey(activePlan);
  const tracked = useMemo(
    () => buildTrackedPrepDays(activePlan, { isGeneral }),
    [activePlan, isGeneral]
  );
  const leafKey = useMemo(
    () => tracked.topics.map((topic) => topic.leafIds.join("\u0001")).join("\u0002"),
    [tracked.topics]
  );
  const progressLoadKey = planKey ? `${planKey}::${leafKey}` : "";
  const [completedIds, setCompletedIds] = useState(() => new Set());
  const [progressLoadKeySeen, setProgressLoadKeySeen] = useState("");
  if (progressLoadKey !== progressLoadKeySeen) {
    setProgressLoadKeySeen(progressLoadKey);
    setCompletedIds(planKey ? loadPrepProgress(planKey, tracked.topics) : new Set());
  }
  const progress = useMemo(
    () => progressSummary(tracked.topics, completedIds),
    [tracked.topics, completedIds]
  );
  const showProgress = Boolean(activePlan) && !studyPromptOpen && progress.total > 0;

  const onToggleTopic = useCallback(
    (leafIds) => {
      if (!planKey || !Array.isArray(leafIds) || !leafIds.length) return;
      setCompletedIds((prev) => {
        const next = toggleTrackedIds(leafIds, prev);
        writePrepProgress(planKey, next);
        return next;
      });
    },
    [planKey]
  );
  const onToggleLeaf = useCallback(
    (id) => {
      if (!planKey || !id) return;
      setCompletedIds((prev) => {
        const next = toggleTrackedId(id, prev);
        writePrepProgress(planKey, next);
        return next;
      });
    },
    [planKey]
  );
  const trackValue = useMemo(
    () => ({ completedIds, onToggleTopic, onToggleLeaf }),
    [completedIds, onToggleTopic, onToggleLeaf]
  );

  const ensureCompanyNames = useCallback(async () => {
    if (companiesLoaded) return;
    if (companiesLoadPromiseRef.current) return companiesLoadPromiseRef.current;

    setCompaniesLoading(true);
    const p = (async () => {
      try {
        const res = await companyAPI.getCompanyNames();
        const list = Array.isArray(res?.data) ? res.data : [];
        setCompanies(
          list
            .map((c) => ({
              id: String(c._id || c.id || ""),
              name: String(c.name || "").trim(),
            }))
            .filter((c) => c.id && c.name)
            .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }))
        );
        setCompaniesLoaded(true);
      } catch (err) {
        setError(err?.response?.data?.error || "Failed to load company list.");
      } finally {
        setCompaniesLoading(false);
        companiesLoadPromiseRef.current = null;
      }
    })();
    companiesLoadPromiseRef.current = p;
    return p;
  }, [companiesLoaded]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const planIdFromUrl = String(searchParams.get("plan") || "").trim();
        const [quotaRes, plansRes, planRes, resumeRes] = await Promise.all([
          prepPathAPI.getQuota(isGeneral ? { scope: "platform" } : {}),
          prepPathAPI.listPlans(),
          planIdFromUrl ? prepPathAPI.getPlan(planIdFromUrl).catch(() => null) : Promise.resolve(null),
          prepPathAPI.getResumeDigest().catch(() => null),
        ]);
        if (cancelled) return;
        setQuota(quotaRes?.data?.quota || null);
        setHistory(Array.isArray(plansRes?.data?.plans) ? plansRes.data.plans : []);
        if (planRes?.data?.plan) setActivePlan(planRes.data.plan);
        const resumes = normalizeSavedResumes(resumeRes?.data);
        setSavedResumes(resumes);
        setSelectedResumeId(resumes[0]?.id || "");
        setReuseSavedResume(resumes.length ? true : null);
      } catch (err) {
        if (!cancelled) {
          setError(err?.response?.data?.error || "Failed to load PrepPath.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // Restore a specific plan from ?plan= only on first mount / tenant change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGeneral]);

  useEffect(() => {
    const planId = String(activePlan?._id || "").trim();
    const current = String(searchParams.get("plan") || "").trim();
    if (!planId) return;
    if (current === planId) return;
    const next = new URLSearchParams(searchParams);
    next.set("plan", planId);
    setSearchParams(next, { replace: true });
  }, [activePlan?._id, searchParams, setSearchParams]);

  useEffect(() => {
    const companyId = selectedCompany?.id;
    if (!companyId) {
      setFormPeerDemand(null);
      return undefined;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await prepPathAPI.getPeerDemand(companyId);
        if (!cancelled) setFormPeerDemand(res?.data?.peerDemand || null);
      } catch {
        if (!cancelled) setFormPeerDemand(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedCompany?.id]);

  useEffect(() => {
    const onDoc = (e) => {
      if (suggestRootRef.current && !suggestRootRef.current.contains(e.target)) {
        setSuggestOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  useEffect(() => {
    if (!historyOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setHistoryOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [historyOpen]);

  useEffect(() => {
    if (String(searchParams.get("history") || "") !== "1") return;
    setHistoryOpen(true);
    const next = new URLSearchParams(searchParams);
    next.delete("history");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const openHistoryPlan = async (planId) => {
    setLoadingPlanId(String(planId));
    setError("");
    try {
      const res = await prepPathAPI.getPlan(planId);
      setActivePlan(res?.data?.plan || null);
      setStudyPromptOpen(false);
      setPendingPlan(null);
      setHistoryOpen(false);
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to open plan.");
    } finally {
      setLoadingPlanId("");
    }
  };

  const requestDeleteHistoryPlan = useCallback((plan) => {
    const id = String(plan?._id || "").trim();
    if (!id) return;
    setConfirmDeletePlan({
      id,
      label: `${plan.companyName || "Plan"} · ${trackLabel(plan.track)} · ${plan.role || ""}`.trim(),
    });
  }, []);

  const confirmDeleteHistoryPlan = useCallback(async () => {
    const planId = String(confirmDeletePlan?.id || "").trim();
    if (!planId || deletingPlanId) return;
    setDeletingPlanId(planId);
    setError("");
    try {
      const res = await prepPathAPI.deletePlan(planId);
      const nextHistory = Array.isArray(res?.data?.plans) ? res.data.plans : [];
      setHistory(nextHistory);

      if (String(activePlan?._id || "") === planId) {
        setActivePlan(null);
        setStudyPromptOpen(false);
        setPendingPlan(null);
        setSelectedStudyOption(null);
        selectedStudyOptionRef.current = null;
      }
      if (String(pendingPlan?._id || "") === planId) {
        setPendingPlan(null);
        setStudyPromptOpen(false);
        setSelectedStudyOption(null);
        selectedStudyOptionRef.current = null;
      }

      try {
        if (typeof localStorage !== "undefined") {
          localStorage.removeItem(`prepPath:progress:${planId}`);
        }
      } catch {
        /* ignore local storage failures */
      }

      try {
        const q = await prepPathAPI.getQuota(isGeneral ? { scope: "platform" } : {});
        if (q?.data?.quota) setQuota(q.data.quota);
      } catch {
        /* keep existing quota if refresh fails */
      }

      setConfirmDeletePlan(null);
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to delete PrepPath plan.");
      setConfirmDeletePlan(null);
    } finally {
      setDeletingPlanId("");
    }
  }, [
    activePlan?._id,
    confirmDeletePlan,
    deletingPlanId,
    isGeneral,
    pendingPlan?._id,
  ]);

  const applyingScheduleRef = useRef(false);

  const applyStudyChoice = useCallback(async (plan, option) => {
    const planId = String(plan?._id || "").trim();
    if (!planId || !option) return;
    if (applyingScheduleRef.current) return;
    applyingScheduleRef.current = true;
    setApplyingSchedule(true);
    setError("");
    try {
      const res = await prepPathAPI.applySchedule(planId, {
        style: option.style,
        slotMinutes: option.slotMinutes,
        slotsPerDay: option.slotsPerDay,
      });
      setActivePlan(res?.data?.plan || plan);
      setStudyPromptOpen(false);
      setPendingPlan(null);
      setSelectedStudyOption(null);
      selectedStudyOptionRef.current = null;
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to save study style.");
    } finally {
      applyingScheduleRef.current = false;
      setApplyingSchedule(false);
    }
  }, []);

  const onPickStudyOption = useCallback(
    (option) => {
      setSelectedStudyOption(option);
      selectedStudyOptionRef.current = option;
      if (pendingPlan) {
        applyStudyChoice(pendingPlan, option);
      }
    },
    [pendingPlan, applyStudyChoice]
  );

  const onGenerate = async (e) => {
    e.preventDefault();
    setError("");
    setFeatureConsentError("");
    if (!selectedCompany?.id) {
      setError("Pick a company from the list.");
      return;
    }
    if (!role.trim()) {
      setError(isGeneral ? "Select a fresher role." : "Enter the target role.");
      return;
    }
    if (isGeneral && !PLATFORM_FRESHER_ROLES.includes(role)) {
      setError("Select a fresher role from the list.");
      return;
    }
    if (track !== "full_time" && track !== "summer_internship") {
      setError("Choose Full-time or Summer internship.");
      return;
    }
    const hasSavedResumes = savedResumes.length > 0;
    const usingSavedResume = Boolean(hasSavedResumes && reuseSavedResume === true);
    if (hasSavedResumes && reuseSavedResume == null) {
      setError("Choose whether to reuse a saved resume or upload a new one.");
      return;
    }
    if (usingSavedResume && !selectedResumeId) {
      setError("Select which saved resume to use.");
      return;
    }
    if (!usingSavedResume && !resumeFile) {
      setError("Upload a PDF or DOCX resume.");
      return;
    }
    if (!jdFile) {
      setError("Upload a PDF or DOCX job description.");
      return;
    }
    if (prepPathConsentNeeded && !prepPathConsentChecked) {
      setError("Accept the PrepPath resume & JD consent to generate a plan.");
      return;
    }
    const dayCount = Math.round(Number(days));
    if (!Number.isFinite(dayCount) || dayCount < 1 || dayCount > 5) {
      setError("Days must be between 1 and 5.");
      return;
    }
    const hpd = Number(hoursPerDay);
    if (!Number.isFinite(hpd) || hpd < 0.5 || hpd > 16) {
      setError("Hours per day must be between 0.5 and 16.");
      return;
    }
    if (quota && quota.unlimited !== true && Number(quota.remaining) <= 0) {
      if (isGeneral) {
        setPaywallMessage(
          "Your free PrepPath plans have been used. Unlock PrepPath to generate more plans."
        );
        setPaywallFeature("prep_path");
        setPaywallCategoryId("");
        setPaywallOpen(true);
        return;
      }
      setError("Daily PrepPath limit reached. Try again tomorrow (IST).");
      return;
    }

    if (prepPathConsentNeeded) {
      const ok = await ensureFeatureConsent(FEATURE_CONSENT_IDS.PREP_PATH);
      if (!ok) {
        setError("Could not save PrepPath consent. Please try again.");
        return;
      }
    }

    const autoOption = studyOptions.length === 1 ? studyOptions[0] : null;
    selectedStudyOptionRef.current = autoOption;
    setSelectedStudyOption(autoOption);
    setPendingPlan(null);
    setStudyPromptOpen(true);
    setGenerating(true);
    try {
      const res = await prepPathAPI.generate({
        companyId: selectedCompany.id,
        role: role.trim(),
        track,
        days,
        hoursPerDay,
        jdFile,
        ...(usingSavedResume
          ? { reuseResumeDigest: true, resumeDigestId: selectedResumeId }
          : { resumeFile }),
        ...(isGeneral ? { scope: "platform" } : {}),
      });
      const plan = res?.data?.plan || null;
      if (isGeneral) consumeTestEmailFeature(user, setUser, "prepRemaining");
      if (res?.data?.peerDemand) setFormPeerDemand(res.data.peerDemand);
      if (res?.data?.quota) setQuota(res.data.quota);
      const [plansRes, resumeRes] = await Promise.all([
        prepPathAPI.listPlans(),
        prepPathAPI.getResumeDigest().catch(() => null),
      ]);
      setHistory(Array.isArray(plansRes?.data?.plans) ? plansRes.data.plans : []);
      const resumes = normalizeSavedResumes(resumeRes?.data);
      setSavedResumes(resumes);
      setSelectedResumeId(resumes[0]?.id || "");
      setReuseSavedResume(resumes.length ? true : null);
      setResumeFile(null);
      setJdFile(null);
      if (resumeInputRef.current) resumeInputRef.current.value = "";
      if (jdInputRef.current) jdInputRef.current.value = "";
      setPendingPlan(plan);
      const choice = selectedStudyOptionRef.current;
      if (plan && choice) {
        await applyStudyChoice(plan, choice);
      }
    } catch (err) {
      setStudyPromptOpen(false);
      setPendingPlan(null);
      setSelectedStudyOption(null);
      selectedStudyOptionRef.current = null;
      const paywall = err?.response?.status === 402;
      if (isGeneral && paywall) {
        const data = err?.response?.data || {};
        setPaywallMessage(
          data.error ||
            "Unlock this company or PrepPath to generate a plan."
        );
        setPaywallFeature(data.feature || "prep_path");
        setPaywallCategoryId(data.categoryId || "");
        setPaywallOpen(true);
      } else {
        setError(
          err?.response?.data?.error ||
            (err?.code === "ECONNABORTED"
              ? "Generation timed out. Please try again."
              : "Failed to generate PrepPath plan.")
        );
      }
      try {
        const q = await prepPathAPI.getQuota(isGeneral ? { scope: "platform" } : {});
        if (q?.data?.quota) setQuota(q.data.quota);
      } catch {
        /* ignore */
      }
    } finally {
      setGenerating(false);
    }
  };

  const isIdleEmpty = !activePlan && !studyPromptOpen;

  return (
    <div className={`relative min-h-screen ${pageShellOuterClassCompact}`}>
      <PageHeroFontStyles />
      <div className={`${pageShellInnerClass} max-w-none`}>
        <PageBackNavRow>
          <PageBackButton onClick={() => navigate(-1)} label="Back" />
        </PageBackNavRow>

        <PageHeroHeader subtitle="Personal interview prep roadmap from your resume, company campus data, and a careful AI coach.">
          PrepPath
        </PageHeroHeader>

        <div
          className={
            isIdleEmpty
              ? "flex min-h-[min(38rem,calc(100dvh-12rem))] items-center justify-center"
              : "w-full space-y-5"
          }
        >
          <div className={isIdleEmpty ? "w-full" : "w-full space-y-5"}>
            {/* Single-row inputs */}
            <section className="w-full rounded-2xl border border-theme bg-theme-card p-4 sm:p-5">
              {quota ? (
                <div className="mb-3 flex justify-end">
                  <span className="text-xs text-theme-secondary">
                    {quota.unlimited
                      ? isGeneral
                        ? quota.adminBypass
                          ? "PrepPath · unlimited (admin)"
                          : "PrepPath (paid)"
                        : `Generated today: ${quota.used}`
                      : isGeneral
                        ? quota.monthly
                          ? `${quota.remaining} of ${quota.limit} PrepPath plans left this month`
                          : quota.remaining > 0
                            ? `${quota.remaining} free PrepPath${
                                quota.remaining === 1 ? "" : "s"
                              } remaining`
                            : "Free PrepPath used"
                        : `Today: ${quota.used}/${quota.limit} used · ${quota.remaining} left`}
                  </span>
                </div>
              ) : null}

              <form onSubmit={onGenerate}>
                <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-end">
                  <div ref={suggestRootRef} className="relative min-w-0 flex-1">
                    <label className={LABEL}>
                      Company <span className="text-theme-accent">*</span>
                    </label>
                    <input
                      className={INPUT}
                      value={companyQuery}
                      onChange={(e) => {
                        setCompanyQuery(e.target.value);
                        setSelectedCompany(null);
                        setFormPeerDemand(null);
                        setSuggestOpen(true);
                        ensureCompanyNames();
                      }}
                      onFocus={() => {
                        setSuggestOpen(true);
                        ensureCompanyNames();
                      }}
                      placeholder="Search company"
                      autoComplete="off"
                    />
                    {suggestOpen && companiesLoading && !companiesLoaded ? (
                      <div className="absolute z-30 mt-1 w-full rounded-lg border border-theme bg-theme-card px-3 py-2 text-xs text-theme-muted shadow-lg">
                        Loading companies…
                      </div>
                    ) : null}
                    {suggestOpen && !companiesLoading && filteredCompanies.length > 0 ? (
                      <ul className="absolute z-30 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-theme bg-theme-card shadow-lg">
                        {filteredCompanies.map((c) => (
                          <li key={c.id}>
                            <button
                              type="button"
                              className="w-full px-3 py-2 text-left text-sm text-theme-primary hover:bg-theme-hero"
                              onClick={() => {
                                setSelectedCompany(c);
                                setCompanyQuery(c.name);
                                setSuggestOpen(false);
                              }}
                            >
                              {c.name}
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {suggestOpen &&
                    companiesLoaded &&
                    !companiesLoading &&
                    companyQuery.trim() &&
                    filteredCompanies.length === 0 ? (
                      <div className="absolute z-30 mt-1 w-full rounded-lg border border-theme bg-theme-card px-3 py-2 text-xs text-theme-muted shadow-lg">
                        No matching companies
                      </div>
                    ) : null}
                  </div>

                  <div
                    className={`min-w-0 ${isGeneral ? "flex-1 sm:min-w-[220px] xl:min-w-[260px]" : "flex-[0.9]"}`}
                  >
                    <label className={LABEL}>
                      {isGeneral ? "Fresher role" : "Role"}{" "}
                      <span className="text-theme-accent">*</span>
                    </label>
                    {isGeneral ? (
                      <ThemedSelect
                        ariaLabel="Fresher role"
                        value={role}
                        onChange={setRole}
                        placeholder="Select a role"
                        options={FRESHER_ROLE_OPTIONS}
                        triggerSurface="input"
                      />
                    ) : (
                      <input
                        className={INPUT}
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        placeholder="e.g. SDE / Backend"
                        maxLength={120}
                      />
                    )}
                  </div>

                  <div className="w-full sm:w-44 xl:w-44">
                    <label className={LABEL}>
                      Track <span className="text-theme-accent">*</span>
                    </label>
                    <PrepPathTrackSelect value={track} onChange={setTrack} />
                  </div>

                  <div className="w-full sm:w-24 xl:w-24">
                    <PrepPathNumberField
                      label="Days"
                      value={days}
                      min={1}
                      max={5}
                      step={1}
                      onChange={setDays}
                    />
                  </div>

                  <div className="w-full sm:w-28 xl:w-28">
                    <PrepPathNumberField
                      label="Hrs / day"
                      value={hoursPerDay}
                      min={0.5}
                      max={16}
                      step={0.5}
                      onChange={setHoursPerDay}
                    />
                  </div>
                </div>

                {savedResumes.length ? (
                  <div className="rounded-xl border border-theme bg-theme-app/40 px-3 py-3">
                    <p className="text-xs font-semibold text-theme-primary">
                      {savedResumes.length === 1
                        ? "Saved resume available"
                        : `${savedResumes.length} saved resumes`}
                    </p>
                    <p className="mt-1 text-[11px] text-theme-secondary">
                      Reuse a resume from your profile, or upload a new one (each new upload is kept).
                      Job descriptions are always uploaded fresh and are not stored.
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReuseSavedResume(true);
                          setResumeFile(null);
                          if (!selectedResumeId && savedResumes[0]?.id) {
                            setSelectedResumeId(savedResumes[0].id);
                          }
                          if (resumeInputRef.current) resumeInputRef.current.value = "";
                        }}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          reuseSavedResume === true
                            ? "bg-theme-accent text-white"
                            : "border border-theme text-theme-primary hover:bg-theme-accent/5"
                        }`}
                      >
                        Use saved resume
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReuseSavedResume(false);
                        }}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          reuseSavedResume === false
                            ? "bg-theme-accent text-white"
                            : "border border-theme text-theme-primary hover:bg-theme-accent/5"
                        }`}
                      >
                        Upload new resume
                      </button>
                    </div>
                    {reuseSavedResume === true ? (
                      <div className="mt-3 space-y-2">
                        {savedResumes.map((row) => {
                          const selected = selectedResumeId === row.id;
                          return (
                            <button
                              key={row.id}
                              type="button"
                              onClick={() => setSelectedResumeId(row.id)}
                              className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left transition ${
                                selected
                                  ? "border-theme-accent bg-theme-accent/10 text-theme-primary"
                                  : "border-theme text-theme-secondary hover:bg-theme-accent/5"
                              }`}
                            >
                              <span className="min-w-0 truncate text-xs font-medium">
                                {resumeOptionLabel(row)}
                              </span>
                              <span
                                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                                  selected ? "bg-theme-accent" : "bg-theme-muted/40"
                                }`}
                                aria-hidden
                              />
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
                    {!(savedResumes.length && reuseSavedResume === true) ? (
                      <PrepPathDocumentField
                        id="prep-path-resume"
                        label="Resume"
                        required
                        file={resumeFile}
                        onChange={(file) => {
                          setReuseSavedResume(savedResumes.length ? false : null);
                          setResumeFile(file);
                        }}
                        inputRef={resumeInputRef}
                      />
                    ) : (
                      <div className="min-w-0 w-full">
                        <p className="mb-1 text-xs font-medium text-theme-secondary">
                          Resume <span className="text-theme-accent">*</span>
                        </p>
                        <div className={`${INPUT} flex h-[38px] items-center px-3 text-xs text-theme-secondary`}>
                          Using saved resume
                          {selectedResumeId
                            ? ` · ${
                                resumeOptionLabel(
                                  savedResumes.find((r) => r.id === selectedResumeId) ||
                                    savedResumes[0]
                                )
                              }`
                            : ""}
                        </div>
                      </div>
                    )}
                    <PrepPathDocumentField
                      id="prep-path-jd"
                      label="Job description"
                      required
                      file={jdFile}
                      onChange={setJdFile}
                      inputRef={jdInputRef}
                    />
                  </div>

                  <div className="w-full shrink-0 sm:w-auto">
                    <label className={`${LABEL} invisible hidden sm:block`}>Go</label>
                    <button
                      type="submit"
                      disabled={
                        generating ||
                        featureConsentBusy ||
                        studyPromptOpen ||
                        applyingSchedule ||
                        (prepPathConsentNeeded && !prepPathConsentChecked) ||
                        (quota &&
                          quota.unlimited !== true &&
                          Number(quota.remaining) <= 0)
                      }
                      className="inline-flex h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-theme-accent px-3 text-xs font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-60 sm:w-[6.75rem]"
                    >
                      {generating || featureConsentBusy ? (
                        <>
                          <FaSpinner className="h-3 w-3 animate-spin" /> …
                        </>
                      ) : (
                        "Generate"
                      )}
                    </button>
                  </div>
                </div>

                {prepPathConsentNeeded ? (
                  <div className="mt-3 min-w-0 w-full">
                    <FeatureConsentInline
                      title={prepPathConsentCopy.title}
                      summary={prepPathConsentCopy.summary}
                      checkboxLabel={prepPathConsentCopy.checkboxLabel}
                      checked={prepPathConsentChecked}
                      onCheckedChange={setPrepPathConsentChecked}
                      disabled={generating || featureConsentBusy}
                      error={featureConsentError}
                    />
                  </div>
                ) : null}
                </div>

                {formPeerDemand?.label ? (
                  <div className="mt-3">
                    <PeerDemandBanner peerDemand={formPeerDemand} compact />
                  </div>
                ) : null}

                {!selectedCompany && companyQuery ? (
                  <p className="mt-2 text-xs text-theme-muted">
                    Pick a company from the dropdown.
                  </p>
                ) : null}

                {error ? (
                  <p className="mt-3 rounded-lg border border-[color:var(--status-danger-border)] bg-[color:var(--status-danger-subtle-bg)] px-3 py-2 text-sm text-status-danger">
                    {error}
                  </p>
                ) : null}
              </form>
            </section>

            {showProgress ? (
              <PrepPathProgressBar
                done={progress.done}
                total={progress.total}
                percent={progress.percent}
              />
            ) : null}

            {!isIdleEmpty ? (
            <div className="w-full pb-10">
              {studyPromptOpen ? (
                <StudyStylePrompt
                  days={days}
                  hoursPerDay={hoursPerDay}
                  options={studyOptions}
                  selectedId={selectedStudyOption?.id}
                  generating={generating}
                  applying={applyingSchedule}
                  planReady={Boolean(pendingPlan)}
                  onSelect={onPickStudyOption}
                />
              ) : activePlan ? (
                <PrepTrackContext.Provider value={trackValue}>
                  <PrepPathPlanView plan={activePlan} days={tracked.days} />
                </PrepTrackContext.Provider>
              ) : null}
            </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* History edge tab (left) */}
      <button
        type="button"
        onClick={() => setHistoryOpen(true)}
        className={`fixed left-0 top-1/2 z-40 flex -translate-y-1/2 flex-col items-center gap-1 rounded-r-xl border border-l-0 border-theme bg-theme-card px-2 py-4 text-theme-accent shadow-lg transition-transform hover:bg-theme-hero ${
          historyOpen ? "pointer-events-none -translate-x-full opacity-0" : ""
        }`}
        title="Open previous roadmaps"
        aria-label="Open previous roadmaps"
      >
        <FaHistory className="h-4 w-4" />
        <FaChevronRight className="h-3.5 w-3.5" />
        <span
          className="mt-1 text-[10px] font-semibold uppercase tracking-wider"
          style={{ writingMode: "vertical-rl" }}
        >
          History
        </span>
      </button>

      {/* History sidebar overlay */}
      {historyOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/35"
          aria-label="Close history"
          onClick={() => setHistoryOpen(false)}
        />
      ) : null}

      <aside
        className={`fixed left-0 top-0 z-50 flex h-full w-[min(22rem,90vw)] flex-col rounded-none border-r border-theme bg-theme-card shadow-2xl transition-transform duration-300 ease-out ${
          historyOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-hidden={!historyOpen}
      >
        <div className="flex items-center justify-between gap-2 border-b border-theme px-3 py-2.5">
          <div>
            <h3 className="text-sm font-semibold text-theme-primary">Previous roadmaps</h3>
            <p className="text-xs text-theme-muted">Last 10 · older kept</p>
          </div>
          <button
            type="button"
            onClick={() => setHistoryOpen(false)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-theme text-theme-secondary hover:bg-theme-hero"
            aria-label="Close history sidebar"
          >
            <FaChevronLeft className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {history.length === 0 ? (
            <p className="px-2 py-4 text-center text-sm text-theme-secondary">No plans yet.</p>
          ) : (
            <ul className="flex w-full flex-col gap-1">
              {history.map((p) => {
                const isActive = activePlan && String(activePlan._id) === String(p._id);
                const rowBusy =
                  loadingPlanId === String(p._id) || deletingPlanId === String(p._id);
                return (
                  <li key={p._id} className="w-full">
                    <div
                      className={`flex w-full items-center gap-1 rounded-md border px-1.5 py-1 transition-colors ${
                        isActive
                          ? "border-theme-accent/60 bg-theme-hero"
                          : "border-theme/70 bg-transparent hover:border-theme-accent/40 hover:bg-theme-hero/60"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => openHistoryPlan(p._id)}
                        disabled={Boolean(deletingPlanId)}
                        title={`${p.companyName} · ${trackLabel(p.track)} · ${p.role} · ${formatPlanDate(p.createdAt)} · ${p.days}d × ${p.hoursPerDay}h`}
                        className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-1 py-1 text-left disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <span className="min-w-0 flex-1 truncate text-xs font-medium text-theme-primary">
                          {p.companyName} · {trackLabel(p.track)} · {p.role}
                        </span>
                        <span className="shrink-0 whitespace-nowrap text-[10px] text-theme-muted">
                          {formatPlanDate(p.createdAt)} · {p.days}d×{p.hoursPerDay}h
                        </span>
                        {loadingPlanId === String(p._id) ? (
                          <FaSpinner className="h-3 w-3 shrink-0 animate-spin text-theme-muted" />
                        ) : null}
                      </button>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          requestDeleteHistoryPlan(p);
                        }}
                        disabled={rowBusy || Boolean(deletingPlanId)}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-950/40"
                        title="Delete this PrepPath permanently"
                        aria-label={`Delete PrepPath for ${p.companyName || "plan"}`}
                      >
                        {deletingPlanId === String(p._id) ? (
                          <FaSpinner className="h-3 w-3 animate-spin" />
                        ) : (
                          <FaTrash className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
      <PlatformEnhanceConfirmModal
        open={Boolean(confirmDeletePlan)}
        title="Delete this PrepPath?"
        message={`This permanently deletes "${
          confirmDeletePlan?.label || "this plan"
        }" from your history. This cannot be undone.`}
        confirmLabel="Delete permanently"
        cancelLabel="Cancel"
        variant="danger"
        busy={Boolean(deletingPlanId)}
        onCancel={() => {
          if (deletingPlanId) return;
          setConfirmDeletePlan(null);
        }}
        onConfirm={confirmDeleteHistoryPlan}
      />
      <PaywallModal
        open={paywallOpen}
        onClose={() => setPaywallOpen(false)}
        title={
          paywallFeature === "company_detail" ? "Unlock this company" : "Unlock PrepPath"
        }
        message={
          paywallMessage ||
          "Your free PrepPath plans have been used. Unlock PrepPath to generate more plans."
        }
        pricingPath={appPath("/pricing")}
        feature={paywallFeature}
        categoryId={paywallCategoryId}
      />
    </div>
  );
}

export default PrepPathPage;
