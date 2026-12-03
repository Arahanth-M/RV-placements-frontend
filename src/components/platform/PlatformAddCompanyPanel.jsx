import { useMemo, useState } from "react";
import { platformAdminAPI } from "../../utils/api";
import { GENERAL_COMPANY_CATEGORIES } from "../../utils/generalCompanyCategory.js";
import { clearGeneralCompanyListCache } from "../../utils/generalCompanyListCache.js";
import CompanyLogo from "../CompanyLogo.jsx";
import ThemedSelect from "../ThemedSelect.jsx";
import PlatformEnhanceConfirmModal from "./PlatformEnhanceConfirmModal.jsx";

const CATEGORY_OPTIONS = GENERAL_COMPANY_CATEGORIES.map((row) => ({
  value: row.id,
  label: row.label,
}));

export default function PlatformAddCompanyPanel() {
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [about, setAbout] = useState("");
  const [generating, setGenerating] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const trimmedName = name.trim();
  const canGenerate = Boolean(trimmedName) && !generating && !saving;
  const canSubmit =
    Boolean(trimmedName) && Boolean(categoryId) && !generating && !saving;

  const previewCompany = useMemo(
    () => ({ name: trimmedName || "Company" }),
    [trimmedName]
  );

  const categoryLabel =
    GENERAL_COMPANY_CATEGORIES.find((row) => row.id === categoryId)?.label || "";

  const resetForm = () => {
    setName("");
    setCategoryId("");
    setAbout("");
  };

  const onGenerateAbout = async () => {
    if (!canGenerate) return;
    setError("");
    setSuccess("");
    setGenerating(true);
    try {
      const res = await platformAdminAPI.generateCompanyAbout({
        name: trimmedName,
        categoryId: categoryId || undefined,
      });
      const nextAbout = String(res?.data?.about || "").trim();
      if (!nextAbout) {
        setError("About generation returned empty text. Try again.");
        return;
      }
      setAbout(nextAbout);
    } catch (err) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          "Could not generate About the Company."
      );
    } finally {
      setGenerating(false);
    }
  };

  const onConfirmAdd = async () => {
    if (!canSubmit) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await platformAdminAPI.createPlatformCompany({
        name: trimmedName,
        categoryId,
        about: about.trim(),
      });
      const createdName = String(res?.data?.company?.name || trimmedName).trim();
      clearGeneralCompanyListCache();
      setConfirmOpen(false);
      resetForm();
      setSuccess(
        `"${createdName}" was added under ${categoryLabel || "its category"}. It will appear on /general for all users. Prep content can be added later from Company prep content or the company card.`
      );
    } catch (err) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          "Could not add the company."
      );
      setConfirmOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-theme-primary tracking-tight">
          Add a new company
        </h2>
        <p className="mt-1 text-sm text-theme-secondary leading-relaxed">
          Creates a company on <span className="text-theme-primary">/general</span> only
          (not RVCE). OA, interview, and other prep stay empty until you add them later.
        </p>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-600/40 bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-900/20 dark:text-red-200">
          {error}
        </div>
      ) : null}
      {success ? (
        <div className="rounded-xl border border-emerald-600/40 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:bg-emerald-900/20 dark:text-emerald-100">
          {success}
        </div>
      ) : null}

      <div className="rounded-xl border border-theme bg-theme-card p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="shrink-0">
            <CompanyLogo
              company={previewCompany}
              className="h-12 w-12 rounded-lg object-contain bg-theme-input border border-theme"
              pixelSize={72}
              loading="eager"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-theme-muted">
              Logo preview
            </p>
            <p className="text-sm text-theme-secondary">
              Fetched via logo.dev from the company name. If none is found, the first
              letter is shown.
            </p>
          </div>
        </div>

        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-theme-primary">Company name</span>
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. IDFC First Bank"
            className="w-full rounded-xl border-2 border-theme bg-theme-input px-3 py-2.5 text-sm text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-theme-accent"
            disabled={saving}
            autoComplete="off"
          />
        </label>

        <div className="space-y-1.5">
          <span className="text-sm font-medium text-theme-primary">Category</span>
          <ThemedSelect
            value={categoryId}
            options={CATEGORY_OPTIONS}
            onChange={setCategoryId}
            placeholder="Select category"
            ariaLabel="Company category"
            disabled={saving}
          />
        </div>

        <div className="space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm font-medium text-theme-primary">
              About the Company
            </span>
            <button
              type="button"
              onClick={() => void onGenerateAbout()}
              disabled={!canGenerate}
              className="rounded-lg border border-theme bg-theme-nav px-3 py-2 text-sm font-medium text-theme-primary hover:border-theme-accent transition-colors disabled:cursor-not-allowed disabled:opacity-50"
            >
              {generating ? "Generating…" : 'Generate "About the Company"'}
            </button>
          </div>
          <textarea
            value={about}
            onChange={(event) => setAbout(event.target.value)}
            rows={14}
            placeholder="Generate or paste the six numbered sections here. You can edit after generating."
            className="w-full rounded-xl border-2 border-theme bg-theme-input px-3 py-2.5 text-sm text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-theme-accent font-mono leading-relaxed"
            disabled={saving || generating}
          />
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-1">
          <button
            type="button"
            onClick={() => {
              resetForm();
              setError("");
              setSuccess("");
            }}
            disabled={saving || generating}
            className="rounded-lg border border-theme px-5 py-2.5 text-sm font-medium text-theme-secondary hover:bg-theme-nav transition-colors disabled:opacity-50"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => {
              setError("");
              setSuccess("");
              setConfirmOpen(true);
            }}
            disabled={!canSubmit}
            className="rounded-lg bg-theme-accent px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
          >
            Add company
          </button>
        </div>
      </div>

      <PlatformEnhanceConfirmModal
        open={confirmOpen}
        title="Add this company?"
        message={`Add "${trimmedName}" under ${categoryLabel || "the selected category"} on /general?\n\nThis creates a new companies row only. Existing companies are not changed. It will not appear on the RVCE campus dashboard.`}
        confirmLabel="Yes, add company"
        cancelLabel="Cancel"
        busy={saving}
        onCancel={() => {
          if (!saving) setConfirmOpen(false);
        }}
        onConfirm={() => void onConfirmAdd()}
      />
    </div>
  );
}
