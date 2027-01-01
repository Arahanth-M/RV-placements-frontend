import { useCallback, useEffect, useState } from "react";
import { platformMockTestAPI, platformOnlineTestAPI } from "../../../utils/api";
import { apiErrorMessage, formatIst } from "../../onlineTest/onlineTestFormat.js";
import PlatformEnhanceConfirmModal from "../PlatformEnhanceConfirmModal.jsx";
import PlatformOnlineTestResults from "./PlatformOnlineTestResults.jsx";
import PlatformMockTestResults from "./PlatformMockTestResults.jsx";

function deleteWarning(test) {
  const lines = [
    `"${test.title}" for ${test.institutionName} (code ${test.accessCode}) will be permanently deleted.`,
  ];
  if (test.attemptCount > 0) {
    lines.push(
      `${test.attemptCount} student attempt${test.attemptCount === 1 ? "" : "s"} (${test.submittedCount} submitted) will also be deleted, including scores, answers, violation logs and shortlist flags.`
    );
  } else {
    lines.push("No student has started this test yet.");
  }
  if (test.windowState === "open" && test.status === "published") {
    lines.push("This test is open right now. Students taking it will be stopped immediately.");
  }
  lines.push("The questions stay in their bank. This cannot be undone.");
  return lines.join("\n\n");
}

const SECTIONS = [
  { key: "tests", label: "Tests" },
  { key: "mocks", label: "Mock tests" },
  { key: "banks", label: "Question banks" },
];

const STATUS_STYLE = {
  draft: "bg-theme-hero text-theme-secondary",
  published: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  archived: "bg-theme-hero text-theme-muted",
};

const WINDOW_LABEL = { open: "Open now", upcoming: "Upcoming", closed: "Closed", unavailable: "Not live" };

/** ISO → value for <input type="datetime-local"> in the admin's local time. */
function toLocalInput(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function emptyTestForm() {
  return {
    title: "",
    description: "",
    institutionName: "",
    accessCode: "",
    opensAt: "",
    closesAt: "",
    bankTag: "",
    questionCount: 60,
    maxViolations: 3,
    publish: false,
  };
}

function QuestionBanks({ banks }) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-theme bg-theme-card p-4 text-sm text-theme-secondary">
        Questions are stored in the <code>online_test_questions</code> collection, grouped by a bank tag.
        Until an editor is added, load them with{" "}
        <code>npm run online-tests:import-questions -- --file questions.json --bank &lt;tag&gt;</code> from the
        backend folder (add <code>--dry-run</code> to validate first). The script only inserts new questions.
        The five practice mocks draw from <code>mock-cs-1</code> through <code>mock-cs-5</code>. Each of
        those banks needs at least 40 questions before students can start
        that mock. Keep those questions distinct from hiring-test banks and company OA MCQs.
      </div>
      <div className="overflow-x-auto rounded-2xl border border-theme bg-theme-card">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-theme text-xs uppercase tracking-wide text-theme-muted">
            <tr>
              <th className="px-4 py-3">Bank tag</th>
              <th className="px-4 py-3">Active questions</th>
              <th className="px-4 py-3">Multiple-correct</th>
              <th className="px-4 py-3">Python</th>
              <th className="px-4 py-3">Last updated</th>
            </tr>
          </thead>
          <tbody>
            {banks.length === 0 ? (
              <tr>
                <td className="px-4 py-4 text-theme-secondary" colSpan={5}>
                  No questions imported yet.
                </td>
              </tr>
            ) : (
              banks.map((b) => (
                <tr key={b.bankTag} className="border-b border-theme/60 last:border-0">
                  <td className="px-4 py-3 font-mono text-theme-primary">{b.bankTag}</td>
                  <td className="px-4 py-3 tabular-nums text-theme-primary">{b.count}</td>
                  <td className="px-4 py-3 tabular-nums text-theme-secondary">{b.multipleCorrectCount}</td>
                  <td className="px-4 py-3 tabular-nums text-theme-secondary">{b.pythonCount || 0}</td>
                  <td className="px-4 py-3 text-theme-secondary">{formatIst(b.updatedAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CopyCodeButton({ code }) {
  const [copied, setCopied] = useState(false);
  if (!code) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <button
      type="button"
      onClick={() => void copy()}
      className="rounded-md border border-theme px-1.5 py-0.5 text-[11px] font-semibold text-theme-secondary hover:text-theme-primary"
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function EditWindowModal({ test, onClose, onSaved }) {
  const [opensAt, setOpensAt] = useState(toLocalInput(test.opensAt));
  const [closesAt, setClosesAt] = useState(toLocalInput(test.closesAt));
  const [maxViolations, setMaxViolations] = useState(test.maxViolations);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await platformOnlineTestAPI.updateTest(test.id, {
        opensAt: fromLocalInput(opensAt),
        closesAt: fromLocalInput(closesAt),
        maxViolations: Number(maxViolations),
      });
      onSaved();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not update the test."));
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md space-y-3 rounded-2xl border border-theme bg-theme-card p-5">
        <h3 className="text-base font-semibold text-theme-primary">Edit timings · {test.title}</h3>
        <p className="text-xs text-theme-secondary">
          {test.institutionName} · code <span className="font-mono">{test.accessCode}</span>. The institution
          and its code cannot be changed. Students can start only until 30 minutes before the close time.
        </p>
        <label className="block text-sm">
          <span className="text-theme-secondary">Opens at</span>
          <input
            type="datetime-local"
            value={opensAt}
            onChange={(e) => setOpensAt(e.target.value)}
            className="mt-1 w-full rounded-xl border border-theme bg-theme-card px-3 py-2 text-theme-primary"
          />
        </label>
        <label className="block text-sm">
          <span className="text-theme-secondary">Closes at</span>
          <input
            type="datetime-local"
            value={closesAt}
            onChange={(e) => setClosesAt(e.target.value)}
            className="mt-1 w-full rounded-xl border border-theme bg-theme-card px-3 py-2 text-theme-primary"
          />
        </label>
        <label className="block text-sm">
          <span className="text-theme-secondary">Violations before auto-submit</span>
          <input
            type="number"
            min={1}
            max={20}
            value={maxViolations}
            onChange={(e) => setMaxViolations(e.target.value)}
            className="mt-1 w-full rounded-xl border border-theme bg-theme-card px-3 py-2 text-theme-primary"
          />
        </label>
        {error ? <p className="text-sm text-red-600 dark:text-red-300">{error}</p> : null}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-theme px-4 py-2 text-sm font-semibold">
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void save()}
            className="rounded-xl bg-theme-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PlatformOnlineTestsPanel() {
  const [section, setSection] = useState("tests");
  const [tests, setTests] = useState([]);
  const [mocks, setMocks] = useState([]);
  const [banks, setBanks] = useState([]);
  const [institutionNames, setInstitutionNames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(emptyTestForm);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [editing, setEditing] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");
  const [resultsTestId, setResultsTestId] = useState("");
  const [resultsMockId, setResultsMockId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [t, m, b, n] = await Promise.all([
        platformOnlineTestAPI.listTests(),
        platformMockTestAPI.listTests(),
        platformOnlineTestAPI.listQuestionBanks(),
        platformOnlineTestAPI.listInstitutionNames(),
      ]);
      setTests(Array.isArray(t.data?.tests) ? t.data.tests : []);
      setMocks(Array.isArray(m.data?.tests) ? m.data.tests : []);
      setBanks(Array.isArray(b.data?.banks) ? b.data.banks : []);
      setInstitutionNames(Array.isArray(n.data?.names) ? n.data.names : []);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not load online tests."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const createTest = async (event) => {
    event.preventDefault();
    setCreating(true);
    setCreateError("");
    try {
      await platformOnlineTestAPI.createTest({
        title: form.title.trim(),
        description: form.description.trim(),
        institutionName: form.institutionName.trim(),
        accessCode: form.accessCode.trim(),
        opensAt: fromLocalInput(form.opensAt),
        closesAt: fromLocalInput(form.closesAt),
        bankTag: form.bankTag,
        questionCount: Number(form.questionCount),
        maxViolations: Number(form.maxViolations),
        status: form.publish ? "published" : "draft",
      });
      setForm(emptyTestForm());
      setShowCreate(false);
      await load();
    } catch (err) {
      setCreateError(apiErrorMessage(err, "Could not create the test."));
    } finally {
      setCreating(false);
    }
  };

  const setStatus = async (test, status) => {
    setBusyId(test.id);
    setError("");
    try {
      await platformOnlineTestAPI.updateTest(test.id, { status });
      await load();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not update the test."));
    } finally {
      setBusyId("");
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setError("");
    setNotice("");
    try {
      await platformOnlineTestAPI.deleteTest(pendingDelete.id);
      setNotice(`Deleted "${pendingDelete.title}".`);
      setPendingDelete(null);
      await load();
    } catch (err) {
      setPendingDelete(null);
      setError(apiErrorMessage(err, "Could not delete the test."));
    } finally {
      setDeleting(false);
    }
  };

  if (resultsTestId) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => {
            setResultsTestId("");
            void load();
          }}
          className="text-sm font-semibold text-theme-accent"
        >
          ← All tests
        </button>
        <PlatformOnlineTestResults testId={resultsTestId} />
      </div>
    );
  }

  if (resultsMockId) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => {
            setResultsMockId("");
            void load();
          }}
          className="text-sm font-semibold text-theme-accent"
        >
          ← All mock tests
        </button>
        <PlatformMockTestResults testId={resultsMockId} />
      </div>
    );
  }

  const selectedBank = banks.find((b) => b.bankTag === form.bankTag);
  const accessCodeInvalid = form.accessCode !== "" && !/^\d{6}$/.test(form.accessCode);

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-semibold text-theme-primary">Online tests</h3>
        <p className="mt-1 text-sm text-theme-secondary">
          Schedule MCQ hiring tests for one institution each and rank candidates. Only students who enter
          the test&apos;s institution code can take it. Students never see their scores.
        </p>
      </div>

      <div className="inline-flex rounded-xl border border-theme bg-theme-card p-1" role="tablist">
        {SECTIONS.map((s) => (
          <button
            key={s.key}
            type="button"
            role="tab"
            aria-selected={section === s.key}
            onClick={() => setSection(s.key)}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
              section === s.key ? "bg-theme-accent text-white" : "text-theme-secondary hover:text-theme-primary"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {error ? <p className="text-sm text-red-600 dark:text-red-300">{error}</p> : null}
      {notice ? <p className="text-sm text-emerald-600 dark:text-emerald-300">{notice}</p> : null}
      {loading ? <p className="text-sm text-theme-secondary">Loading…</p> : null}

      {!loading && section === "banks" ? <QuestionBanks banks={banks} /> : null}

      {!loading && section === "mocks" ? (
        <div className="space-y-4">
          <p className="text-sm text-theme-secondary">
            These five practice mocks are fixed. Students see them in Student Corner once each bank has
            40 questions. There is no create form and no shortlisting.
          </p>
          <div className="overflow-x-auto rounded-2xl border border-theme bg-theme-card">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-theme text-xs uppercase tracking-wide text-theme-muted">
                <tr>
                  <th className="px-4 py-3">Mock</th>
                  <th className="px-4 py-3">Bank</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Attempts</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {mocks.length === 0 ? (
                  <tr>
                    <td className="px-4 py-4 text-theme-secondary" colSpan={5}>
                      Mock tests have not been seeded yet.
                    </td>
                  </tr>
                ) : (
                  mocks.map((t) => (
                    <tr key={t.id} className="border-b border-theme/60 align-top last:border-0">
                      <td className="px-4 py-3">
                        <div className="font-medium text-theme-primary">{t.title}</div>
                        <div className="text-xs text-theme-secondary">
                          {t.questionCount} of {t.bankSize} questions · {t.durationMinutes} minutes ·{" "}
                          {t.maxViolations} violations max
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-theme-secondary">
                        <div className="font-mono text-theme-primary">{t.bankTag}</div>
                        <div>
                          {t.bankCount} / {t.bankSize} imported
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            t.ready
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                              : "bg-theme-hero text-theme-muted"
                          }`}
                        >
                          {t.ready ? "Ready" : "Waiting for questions"}
                        </span>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-theme-secondary">
                        {t.submittedCount} submitted / {t.attemptCount} started
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setResultsMockId(t.id)}
                          className="rounded-lg bg-theme-accent px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Results
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {!loading && section === "tests" ? (
        <div className="space-y-4">
          {!showCreate ? (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="rounded-xl bg-theme-accent px-4 py-2 text-sm font-semibold text-white"
            >
              Schedule a new test
            </button>
          ) : (
            <form onSubmit={createTest} className="grid gap-3 rounded-2xl border border-theme bg-theme-card p-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-theme-muted">Title</span>
                <input
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. Acme Corp SDE hiring test – Dec 2026"
                  className="mt-1 w-full rounded-xl border border-theme bg-theme-card px-3 py-2 text-sm text-theme-primary"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-theme-muted">
                  Description (optional)
                </span>
                <textarea
                  value={form.description}
                  rows={2}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-theme bg-theme-card px-3 py-2 text-sm text-theme-primary"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-theme-muted">
                  Institution name
                </span>
                <input
                  value={form.institutionName}
                  list="online-test-institution-names"
                  onChange={(e) => setForm((f) => ({ ...f, institutionName: e.target.value }))}
                  placeholder="e.g. RV College of Engineering"
                  className="mt-1 w-full rounded-xl border border-theme bg-theme-card px-3 py-2 text-sm text-theme-primary"
                />
                <datalist id="online-test-institution-names">
                  {institutionNames.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </label>
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-theme-muted">
                  Institution code (6 digits)
                </span>
                <input
                  value={form.accessCode}
                  inputMode="numeric"
                  maxLength={6}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, accessCode: e.target.value.replace(/\D/g, "").slice(0, 6) }))
                  }
                  placeholder="Leave blank to generate"
                  className="mt-1 w-full rounded-xl border border-theme bg-theme-card px-3 py-2 text-sm tracking-widest text-theme-primary"
                />
                <span className="mt-1 block text-xs text-theme-muted">
                  Must be new for every test. Cannot be changed later.
                </span>
              </label>
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-theme-muted">Opens at</span>
                <input
                  type="datetime-local"
                  value={form.opensAt}
                  onChange={(e) => setForm((f) => ({ ...f, opensAt: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-theme bg-theme-card px-3 py-2 text-sm text-theme-primary"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-theme-muted">
                  Closes at
                </span>
                <input
                  type="datetime-local"
                  value={form.closesAt}
                  onChange={(e) => setForm((f) => ({ ...f, closesAt: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-theme bg-theme-card px-3 py-2 text-sm text-theme-primary"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-theme-muted">Question bank</span>
                <select
                  value={form.bankTag}
                  onChange={(e) => setForm((f) => ({ ...f, bankTag: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-theme bg-theme-card px-3 py-2 text-sm text-theme-primary"
                >
                  <option value="">Choose a bank…</option>
                  {banks.map((b) => (
                    <option key={b.bankTag} value={b.bankTag}>
                      {b.bankTag} ({b.count} questions)
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-theme-muted">
                  Number of questions (45–60)
                </span>
                <input
                  type="number"
                  min={45}
                  max={60}
                  value={form.questionCount}
                  onChange={(e) => setForm((f) => ({ ...f, questionCount: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-theme bg-theme-card px-3 py-2 text-sm text-theme-primary"
                />
                {selectedBank && selectedBank.count < Number(form.questionCount) ? (
                  <span className="mt-1 block text-xs text-red-600 dark:text-red-300">
                    This bank only has {selectedBank.count} questions.
                  </span>
                ) : null}
                {selectedBank?.pythonCount > 0 ? (
                  <span className="mt-1 block text-xs text-theme-muted">
                    This bank has {selectedBank.pythonCount} Python questions. Each new test includes at
                    least 10 of them.
                  </span>
                ) : null}
              </label>
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-theme-muted">
                  Violations before auto-submit
                </span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={form.maxViolations}
                  onChange={(e) => setForm((f) => ({ ...f, maxViolations: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-theme bg-theme-card px-3 py-2 text-sm text-theme-primary"
                />
              </label>
              <div className="flex items-end text-sm text-theme-secondary">
                Each student gets 60 minutes from when they start. Students can start only until 30
                minutes before the close time. The window must be longer than 30 minutes. If the bank
                has Python questions, the paper includes at least 10 of them.
              </div>
              <label className="flex items-center gap-2 text-sm text-theme-primary sm:col-span-2">
                <input
                  type="checkbox"
                  checked={form.publish}
                  onChange={(e) => setForm((f) => ({ ...f, publish: e.target.checked }))}
                />
                Publish now (students can see it in Student Corner)
              </label>
              {createError ? (
                <p className="text-sm text-red-600 dark:text-red-300 sm:col-span-2">{createError}</p>
              ) : null}
              <div className="flex gap-2 sm:col-span-2">
                <button
                  type="submit"
                  disabled={
                    creating ||
                    !form.title.trim() ||
                    form.institutionName.trim().length < 2 ||
                    accessCodeInvalid ||
                    !form.opensAt ||
                    !form.closesAt ||
                    !form.bankTag
                  }
                  className="rounded-xl bg-theme-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {creating ? "Creating…" : "Create test"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreate(false);
                    setCreateError("");
                  }}
                  className="rounded-xl border border-theme px-4 py-2 text-sm font-semibold text-theme-primary"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-2xl border border-theme bg-theme-card">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-theme text-xs uppercase tracking-wide text-theme-muted">
                <tr>
                  <th className="px-4 py-3">Test</th>
                  <th className="px-4 py-3">Window</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Attempts</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {tests.length === 0 ? (
                  <tr>
                    <td className="px-4 py-4 text-theme-secondary" colSpan={5}>
                      No tests scheduled yet.
                    </td>
                  </tr>
                ) : (
                  tests.map((t) => (
                    <tr key={t.id} className="border-b border-theme/60 align-top last:border-0">
                      <td className="px-4 py-3">
                        <div className="font-medium text-theme-primary">{t.title}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-theme-primary">
                          <span>{t.institutionName}</span>
                          <span className="font-mono tracking-widest">{t.accessCode}</span>
                          <CopyCodeButton code={t.accessCode} />
                        </div>
                        <div className="text-xs text-theme-secondary">
                          {t.questionCount} questions · bank {t.bankTag} · {t.maxViolations} violations max
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-theme-secondary">
                        <div>{formatIst(t.opensAt)}</div>
                        <div>→ {formatIst(t.closesAt)}</div>
                        <div>Last start {formatIst(t.lastStartAt || t.closesAt)}</div>
                        <div className="mt-1 font-semibold">{WINDOW_LABEL[t.windowState]}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[t.status]}`}>
                          {t.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-theme-secondary">
                        {t.submittedCount} submitted / {t.attemptCount} started
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setResultsTestId(t.id)}
                            className="rounded-lg bg-theme-accent px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            Results
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditing(t)}
                            className="rounded-lg border border-theme px-3 py-1.5 text-xs font-semibold text-theme-primary"
                          >
                            Edit timings
                          </button>
                          {t.status !== "published" ? (
                            <button
                              type="button"
                              disabled={busyId === t.id}
                              onClick={() => void setStatus(t, "published")}
                              className="rounded-lg border border-emerald-500 px-3 py-1.5 text-xs font-semibold text-emerald-600 disabled:opacity-50 dark:text-emerald-300"
                            >
                              Publish
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyId === t.id}
                              onClick={() => void setStatus(t, "archived")}
                              className="rounded-lg border border-theme px-3 py-1.5 text-xs font-semibold text-theme-secondary disabled:opacity-50"
                            >
                              Archive
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === t.id || deleting}
                            onClick={() => {
                              setNotice("");
                              setPendingDelete(t);
                            }}
                            className="rounded-lg border border-red-500/60 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-500/10 disabled:opacity-50 dark:border-red-400/50 dark:text-red-300"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <PlatformEnhanceConfirmModal
        open={Boolean(pendingDelete)}
        variant="danger"
        title="Delete this test?"
        message={pendingDelete ? deleteWarning(pendingDelete) : ""}
        confirmLabel="Yes, delete permanently"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          if (!deleting) setPendingDelete(null);
        }}
      />

      {editing ? (
        <EditWindowModal
          test={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      ) : null}
    </div>
  );
}
