import axios from 'axios';
import { BASE_URL, INTERVIEW_API_BASE_URL } from './constants';
import { DEFAULT_PLACEMENT_DETAIL_YEAR } from '../constants/placementYears.js';

const debugApiRouting = (() => {
  const env =
    typeof globalThis !== "undefined" && globalThis.process && globalThis.process.env
      ? globalThis.process.env
      : null;
  return String(env?.REACT_APP_DEBUG_API_ROUTING || "").trim() === "1";
})();

function attachApiRoutingDebug(instance, clientLabel) {
  if (!debugApiRouting) return;
  instance.interceptors.request.use((config) => {
    const method = String(config.method || 'get').toUpperCase();
    const path = config.url || '';
    const base = config.baseURL || '';
    console.info(`[RV api] ${clientLabel} ${method} ${base}${path}`);
    return config;
  });
}

const API = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
});

/** Local split: interview routes on backend-interview (:7777). Otherwise same as {@link API}. */
const interviewHttp = axios.create({
  baseURL: INTERVIEW_API_BASE_URL,
  withCredentials: true,
});

if (debugApiRouting) {
  console.info('[RV api routing] main →', BASE_URL, '| interview →', INTERVIEW_API_BASE_URL);
}
attachApiRoutingDebug(API, 'main');
attachApiRoutingDebug(interviewHttp, 'interview');

// In-flight promise deduplication: only one network request for companies list at a time
let companiesListPromise = null;
let companyNamesPromise = null;
const companyDetailsPromises = new Map();
const previewLogosPromises = new Map();

const INTERVIEW_SUMMARY_CACHE_TTL_MS = 30 * 1000;
const INTERVIEW_DETAIL_CACHE_TTL_MS = 120 * 1000;
const INTERVIEW_ANALYTICS_CACHE_TTL_MS = 5 * 60 * 1000;

const interviewSummaryCache = new Map();
const interviewDetailCache = new Map();
const interviewAnalyticsCache = new Map();
const interviewSummaryPromises = new Map();
const interviewDetailPromises = new Map();
const interviewAnalyticsPromises = new Map();

function getInterviewSummaryCacheKey(userId, page, limit) {
  return `${encodeURIComponent(String(userId || ''))}|${Number(page) || 1}|${Number(limit) || 10}`;
}

function getFreshCachedEntry(cacheMap, key, ttlMs) {
  const cached = cacheMap.get(key);
  if (!cached) return null;
  if (Date.now() - cached.at > ttlMs) {
    cacheMap.delete(key);
    return null;
  }
  return cached.value;
}

function setCachedEntry(cacheMap, key, value) {
  cacheMap.set(key, { value, at: Date.now() });
}

function clearInterviewSummaryCacheForUser(userId) {
  const needle = `${encodeURIComponent(String(userId || ''))}|`;
  for (const key of interviewSummaryCache.keys()) {
    if (key.startsWith(needle)) {
      interviewSummaryCache.delete(key);
    }
  }
  for (const key of interviewSummaryPromises.keys()) {
    if (key.startsWith(needle)) {
      interviewSummaryPromises.delete(key);
    }
  }
}

export const authAPI = {
  getCurrentUser: () => API.get('/api/auth/current_user'),
  logout: () =>
    API.post(`/api/auth/logout?_=${Date.now()}`, {}, {
      headers: {
        Accept: 'application/json',
        'Cache-Control': 'no-store',
      },
    }),
  isAdmin: () => API.get('/api/auth/is_admin'),
  submitBlockedLoginInterest: ({ token, collegeName, wantsPlatformAtCollege }) =>
    API.post('/api/auth/blocked-login-interest', {
      token,
      collegeName,
      wantsPlatformAtCollege,
    }),
  submitGeneralWhitelistRequest: ({ token, storageConsent }) =>
    API.post("/api/auth/general-whitelist-request", {
      token,
      storageConsent,
    }),
  submitCollegeEnrollmentInterest: ({ collegeName, email, contactName }) =>
    API.post('/api/auth/college-enrollment-interest', {
      collegeName,
      email,
      contactName,
    }),
  submitCollegeOnboarding: (payload) =>
    API.post('/api/auth/college-onboarding', payload),
  getCollegeFeatures: () => API.get('/api/auth/college-features'),
  acceptPrivacyConsent: ({
    privacyPolicyVersion,
    termsVersion,
    accepted = true,
    termsAccepted = true,
    age18Confirmed,
  }) =>
    API.post('/api/auth/privacy-consent', {
      privacyPolicyVersion,
      termsVersion,
      accepted,
      termsAccepted,
      ...(age18Confirmed === true ? { age18Confirmed: true } : {}),
    }),
  completePendingPrivacy: ({
    privacyPolicyVersion,
    termsVersion,
    accepted = true,
    termsAccepted = true,
    age18Confirmed = true,
  }) =>
    API.post('/api/auth/complete-pending-privacy', {
      privacyPolicyVersion,
      termsVersion,
      accepted,
      termsAccepted,
      age18Confirmed,
    }),
  cancelPendingPrivacy: () => API.post('/api/auth/cancel-pending-privacy'),
  acceptAgeConfirmation: ({ confirmed = true } = {}) =>
    API.post('/api/auth/age-confirmation', {
      confirmed,
    }),
  acceptFeatureConsent: ({ feature, version, accepted = true }) =>
    API.post('/api/auth/feature-consent', {
      feature,
      version,
      accepted,
    }),
};

export const companyAPI = {
  getLogoBatch: (domains, size) =>
    API.get("/api/logo/batch", {
      params: {
        domains: (Array.isArray(domains) ? domains : []).join(","),
        size,
      },
    }),

  async getAllCompanies(options = {}) {
    let year = options.year != null ? Number(options.year) : null;
    if (year != null && !Number.isFinite(year)) year = null;
    const clusterRaw =
      typeof options.cluster === "string" ? options.cluster.trim().toLowerCase() : "";
    const cluster =
      clusterRaw === "cs" || clusterRaw === "cse"
        ? "cs"
        : clusterRaw === "ec" || clusterRaw === "ece"
          ? "ec"
          : clusterRaw === "me"
            ? "me"
            : clusterRaw === "chem" || clusterRaw === "ch" || clusterRaw === "bt"
              ? "chem"
              : "";
    const key = `${year == null ? "all" : `y${year}`}:c${cluster || "_"}`;
    if (!companiesListPromise) companiesListPromise = new Map();
    if (!companiesListPromise.has(key)) {
      companiesListPromise.set(
        key,
        (async () => {
        try {
          const res = await API.get('/api/companies', {
            params:
              year == null && !cluster
                ? undefined
                : {
                    ...(year == null ? {} : { year }),
                    ...(cluster ? { cluster } : {}),
                  },
          });
          const list = Array.isArray(res.data) ? res.data : [];
          return { data: list };
        } finally {
          companiesListPromise.delete(key);
          if (companiesListPromise.size === 0) {
            companiesListPromise = null;
          }
        }
      })()
      );
    }
    return companiesListPromise.get(key);
  },

  /**
   * Lightweight {_id, name}[] from CompanyStatic only (no visit merge).
   * Prefer this for autocomplete / PrepPath company pickers.
   */
  async getCompanyNames() {
    if (!companyNamesPromise) {
      companyNamesPromise = API.get("/api/companies/names")
        .then((res) => {
          const list = Array.isArray(res.data) ? res.data : [];
          return { data: list };
        })
        .finally(() => {
          companyNamesPromise = null;
        });
    }
    return companyNamesPromise;
  },

  getPlatformPrepCatalog: () => API.get("/api/companies/platform-prep-catalog"),
  /** /general-only companies created by platform admin (no campus visit). */
  getPlatformListedCompanies: () => API.get("/api/companies/platform-listed"),
  /** /general hub tile counts only ({ counts: { [categoryId]: n }, total }). */
  getGeneralCategoryCounts: () => API.get("/api/companies/general-category-counts"),
  getPlatformContent: (id) =>
    API.get(`/api/companies/platform-content/${encodeURIComponent(String(id || ""))}`),
  savePlatformContent: (id, payload) =>
    API.put(`/api/companies/platform-content/${encodeURIComponent(String(id || ""))}`, payload),

  /** Research + Groq answer generation can run for many minutes. */
  startCompanyResearch: (payload) =>
    API.post("/api/admin/platform/company-research", payload, { timeout: 120000 }),
  listCompanyResearchJobs: (companyId) =>
    API.get(
      `/api/admin/platform/companies/${encodeURIComponent(String(companyId || ""))}/company-research`,
      { timeout: 60000 }
    ),
  listCompanyFresherRoles: (companyId, companyName) =>
    API.get(
      `/api/admin/platform/companies/${encodeURIComponent(String(companyId || ""))}/fresher-roles`,
      {
        params: { companyName: String(companyName || "") },
        timeout: 60000,
      }
    ),
  getCompanyResearchStatus: (jobId) =>
    API.get(`/api/admin/platform/company-research/${encodeURIComponent(String(jobId || ""))}`, {
      timeout: 60000,
    }),
  publishCompanyResearchSources: (jobId) =>
    API.post(
      `/api/admin/platform/company-research/${encodeURIComponent(String(jobId || ""))}/publish-sources`,
      {},
      { timeout: 120000 }
    ),
  generateCompanyResearchLinksSummary: (jobId) =>
    API.post(
      `/api/admin/platform/company-research/${encodeURIComponent(String(jobId || ""))}/generate-links-summary`,
      {},
      { timeout: 300000 }
    ),
  saveCompanyResearchLinksSummaryDraft: (jobId, summary) =>
    API.put(
      `/api/admin/platform/company-research/${encodeURIComponent(String(jobId || ""))}/links-summary-draft`,
      { summary },
      { timeout: 120000 }
    ),
  updateCompanyResearchItem: (jobId, index, patch) =>
    API.put(
      `/api/admin/platform/company-research/${encodeURIComponent(String(jobId || ""))}/items/${encodeURIComponent(String(index))}`,
      patch,
      { timeout: 120000 }
    ),
  addCompanyResearchItem: (jobId, question, style) =>
    API.post(
      `/api/admin/platform/company-research/${encodeURIComponent(String(jobId || ""))}/items`,
      { question, style },
      { timeout: 120000 }
    ),
  deleteCompanyResearchItem: (jobId, index) =>
    API.delete(
      `/api/admin/platform/company-research/${encodeURIComponent(String(jobId || ""))}/items/${encodeURIComponent(String(index))}`,
      { timeout: 120000 }
    ),
  enhanceCompanyResearchQuestions: (jobId, selectedIndexes) =>
    API.post(
      `/api/admin/platform/company-research/${encodeURIComponent(String(jobId || ""))}/enhance-questions`,
      { selectedIndexes },
      { timeout: 300000 }
    ),
  generateCompanyResearchAnswers: (jobId, selectedIndexes, options = {}) =>
    API.post(
      `/api/admin/platform/company-research/${encodeURIComponent(String(jobId || ""))}/generate-answers`,
      {
        selectedIndexes,
        regenerate: options?.regenerate === true,
        ...(options?.language ? { language: options.language } : {}),
      },
      { timeout: 900000 }
    ),
  publishCompanyResearch: (jobId, selectedIndexes) =>
    API.post(
      `/api/admin/platform/company-research/${encodeURIComponent(String(jobId || ""))}/publish`,
      { selectedIndexes },
      { timeout: 120000 }
    ),

  getHomeStats: () => API.get("/api/companies/home-stats"),

  /** Year-aware category tiles: small counts + 5 logo rows per bucket. */
  getPreviewLogos: (options = {}) => {
    let year = options.year != null ? Number(options.year) : null;
    if (year != null && !Number.isFinite(year)) year = null;
    const clusterRaw =
      typeof options.cluster === "string" ? options.cluster.trim().toLowerCase() : "";
    const cluster =
      clusterRaw === "cs" || clusterRaw === "cse"
        ? "cs"
        : clusterRaw === "ec" || clusterRaw === "ece"
          ? "ec"
          : clusterRaw === "me"
            ? "me"
            : "";
    const key = `${year == null ? "all" : `y${year}`}:c${cluster || "_"}`;
    if (!previewLogosPromises.has(key)) {
      previewLogosPromises.set(
        key,
        API.get('/api/companies/preview-logos', {
          params: {
            ...(year == null ? {} : { year }),
            ...(cluster ? { cluster } : {}),
          },
        }).finally(() => {
          previewLogosPromises.delete(key);
        })
      );
    }
    return previewLogosPromises.get(key);
  },

  /**
   * @param {string} id
   * @param {{ year?: number, placementContext?: string, placementCompanyVisitId?: string, placementCluster?: string }} [options] placement visit year; optional list context + exact visit id + hub cluster for multi-slot years
   */
  async getCompany(id, options = {}) {
    if (!id) return Promise.reject(new Error('Company id is required'));

    let year = options.year != null ? Number(options.year) : DEFAULT_PLACEMENT_DETAIL_YEAR;
    if (!Number.isFinite(year)) year = DEFAULT_PLACEMENT_DETAIL_YEAR;
    const ctxRaw =
      typeof options.placementContext === 'string' ? options.placementContext.trim() : '';
    const visitIdRaw =
      typeof options.placementCompanyVisitId === 'string'
        ? options.placementCompanyVisitId.trim()
        : '';
    const clusterRaw =
      typeof options.placementCluster === 'string' ? options.placementCluster.trim() : '';
    const dedupeKey = options.scope === "platform"
      ? `${id}:platform`
      : `${id}:y${year}:pc:${ctxRaw || '_'}:v:${visitIdRaw || '_'}:cl:${clusterRaw || '_'}`;

    if (!companyDetailsPromises.has(dedupeKey)) {
      companyDetailsPromises.set(
        dedupeKey,
        API.get(`/api/companies/${id}`, {
          params:
            options.scope === "platform"
              ? { scope: "platform" }
              : {
                  year,
                  ...(ctxRaw ? { placementContext: ctxRaw } : {}),
                  ...(visitIdRaw ? { placementCompanyVisitId: visitIdRaw } : {}),
                  ...(clusterRaw ? { placementCluster: clusterRaw } : {}),
                },
        }).finally(() => {
          companyDetailsPromises.delete(dedupeKey);
        })
      );
    }
    return companyDetailsPromises.get(dedupeKey);
  },

  /**
   * @param {string} id
   * @param {{ year?: number }} [options] optional placement year to warm cache for category deep links
   */
  async prefetchCompany(id, options = {}) {
    if (!id) return;
    try {
      let year = options.year != null ? Number(options.year) : DEFAULT_PLACEMENT_DETAIL_YEAR;
      if (!Number.isFinite(year)) year = DEFAULT_PLACEMENT_DETAIL_YEAR;
      const ctxRaw =
        typeof options.placementContext === 'string' ? options.placementContext.trim() : '';
      const visitIdRaw =
        typeof options.placementCompanyVisitId === 'string'
          ? options.placementCompanyVisitId.trim()
          : '';
      const clusterRaw =
        typeof options.placementCluster === 'string' ? options.placementCluster.trim() : '';
      await API.get(`/api/companies/${id}`, {
        params:
          options.scope === "platform"
            ? { scope: "platform", prefetch: 1 }
            : {
                year,
                prefetch: 1,
                ...(ctxRaw ? { placementContext: ctxRaw } : {}),
                ...(visitIdRaw ? { placementCompanyVisitId: visitIdRaw } : {}),
                ...(clusterRaw ? { placementCluster: clusterRaw } : {}),
              },
      });
    } catch {
      // Best-effort prefetch; navigation path handles errors.
    }
  },

  /**
   * @param {string} id
   * @param {{ year?: number, placementContext?: string, placementCompanyVisitId?: string, placementCluster?: string }} [options] placement visit year (must match selected year on detail page)
   */
  async refreshCompany(id, options = {}) {
    if (!id) return Promise.reject(new Error('Company id is required'));
    let year = options.year != null ? Number(options.year) : DEFAULT_PLACEMENT_DETAIL_YEAR;
    if (!Number.isFinite(year)) year = DEFAULT_PLACEMENT_DETAIL_YEAR;
    const ctxRaw =
      typeof options.placementContext === 'string' ? options.placementContext.trim() : '';
    const visitIdRaw =
      typeof options.placementCompanyVisitId === 'string'
        ? options.placementCompanyVisitId.trim()
        : '';
    const clusterRaw =
      typeof options.placementCluster === 'string' ? options.placementCluster.trim() : '';
    return API.get(`/api/companies/${id}`, {
      params:
        options.scope === "platform"
          ? { scope: "platform" }
          : {
              year,
              ...(ctxRaw ? { placementContext: ctxRaw } : {}),
              ...(visitIdRaw ? { placementCompanyVisitId: visitIdRaw } : {}),
              ...(clusterRaw ? { placementCluster: clusterRaw } : {}),
            },
    });
  },

  createCompany: (data) =>
    API.post('/api/companies', data).then((res) => {
      companiesListPromise = null;
      return res;
    }),

  incrementHelpfulCount: (id) => API.post(`/api/companies/${id}/helpful`),

  likeInterviewExperience: (id, experienceKey) =>
    API.post(`/api/companies/${id}/interview-experiences/like`, { experienceKey }),

  reportQuestion: (id, payload) =>
    API.post(`/api/companies/${id}/question-reports`, payload),

  setInterviewQuestionProgress: (id, payload) =>
    API.put(`/api/companies/${id}/interview-progress`, payload),

  getMyQuestionReports: () => API.get("/api/companies/question-reports/mine"),

  undoQuestionReport: (reportId) =>
    API.delete(`/api/companies/question-reports/${encodeURIComponent(reportId)}`),

  getMyBookmarks: () => API.get("/api/companies/bookmarks/mine"),

  createBookmark: (payload) => API.post("/api/companies/bookmarks", payload),

  unmarkBookmark: (bookmarkId) =>
    API.delete(`/api/companies/bookmarks/${encodeURIComponent(bookmarkId)}`),

  getHelpfulStatus: (id) => API.get(`/api/companies/${id}/helpful/status`),

  getDetailRequestStatus: (id) => API.get(`/api/companies/${id}/detail-request/status`),

  submitDetailRequest: (id, options = {}) =>
    API.post(`/api/companies/${id}/detail-request`, {
      placementYear: options.placementYear,
    }),

  getConnectRequestStatus: (id) => API.get(`/api/companies/${id}/connect-request/status`),

  submitConnectRequest: (id, payload) =>
    API.post(`/api/companies/${id}/connect-request`, payload),

  getHelpfulStatusBatch: (companyIds) =>
    API.post('/api/companies/helpful/status/batch', { companyIds }),
};

export const experienceAPI = {
  getExperiences: () => API.get('/api/experiences'),
};

export const getAdminStats = () => API.get('/api/admin/stats');

function adminPlacementYearParams(opts = {}) {
  let year = opts.year != null ? Number(opts.year) : DEFAULT_PLACEMENT_DETAIL_YEAR;
  if (!Number.isFinite(year)) year = DEFAULT_PLACEMENT_DETAIL_YEAR;
  const params = { year };
  const vid =
    opts.companyVisitId != null && String(opts.companyVisitId).trim() !== ''
      ? String(opts.companyVisitId).trim()
      : '';
  if (vid) params.companyVisitId = vid;
  const ctx =
    opts.placementContext != null && String(opts.placementContext).trim() !== ''
      ? String(opts.placementContext).trim()
      : '';
  if (ctx) params.placementContext = ctx;
  const cluster =
    opts.placementCluster != null && String(opts.placementCluster).trim() !== ""
      ? String(opts.placementCluster).trim()
      : "";
  if (cluster) params.placementCluster = cluster;
  return params;
}

/** Admin company tab edits: target the same year + cluster visit row as the detail page. */
export function adminCompanyVisitOpts({
  placementYear,
  placementListContext,
  placementCompanyVisitId,
  placementCluster,
} = {}) {
  return adminPlacementYearParams({
    year: placementYear,
    placementContext: placementListContext,
    companyVisitId: placementCompanyVisitId,
    placementCluster,
  });
}

export const adminAPI = {
  getStats: () => getAdminStats(),
  getSubmissions: (config) => API.get('/api/admin/submissions', config),
  getSubmission: (id) => API.get(`/api/admin/submissions/${id}`),
  getUserCount: () => API.get('/api/admin/stats/users'),
  assignSpc: (data) => API.post('/api/admin/assign-spc', data),
  getSpcs: () => API.get('/api/admin/spcs'),
  updateSpcCluster: (id, cluster) =>
    API.patch(`/api/admin/spcs/${id}/cluster`, { cluster }),
  revokeSpc: (id) => API.patch(`/api/admin/spcs/${id}/revoke`),
  enhanceSubmission: (id) => API.post(`/api/admin/submissions/${id}/enhance`),
  addAnswerToSubmission: (id) => API.post(`/api/admin/submissions/${id}/add-answer`),
  approveSubmission: (id, body) =>
    API.post(`/api/admin/submissions/${id}/approve`, body != null ? body : {}),
  approveSubmissionsBatch: (ids) =>
    API.post('/api/admin/submissions/approve-batch', { ids: Array.isArray(ids) ? ids : [] }),
  rejectSubmission: (id) => API.delete(`/api/admin/submissions/${id}/reject`),
  deleteApprovedSubmission: (id) => API.delete(`/api/admin/submissions/${id}/delete`),
  getCompanies: (config) => API.get('/api/admin/companies', config),
  approveCompany: (id, opts = {}) =>
    API.post(`/api/admin/companies/${id}/approve`, null, { params: adminPlacementYearParams(opts) }),
  rejectCompany: (id, opts = {}) =>
    API.delete(`/api/admin/companies/${id}/reject`, { params: adminPlacementYearParams(opts) }),
  deleteApprovedCompany: (id, opts = {}) =>
    API.delete(`/api/admin/companies/${id}/delete`, { params: adminPlacementYearParams(opts) }),
  updateOAQuestion: (companyId, index, data, opts = {}) =>
    API.put(`/api/admin/companies/${companyId}/oa-questions/${index}`, data, {
      params: adminPlacementYearParams(opts),
    }),
  deleteOAQuestion: (companyId, index, opts = {}) =>
    API.delete(`/api/admin/companies/${companyId}/oa-questions/${index}`, {
      params: adminPlacementYearParams(opts),
    }),
  updateInterviewQuestion: (companyId, index, data, opts = {}) =>
    API.put(`/api/admin/companies/${companyId}/interview-questions/${index}`, data, {
      params: adminPlacementYearParams(opts),
    }),
  deleteInterviewQuestion: (companyId, index, opts = {}) =>
    API.delete(`/api/admin/companies/${companyId}/interview-questions/${index}`, {
      params: adminPlacementYearParams(opts),
    }),
  updateInterviewProcess: (companyId, index, data, opts = {}) =>
    API.put(`/api/admin/companies/${companyId}/interview-process/${index}`, data, {
      params: adminPlacementYearParams(opts),
    }),
  deleteInterviewProcess: (companyId, index, opts = {}) =>
    API.delete(`/api/admin/companies/${companyId}/interview-process/${index}`, {
      params: adminPlacementYearParams(opts),
    }),
  updateMustDoTopic: (companyId, index, data, opts = {}) =>
    API.put(`/api/admin/companies/${companyId}/must-do-topics/${index}`, data, {
      params: adminPlacementYearParams(opts),
    }),
  deleteMustDoTopic: (companyId, index, opts = {}) =>
    API.delete(`/api/admin/companies/${companyId}/must-do-topics/${index}`, {
      params: adminPlacementYearParams(opts),
    }),
  updateRecruitmentProcess: (companyId, recruitmentProcess, opts = {}) =>
    API.put(
      `/api/admin/companies/${companyId}/recruitment-process`,
      { recruitment_process: recruitmentProcess },
      { params: adminPlacementYearParams(opts) }
    ),
  deleteRecruitmentProcess: (companyId, opts = {}) =>
    API.delete(`/api/admin/companies/${companyId}/recruitment-process`, {
      params: adminPlacementYearParams(opts),
    }),
  updateCompanyStats: (companyId, data, opts = {}) =>
    API.put(`/api/admin/companies/${companyId}/stats`, data, { params: adminPlacementYearParams(opts) }),
  adjustCompanyTotalGotIn: (companyId, delta, opts = {}) =>
    API.patch(`/api/admin/companies/${companyId}/total-got-in`, { delta }, {
      params: adminPlacementYearParams(opts),
    }),
  updateCompanyRoles: (companyId, roles, opts = {}) =>
    API.put(`/api/admin/companies/${companyId}/roles`, { roles }, { params: adminPlacementYearParams(opts) }),
  extractJdImport: (formData) =>
    API.post('/api/admin/jd-import/extract', formData),
  scanJdImport: (formData) =>
    API.post('/api/admin/jd-import/scan', formData),
  applyJdImport: (data, opts = {}) =>
    API.post('/api/admin/jd-import/apply', data, {
      params: adminPlacementYearParams(opts),
    }),
  listMinCgpaGaps: (year) =>
    API.get('/api/admin/min-cgpa-gaps', {
      params: year == null || year === '' || year === 'all' ? undefined : { year },
    }),
  setVisitMinCgpa: (visitId, payload) =>
    API.put(
      `/api/admin/min-cgpa-gaps/${encodeURIComponent(visitId)}`,
      typeof payload === "object" && payload != null && !Array.isArray(payload)
        ? payload
        : { minCgpa: payload }
    ),
  listRvitmData: (year) =>
    API.get('/api/admin/rvitm-data', {
      params: year == null || year === '' || year === 'all' ? undefined : { year },
    }),
  saveRvitmData: (visitId, payload) =>
    API.put(`/api/admin/rvitm-data/${encodeURIComponent(visitId)}`, payload),
  updateCompanyGeneralInfo: (companyId, data, opts = {}) =>
    API.put(`/api/admin/companies/${companyId}/general`, data, { params: adminPlacementYearParams(opts) }),
  getStudentBatchColumnGuide: () => API.get('/api/admin/students/batch-import/column-guide'),
  getStudentPlacementStats: (year) =>
    API.get('/api/admin/students/placement-stats', {
      params: year == null ? undefined : { year },
    }),
  exportStudentPlacementStats: (year) =>
    API.get('/api/admin/students/placement-stats/export', {
      params: year == null ? undefined : { year },
      responseType: 'blob',
    }),
  companySuggest: (q, limit) =>
    API.get('/api/admin/companies/suggest', {
      params: { q, ...(limit != null ? { limit } : {}) },
    }),
  importStudentsBatch: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return API.post('/api/admin/students/batch-import', formData);
  },
  getPlacementGeneralStatsMeta: () => API.get('/api/admin/placement-general-stats/meta'),
  importPlacementGeneralStats: (year, file) => {
    const formData = new FormData();
    formData.append('year', String(year));
    formData.append('file', file);
    return API.post('/api/admin/placement-general-stats/import', formData);
  },
  getPlacementHubSettings: () => API.get('/api/admin/placement-hub-settings'),
  updatePlacementHubSettings: (body) =>
    API.put('/api/admin/placement-hub-settings', body),
  getStudentRequests: () => API.get('/api/admin/student-requests'),
  getUsageAnalytics: ({ days } = {}) =>
    API.get('/api/admin/usage-analytics', {
      params: days != null ? { days } : undefined,
    }),
  listTrendingCards: () => API.get('/api/admin/trending-cards'),
  listTrendingCardVisits: (companyId) =>
    API.get('/api/admin/trending-cards/visits', { params: { companyId } }),
  pinTrendingCard: (visitId) => API.post('/api/admin/trending-cards', { visitId }),
  unpinTrendingCard: (visitId) =>
    API.delete(`/api/admin/trending-cards/${encodeURIComponent(visitId)}`),
  getDau: ({ days } = {}) =>
    API.get('/api/admin/dau', {
      params: days != null ? { days } : undefined,
    }),
  getDauDay: (dayKey) =>
    API.get(`/api/admin/dau/${encodeURIComponent(dayKey)}`),
  getDauDayUserActivity: (dayKey, userId) =>
    API.get(
      `/api/admin/dau/${encodeURIComponent(dayKey)}/users/${encodeURIComponent(userId)}`
    ),
  getDauExport: () => API.get('/api/admin/dau/export'),
  getBlockedLogins: ({ days } = {}) =>
    API.get('/api/admin/blocked-logins', {
      params: days != null ? { days } : undefined,
    }),
  approveInterviewLimitRequest: (requestId) =>
    API.post(`/api/admin/interview-limit-requests/${encodeURIComponent(requestId)}/approve`),
  dismissInterviewLimitRequest: (requestId) =>
    API.post(`/api/admin/interview-limit-requests/${encodeURIComponent(requestId)}/dismiss`),
};

export const platformAdminAPI = {
  getStats: () => API.get("/api/admin/platform/stats"),
  getVisitors: (config) => API.get("/api/admin/platform/visitors", config),
  getQuestionReports: (config) => API.get("/api/admin/platform/question-reports", config),
  getConnectRequests: (config) => API.get("/api/admin/platform/connect-requests", config),
  getQuestionReport: (id) =>
    API.get(`/api/admin/platform/question-reports/${encodeURIComponent(id)}`),
  updateQuestionReport: (id, body) =>
    API.patch(`/api/admin/platform/question-reports/${encodeURIComponent(id)}`, body),
  generateCompanyAbout: (payload) =>
    API.post("/api/admin/platform/companies/generate-about", payload, {
      timeout: 120000,
    }),
  createPlatformCompany: (payload) =>
    API.post("/api/admin/platform/companies", payload),
  getRuntimeSecrets: () => API.get("/api/admin/platform/runtime-secrets"),
  updateRuntimeSecret: (id, value) =>
    API.put(`/api/admin/platform/runtime-secrets/${encodeURIComponent(id)}`, { value }),
  revertRuntimeSecret: (id) =>
    API.put(`/api/admin/platform/runtime-secrets/${encodeURIComponent(id)}`, { revert: true }),
  updateRuntimeBudget: (id, value) =>
    API.put(`/api/admin/platform/runtime-budgets/${encodeURIComponent(id)}`, { value }),
  getOnboarding: (config) => API.get("/api/admin/platform/onboarding", config),
  updateOnboarding: (id, body) =>
    API.patch(`/api/admin/platform/onboarding/${encodeURIComponent(id)}`, body),
  getCollegeFeatures: (collegeId) =>
    API.get(`/api/admin/platform/colleges/${encodeURIComponent(collegeId)}/features`),
  putCollegeFeatures: (collegeId, body) =>
    API.put(`/api/admin/platform/colleges/${encodeURIComponent(collegeId)}/features`, body),
  getBillingOrders: (config) => API.get("/api/admin/platform/billing/orders", config),
  getSubmissions: (config) => API.get("/api/admin/platform/submissions", config),
  getSubmission: (id) => API.get(`/api/admin/platform/submissions/${id}`),
  enhanceSubmission: (id) => API.post(`/api/admin/platform/submissions/${id}/enhance`),
  addAnswerToSubmission: (id) =>
    API.post(`/api/admin/platform/submissions/${id}/add-answer`),
  approveSubmission: (id, body) =>
    API.post(`/api/admin/platform/submissions/${id}/approve`, body != null ? body : {}),
  approveSubmissionsBatch: (ids) =>
    API.post("/api/admin/platform/submissions/approve-batch", {
      ids: Array.isArray(ids) ? ids : [],
    }),
  rejectSubmission: (id) => API.delete(`/api/admin/platform/submissions/${id}/reject`),
  deleteApprovedSubmission: (id) =>
    API.delete(`/api/admin/platform/submissions/${id}/delete`),
  createOAQuestion: (companyId, data) =>
    API.post(`/api/admin/platform/companies/${companyId}/oa-questions`, data),
  updateOAQuestion: (companyId, index, data) =>
    API.put(`/api/admin/platform/companies/${companyId}/oa-questions/${index}`, data),
  deleteOAQuestion: (companyId, index) =>
    API.delete(`/api/admin/platform/companies/${companyId}/oa-questions/${index}`),
  createMcqQuestion: (companyId, data) =>
    API.post(`/api/admin/platform/companies/${companyId}/mcq-questions`, data),
  updateMcqQuestion: (companyId, index, data) =>
    API.put(`/api/admin/platform/companies/${companyId}/mcq-questions/${index}`, data),
  deleteMcqQuestion: (companyId, index) =>
    API.delete(`/api/admin/platform/companies/${companyId}/mcq-questions/${index}`),
  enhanceOAQuestionField: (companyId, index, field) =>
    API.post(
      `/api/admin/platform/companies/${companyId}/oa-questions/${index}/enhance-field`,
      { field },
      { timeout: 180000 }
    ),
  enhanceAllOAQuestions: (companyId) =>
    API.post(
      `/api/admin/platform/companies/${companyId}/oa-questions/enhance-all`,
      {},
      { timeout: 0 }
    ),
  saveEnhanceCompletion: (companyId, scope, completion) =>
    API.put(`/api/admin/platform/companies/${companyId}/enhance-completion`, {
      scope,
      completion,
    }),
  setCompanyVerified: (companyId, payload = {}) => {
    const body = {};
    if (typeof payload === "boolean") {
      body.verified = payload;
    } else if (payload && typeof payload === "object") {
      if (typeof payload.verified === "boolean") body.verified = payload.verified;
      if (Object.prototype.hasOwnProperty.call(payload, "notes")) {
        body.notes = payload.notes;
      } else if (Object.prototype.hasOwnProperty.call(payload, "verifiedNotes")) {
        body.notes = payload.verifiedNotes;
      }
    }
    return API.put(`/api/admin/platform/companies/${companyId}/verified`, body);
  },
  createInterviewQuestion: (companyId, data) =>
    API.post(`/api/admin/platform/companies/${companyId}/interview-questions`, data),
  updateInterviewQuestion: (companyId, index, data) =>
    API.put(`/api/admin/platform/companies/${companyId}/interview-questions/${index}`, data),
  deleteInterviewQuestion: (companyId, index) =>
    API.delete(`/api/admin/platform/companies/${companyId}/interview-questions/${index}`),
  enhanceInterviewQuestionField: (companyId, index, field) =>
    API.post(
      `/api/admin/platform/companies/${companyId}/interview-questions/${index}/enhance-field`,
      { field },
      { timeout: 180000 }
    ),
  enhanceAllInterviewQuestions: (companyId) =>
    API.post(
      `/api/admin/platform/companies/${companyId}/interview-questions/enhance-all`,
      {},
      { timeout: 0 }
    ),
  downloadPrepInterviewCsvTemplate: (companyId) =>
    API.get(
      `/api/admin/platform/companies/${encodeURIComponent(String(companyId || ""))}/interview-questions/csv-template`,
      { responseType: "blob" }
    ),
  previewPrepInterviewCsv: (companyId, payload) =>
    API.post(
      `/api/admin/platform/companies/${encodeURIComponent(String(companyId || ""))}/interview-questions/csv-preview`,
      payload,
      { timeout: 120000 }
    ),
  finalizePrepInterviewCsv: (companyId, payload) =>
    API.post(
      `/api/admin/platform/companies/${encodeURIComponent(String(companyId || ""))}/interview-questions/csv-finalize`,
      payload
    ),
  fetchPrepQuickLinks: (companyId, payload) =>
    API.post(
      `/api/admin/platform/companies/${encodeURIComponent(String(companyId || ""))}/interview-questions/fetch-quick-links`,
      payload,
      { timeout: 180000 }
    ),
  generatePrepRoleSummaries: (companyId, payload) =>
    API.post(
      `/api/admin/platform/companies/${encodeURIComponent(String(companyId || ""))}/interview-questions/generate-role-summaries`,
      payload,
      { timeout: 300000 }
    ),
  updateInterviewProcess: (companyId, index, data) =>
    API.put(`/api/admin/platform/companies/${companyId}/interview-process/${index}`, data),
  deleteInterviewProcess: (companyId, index) =>
    API.delete(`/api/admin/platform/companies/${companyId}/interview-process/${index}`),
  updateMustDoTopicByTopic: (companyId, currentTopic, topic) =>
    API.put(`/api/admin/platform/companies/${companyId}/must-do-topics/by-topic`, {
      currentTopic,
      topic,
    }),
  deleteMustDoTopicByTopic: (companyId, currentTopic) =>
    API.delete(`/api/admin/platform/companies/${companyId}/must-do-topics/by-topic`, {
      data: { currentTopic },
    }),
  deleteResearchSource: (companyId, url) =>
    API.delete(`/api/admin/platform/companies/${companyId}/research-sources`, {
      data: { url },
    }),
  getTestEmails: () => API.get("/api/admin/platform/test-emails"),
  setTestEmail: (email, durationHours) =>
    API.put("/api/admin/platform/test-emails", { email, durationHours }),
  revokeTestEmail: (email) =>
    API.delete("/api/admin/platform/test-emails", { data: { email } }),
  getLoginDomains: () => API.get("/api/admin/platform/login-domains"),
  addLoginDomain: (domain) =>
    API.post("/api/admin/platform/login-domains", { domain }),
  removeLoginDomain: (domain) =>
    API.delete("/api/admin/platform/login-domains", { data: { domain } }),
  getLoginWhitelistRequests: (config) =>
    API.get("/api/admin/platform/login-domains/whitelist-requests", config),
  approveLoginWhitelistRequest: (id) =>
    API.post(
      `/api/admin/platform/login-domains/whitelist-requests/${encodeURIComponent(id)}/approve`
    ),
  dismissLoginWhitelistRequest: (id) =>
    API.post(
      `/api/admin/platform/login-domains/whitelist-requests/${encodeURIComponent(id)}/dismiss`
    ),
  addLoginAllowedEmail: (email) =>
    API.post("/api/admin/platform/login-domains/allowed-emails", { email }),
  removeLoginAllowedEmail: (email) =>
    API.delete("/api/admin/platform/login-domains/allowed-emails", { data: { email } }),
};

/** Campus visit admin vs /general platform content admin. */
export function companyContentAdminAPI(isGeneral) {
  return isGeneral ? platformAdminAPI : adminAPI;
}

export const interviewQuestionBankAPI = {
  list: (params = {}) => API.get("/api/interview-question-bank", { params }),
  coverage: () => API.get("/api/interview-question-bank/coverage"),
  catalog: () => API.get("/api/interview-question-bank/catalog"),
  create: (payload) => API.post("/api/interview-question-bank", payload),
  importCsv: (formData) =>
    API.post("/api/interview-question-bank/import", formData, { timeout: 120000 }),
  update: (id, payload) =>
    API.put(`/api/interview-question-bank/${encodeURIComponent(String(id || ""))}`, payload),
  bulkTags: (payload) => API.patch("/api/interview-question-bank/bulk/tags", payload),
  remove: (id) =>
    API.delete(`/api/interview-question-bank/${encodeURIComponent(String(id || ""))}`),
};

export const getPlacementHubSettings = () =>
  API.get('/api/companies/placement-hub-settings');

export const eventAPI = {
  getAllEvents: () => API.get('/api/events'),
  getEvent: (id) => API.get(`/api/events/${id}`),
  /** Student session: ids of events marked registered on the portal. */
  getMyRegistrations: () => API.get('/api/events/me/registrations'),
  /** Student session: append `event_id` to the student’s `registeredEventIds`. */
  registerForEvent: (eventId) => API.post(`/api/events/${eventId}/register`),
  createEvent: (data) => API.post('/api/events', data),
  updateEvent: (id, data) => API.put(`/api/events/${id}`, data),
  deleteEvent: (id) => API.delete(`/api/events/${id}`),
};

export const yearStatsAPI = {
  async getYearStats(year) {
    return API.get(`/api/year-stats/${year}`);
  },
};

export const placementGeneralStatsAPI = {
  getYearsMeta: () => API.get("/api/placement-stats/years"),
  getByYear: (year) => API.get(`/api/placement-stats/${year}`),
};

export const adminPlacementGeneralStatsAPI = {
  getMeta: () => API.get("/api/admin/placement-general-stats/meta"),
  importFromExcel: (year, file) => {
    const formData = new FormData();
    formData.append("year", String(year));
    formData.append("file", file);
    return API.post("/api/admin/placement-general-stats/import", formData);
  },
};

export const notificationAPI = {
  getNotifications: () => API.get('/api/notifications'),
  getUnreadCount: () => API.get('/api/notifications/unread/count'),
  markAsSeen: (id) => API.put(`/api/notifications/${id}/seen`),
  markAllAsSeen: () => API.put('/api/notifications/mark-all-seen'),
  deleteNotification: (id) => API.delete(`/api/notifications/${id}`),
  clearAllNotifications: () => API.delete('/api/notifications'),
};

/** Student-owned drive calendar (visits / deadlines / checklists + reminders). */
export const driveCalendarAPI = {
  list: (params = {}) =>
    API.get("/api/drive-calendar", { params: { from: params.from, to: params.to } }),
  create: (body) => API.post("/api/drive-calendar", body),
  update: (entryId, body) =>
    API.patch(`/api/drive-calendar/${encodeURIComponent(entryId)}`, body),
  remove: (entryId) => API.delete(`/api/drive-calendar/${encodeURIComponent(entryId)}`),
  toggleChecklist: (entryId, { itemId, done }) =>
    API.post(`/api/drive-calendar/${encodeURIComponent(entryId)}/checklist/toggle`, {
      itemId,
      done,
    }),
};

/** Public job listings (no login). Listings come from our synced copy, never live from Adzuna. */
export const jobsAPI = {
  list: (params = {}) => API.get("/api/jobs", { params }),
  filters: () => API.get("/api/jobs/filters"),
  recordClick: (jobId) => API.post(`/api/jobs/${encodeURIComponent(jobId)}/click`),
};

const onlineTestPath = (testId, suffix = "") =>
  `/api/online-tests/${encodeURIComponent(testId)}${suffix}`;

/** Student side of online MCQ hiring tests. Scores stay hidden until the separate review unlock. */
export const onlineTestAPI = {
  list: () => API.get("/api/online-tests"),
  get: (testId) => API.get(onlineTestPath(testId)),
  start: (testId, body) => API.post(onlineTestPath(testId, "/start"), body),
  getAttempt: (testId) => API.get(onlineTestPath(testId, "/attempt")),
  saveAnswer: (testId, questionId, body) =>
    API.put(onlineTestPath(testId, `/attempt/answers/${encodeURIComponent(questionId)}`), body),
  recordViolation: (testId, body) => API.post(onlineTestPath(testId, "/attempt/violations"), body),
  heartbeat: (testId) => API.post(onlineTestPath(testId, "/attempt/heartbeat")),
  submit: (testId, body) => API.post(onlineTestPath(testId, "/attempt/submit"), body),
  getReview: (testId) => API.get(onlineTestPath(testId, "/review")),
  createReviewOrder: (testId) => API.post(onlineTestPath(testId, "/review/order")),
};

const mockTestPath = (testId, suffix = "") =>
  `/api/mock-tests/${encodeURIComponent(testId)}${suffix}`;

/** Student side of the three fixed CS mock tests (score + review after submit). */
export const mockTestAPI = {
  list: () => API.get("/api/mock-tests"),
  get: (testId) => API.get(mockTestPath(testId)),
  start: (testId, body) => API.post(mockTestPath(testId, "/start"), body),
  getAttempt: (testId) => API.get(mockTestPath(testId, "/attempt")),
  saveAnswer: (testId, questionId, body) =>
    API.put(mockTestPath(testId, `/attempt/answers/${encodeURIComponent(questionId)}`), body),
  recordViolation: (testId, body) => API.post(mockTestPath(testId, "/attempt/violations"), body),
  submit: (testId) => API.post(mockTestPath(testId, "/attempt/submit")),
};

const ONLINE_TEST_ADMIN = "/api/admin/platform/online-tests";

/** Platform admin: tests (one institution each), results, shortlisting. */
export const platformOnlineTestAPI = {
  listInstitutionNames: () => API.get(`${ONLINE_TEST_ADMIN}/institution-names`),
  listQuestionBanks: () => API.get(`${ONLINE_TEST_ADMIN}/question-banks`),
  listTests: () => API.get(`${ONLINE_TEST_ADMIN}/tests`),
  createTest: (body) => API.post(`${ONLINE_TEST_ADMIN}/tests`, body),
  updateTest: (testId, body) =>
    API.patch(`${ONLINE_TEST_ADMIN}/tests/${encodeURIComponent(testId)}`, body),
  deleteTest: (testId) => API.delete(`${ONLINE_TEST_ADMIN}/tests/${encodeURIComponent(testId)}`),
  getResults: (testId) => API.get(`${ONLINE_TEST_ADMIN}/tests/${encodeURIComponent(testId)}/results`),
  getAttempt: (testId, attemptId) =>
    API.get(
      `${ONLINE_TEST_ADMIN}/tests/${encodeURIComponent(testId)}/attempts/${encodeURIComponent(attemptId)}`
    ),
  setShortlisted: (testId, attemptId, isShortlisted) =>
    API.patch(
      `${ONLINE_TEST_ADMIN}/tests/${encodeURIComponent(testId)}/attempts/${encodeURIComponent(attemptId)}/shortlist`,
      { isShortlisted }
    ),
};

const MOCK_TEST_ADMIN = "/api/admin/platform/mock-tests";

/** Platform admin: view the three seeded mock tests and their attempts. */
export const platformMockTestAPI = {
  listTests: () => API.get(`${MOCK_TEST_ADMIN}/tests`),
  getResults: (testId) => API.get(`${MOCK_TEST_ADMIN}/tests/${encodeURIComponent(testId)}/results`),
  getAttempt: (testId, attemptId) =>
    API.get(
      `${MOCK_TEST_ADMIN}/tests/${encodeURIComponent(testId)}/attempts/${encodeURIComponent(attemptId)}`
    ),
};

export const studentAPI = {
  getStudentByUSN: (usn) => API.get(`/api/students/student-data/${usn}`),
  getStudentByName: (username) => API.get(`/api/students/student-data-by-name/${encodeURIComponent(username)}`),
  getProfile: () => API.get("/api/students/profile"),
  getProfileDiscrepancyStatus: () => API.get("/api/students/profile/discrepancy/status"),
  submitProfileDiscrepancy: () => API.post("/api/students/profile/discrepancy"),
};

export const submissionAPI = {
  getMine: () => API.get("/api/submissions/mine"),
  getSinceLastLogin: (since) =>
    API.get("/api/submissions/since-last-login", {
      params: since ? { since } : {},
    }),
  updateMine: (id, data) => API.put(`/api/submissions/${encodeURIComponent(String(id))}`, data),
  deleteMine: (id) => API.delete(`/api/submissions/${encodeURIComponent(String(id))}`),
};

export const resumeAPI = {
  getDraft: () => API.get("/api/resume/draft"),
  saveDraft: ({ payload, version }) => API.put("/api/resume/draft", { payload, version }),
  exportDocx: (payload) =>
    API.post("/api/resume/export/docx", { payload }, { responseType: "blob" }),
  analyze: ({ payload }) => API.post("/api/resume/analyze", { payload }),
  getUploadAtsQuota: () => API.get("/api/resume/analyze-upload/quota"),
  analyzeUpload: (resumeFile) => {
    const formData = new FormData();
    formData.append("resume", resumeFile);
    return API.post("/api/resume/analyze-upload", formData, { timeout: 60000 });
  },
};

export const billingAPI = {
  getConfig: () => API.get("/api/billing/config"),
  getAccess: (companyId) =>
    API.get("/api/billing/access", {
      params: companyId ? { companyId: String(companyId) } : undefined,
    }),
  quote: ({ planId, categoryId }) =>
    API.post("/api/billing/quote", {
      planId,
      ...(categoryId ? { categoryId } : {}),
    }),
  createOrder: ({ planId, categoryId }) =>
    API.post("/api/billing/orders", {
      planId,
      ...(categoryId ? { categoryId } : {}),
    }),
  confirm: ({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) =>
    API.post("/api/billing/confirm", {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    }),
};

export const prepPathAPI = {
  getQuota: (params = {}) => API.get("/api/prep-path/quota", { params }),
  getPeerDemand: (companyId) =>
    API.get("/api/prep-path/peer-demand", {
      params: { companyId: String(companyId || "") },
    }),
  listPlans: () => API.get("/api/prep-path/plans"),
  getPlan: (id) => API.get(`/api/prep-path/plans/${encodeURIComponent(String(id || ""))}`),
  deletePlan: (id) =>
    API.delete(`/api/prep-path/plans/${encodeURIComponent(String(id || ""))}`),
  getResumeDigest: () => API.get("/api/prep-path/resume-digest"),
  deleteResumeDigest: (digestId) =>
    digestId
      ? API.delete(`/api/prep-path/resume-digest/${encodeURIComponent(String(digestId))}`)
      : API.delete("/api/prep-path/resume-digest"),
  saveResumeDigest: ({ digest, resumeMeta } = {}) =>
    API.put("/api/prep-path/resume-digest", { digest, resumeMeta }),
  parseResume: ({ resumeFile, scope } = {}) => {
    const formData = new FormData();
    formData.append("resume", resumeFile);
    if (scope) formData.append("scope", String(scope));
    return API.post("/api/prep-path/parse-resume", formData, {
      timeout: 60000,
    });
  },
  generate: ({
    companyId,
    role,
    track,
    days,
    hoursPerDay,
    resumeFile,
    jdFile,
    scope,
    reuseResumeDigest = false,
    resumeDigestId = "",
    resumeDigest = "",
    resumeMeta = null,
  }) => {
    const formData = new FormData();
    formData.append("companyId", String(companyId || ""));
    formData.append("role", String(role || ""));
    formData.append("track", String(track || "full_time"));
    formData.append("days", String(days ?? ""));
    formData.append("hoursPerDay", String(hoursPerDay ?? ""));
    if (scope) formData.append("scope", String(scope));
    if (resumeDigest) {
      formData.append("resumeDigest", String(resumeDigest));
      if (resumeMeta) {
        formData.append("resumeMeta", JSON.stringify(resumeMeta));
      }
    } else if (reuseResumeDigest) {
      formData.append("reuseResumeDigest", "true");
      if (resumeDigestId) {
        formData.append("resumeDigestId", String(resumeDigestId));
      }
    } else if (resumeFile) {
      formData.append("resume", resumeFile);
    }
    if (jdFile) formData.append("jd", jdFile);
    return API.post("/api/prep-path/generate", formData, {
      // Large LLM generation; avoid default short axios timeouts.
      timeout: 180000,
    });
  },
  applySchedule: (planId, { style, slotMinutes, slotsPerDay }) =>
    API.post(`/api/prep-path/plans/${encodeURIComponent(String(planId || ""))}/schedule`, {
      style,
      slotMinutes,
      slotsPerDay,
    }),
};

export const placementAPI = {
  submitPlacementData: (companyId, data) => API.post(`/api/placement/${companyId}/placement-data`, data),
};

export const spcAPI = {
  submitPlacement: (data) => API.post('/api/placement/spc/submit', data),
  getPlacementStatus: () => API.get('/api/placement/student/status'),
  companySuggest: (q, limit) =>
    API.get('/api/placement/spc/company-suggest', {
      params: { q, ...(limit != null ? { limit } : {}) },
    }),
  getCompanyRoles: ({ companyId, placementYear, placementContext, branchCode }) =>
    API.get('/api/placement/spc/company-roles', {
      params: {
        companyId,
        placementYear,
        ...(placementContext ? { placementContext } : {}),
        ...(branchCode ? { branchCode } : {}),
      },
    }),
  submitConversionDetails: (data) => API.post('/api/placement/spc/conversion-details', data),
  /** Company contribution submissions + placement/conversion rows filed by this SPC. */
  getMySubmissions: () => API.get('/api/placement/spc/my-submissions'),
  updatePlacementRecord: (placementId, data) =>
    API.put(`/api/placement/spc/placements/${encodeURIComponent(String(placementId || ""))}`, data),
};

export const leaderboardAPI = {
  getLeaderboard: () => API.get('/api/leaderboard'),
  getPreviousDayTopContributor: () => API.get('/api/leaderboard/previous-day-top'),
};

export const interviewAPI = {
  getInterviewEligibility: (params = {}) =>
    interviewHttp.get("/api/interview/eligibility", { params }),
  getFocusOptions: (params = {}) =>
    interviewHttp.get("/api/interview/focus-options", { params }),
  getInterviewLimitRequestStatus: () => interviewHttp.get("/api/interview/limit-request/status"),
  submitInterviewLimitRequest: () => interviewHttp.post("/api/interview/limit-request"),
  async startInterview({
    userId,
    companyId,
    placementVisitType = "",
    placementCluster = "",
    placementYear,
    mergePlacementByType,
    interviewPlanMode = "custom",
    customRounds,
    contentScope,
    role,
    interviewDifficulty,
  }) {
    const res = await interviewHttp.post('/api/interview/start-interview', {
      userId,
      companyId,
      placementVisitType,
      placementCluster,
      placementYear,
      mergePlacementByType,
      interviewPlanMode,
      customRounds,
      ...(contentScope ? { contentScope } : {}),
      ...(role ? { role } : {}),
      ...(interviewDifficulty ? { interviewDifficulty } : {}),
    });
    clearInterviewSummaryCacheForUser(userId);
    if (res?.data?.sessionId) {
      interviewDetailCache.delete(String(res.data.sessionId));
      interviewDetailPromises.delete(String(res.data.sessionId));
    }
    return res;
  },
  async submitAnswer({ sessionId, answer, language }) {
    const body = { sessionId, answer };
    if (language) body.language = language;
    const res = await interviewHttp.post('/api/interview/submit-answer', body, { timeout: 30000 });
    interviewDetailCache.delete(String(sessionId));
    interviewDetailPromises.delete(String(sessionId));
    return res;
  },
  runPreview: ({ sessionId, code, language }) =>
    // C++/Java may need a first-time runtime image pull; keep headroom above default 30s.
    // Cold C++/Java image pulls can exceed 2m; keep above EXECUTION_TIMEOUT_MS (60s) + headroom.
    interviewHttp.post('/api/interview/run-preview', { sessionId, code, language }, { timeout: 180000 }),
  async beginQuestionReattempt({ sessionId }) {
    const res = await interviewHttp.post('/api/interview/begin-question-reattempt', { sessionId });
    interviewDetailCache.delete(String(sessionId));
    interviewDetailPromises.delete(String(sessionId));
    return res;
  },
  async moveToNextRound({ sessionId }) {
    const res = await interviewHttp.post('/api/interview/move-to-next-round', { sessionId });
    interviewDetailCache.delete(String(sessionId));
    interviewDetailPromises.delete(String(sessionId));
    return res;
  },
  async discardInterview(sessionId) {
    const res = await interviewHttp.delete(`/api/interview/discard/${encodeURIComponent(sessionId)}`);
    interviewDetailCache.delete(String(sessionId));
    interviewDetailPromises.delete(String(sessionId));
    interviewSummaryCache.clear();
    interviewSummaryPromises.clear();
    return res;
  },
  async continueInterview(sessionId) {
    const res = await interviewHttp.post(
      `/api/interview/continue/${encodeURIComponent(sessionId)}`
    );
    interviewDetailCache.delete(String(sessionId));
    interviewDetailPromises.delete(String(sessionId));
    interviewSummaryCache.clear();
    interviewSummaryPromises.clear();
    return res;
  },
  getResumableInterview: ({
    userId,
    companyId,
    placementVisitType = "",
    placementCluster = "",
    placementYear,
    mergePlacementByType,
  }) =>
    interviewHttp.get('/api/interview/resume-interview', {
      params: {
        userId,
        companyId,
        placementVisitType,
        placementCluster,
        placementYear,
        mergePlacementByType,
      },
    }),
  getInterviewStatus: (sessionId) =>
    interviewHttp.get(`/api/interview/interview-status/${encodeURIComponent(sessionId)}`, {
      timeout: 15000,
    }),
  async getUserInterviewSessions(userId, options = {}) {
    const page = Number(options.page) || 1;
    const limit = Number(options.limit) || 10;
    const key = getInterviewSummaryCacheKey(userId, page, limit);
    const cached = getFreshCachedEntry(
      interviewSummaryCache,
      key,
      INTERVIEW_SUMMARY_CACHE_TTL_MS
    );
    if (cached) {
      return { data: cached };
    }

    if (!interviewSummaryPromises.has(key)) {
      interviewSummaryPromises.set(
        key,
        interviewHttp.get(`/api/interview/sessions/${encodeURIComponent(userId)}`, {
          params: { page, limit },
        })
          .then((res) => {
            setCachedEntry(interviewSummaryCache, key, res.data);
            return res;
          })
          .finally(() => {
            interviewSummaryPromises.delete(key);
          })
      );
    }
    return interviewSummaryPromises.get(key);
  },
  async getInterviewSessionDetail(sessionId) {
    const key = String(sessionId);
    const cached = getFreshCachedEntry(
      interviewDetailCache,
      key,
      INTERVIEW_DETAIL_CACHE_TTL_MS
    );
    if (cached) {
      return { data: cached };
    }

    if (!interviewDetailPromises.has(key)) {
      interviewDetailPromises.set(
        key,
        interviewHttp.get(`/api/interview/session/${encodeURIComponent(sessionId)}`)
          .then((res) => {
            setCachedEntry(interviewDetailCache, key, res.data);
            return res;
          })
          .finally(() => {
            interviewDetailPromises.delete(key);
          })
      );
    }
    return interviewDetailPromises.get(key);
  },
  invalidateUserInterviewSummaryCache: (userId) => clearInterviewSummaryCacheForUser(userId),
  invalidateInterviewSessionDetailCache: (sessionId) => {
    interviewDetailCache.delete(String(sessionId));
    interviewDetailPromises.delete(String(sessionId));
  },
  async getUserAnalytics(userId) {
    const key = `${encodeURIComponent(String(userId || ""))}:v2`;
    const cached = getFreshCachedEntry(
      interviewAnalyticsCache,
      key,
      INTERVIEW_ANALYTICS_CACHE_TTL_MS
    );
    if (cached) {
      return { data: cached };
    }

    if (!interviewAnalyticsPromises.has(key)) {
      interviewAnalyticsPromises.set(
        key,
        interviewHttp
          .get(`/api/interview/analytics/${encodeURIComponent(userId)}`)
          .then((res) => {
            setCachedEntry(interviewAnalyticsCache, key, res.data);
            return res;
          })
          .finally(() => {
            interviewAnalyticsPromises.delete(key);
          })
      );
    }
    return interviewAnalyticsPromises.get(key);
  },
  invalidateUserInterviewAnalyticsCache: (userId) => {
    const base = encodeURIComponent(String(userId || ""));
    interviewAnalyticsCache.delete(`${base}:v2`);
    interviewAnalyticsPromises.delete(`${base}:v2`);
  },
  deleteMyInterviewAnalytics: () => interviewHttp.delete("/api/interview/analytics"),
  deleteInterviewSession: (sessionId) =>
    interviewHttp.delete(
      `/api/interview/session/${encodeURIComponent(String(sessionId || ""))}`
    ),
  getSlotAvailability: () => interviewHttp.get("/api/interview/slot-bookings/availability"),
  getMySlotBookings: () => interviewHttp.get("/api/interview/slot-bookings/mine"),
  getSlotBookingStatus: (customRounds) =>
    interviewHttp.post("/api/interview/slot-bookings/status", { customRounds }),
  bookSlot: ({ slotKey }) =>
    interviewHttp.post("/api/interview/slot-bookings", { slotKey }),
  rescheduleSlotBooking: ({ bookingId, newSlotKey }) =>
    interviewHttp.post("/api/interview/slot-bookings/reschedule", { bookingId, newSlotKey }),
  cancelSlotBooking: (bookingId) =>
    interviewHttp.delete(`/api/interview/slot-bookings/${encodeURIComponent(bookingId)}`),
  startBehavioralCoach: ({ focus } = {}) =>
    interviewHttp.post("/api/interview/behavioral-coach/start", { focus }, { timeout: 90000 }),
  resumeBehavioralCoach: (attemptId) =>
    interviewHttp.post(
      `/api/interview/behavioral-coach/attempts/${encodeURIComponent(String(attemptId || ""))}/resume`
    ),
  evaluateBehavioralCoach: ({ practiceId, answer }) =>
    interviewHttp.post(
      "/api/interview/behavioral-coach/evaluate",
      { practiceId, answer },
      { timeout: 120000 }
    ),
  getBehavioralCoachAnalytics: (params = {}) =>
    interviewHttp.get("/api/interview/behavioral-coach/analytics", {
      params: { limit: params.limit },
    }),
  deleteBehavioralCoachAttempt: (attemptId, params = {}) =>
    interviewHttp.delete(
      `/api/interview/behavioral-coach/attempts/${encodeURIComponent(String(attemptId || ""))}`,
      { params: { limit: params.limit } }
    ),
  listOpenPeerSessions: (params = {}) =>
    interviewHttp.get("/api/interview/peer-sessions/open", {
      params: { sessionType: params.sessionType },
    }),
  listMyPeerSessions: () => interviewHttp.get("/api/interview/peer-sessions/mine"),
  findPeerSessionByCode: (inviteCode) =>
    interviewHttp.get(
      `/api/interview/peer-sessions/by-code/${encodeURIComponent(String(inviteCode || "").trim())}`
    ),
  getPeerSession: (sessionId) =>
    interviewHttp.get(`/api/interview/peer-sessions/${encodeURIComponent(sessionId)}`),
  createPeerSession: (body) => interviewHttp.post("/api/interview/peer-sessions", body),
  requestJoinPeerSession: ({ sessionId, note }) =>
    interviewHttp.post("/api/interview/peer-sessions/join", {
      sessionId: String(sessionId || "").trim(),
      note: String(note || "").trim(),
    }),
  /** @deprecated use requestJoinPeerSession */
  joinPeerSession: ({ sessionId, note }) =>
    interviewHttp.post("/api/interview/peer-sessions/join", {
      sessionId: String(sessionId || "").trim(),
      note: String(note || "").trim(),
    }),
  acceptPeerJoinRequest: (sessionId, requesterUserId) =>
    interviewHttp.post(`/api/interview/peer-sessions/${encodeURIComponent(sessionId)}/accept`, {
      requesterUserId,
    }),
  rejectPeerJoinRequest: (sessionId, requesterUserId) =>
    interviewHttp.post(`/api/interview/peer-sessions/${encodeURIComponent(sessionId)}/reject`, {
      requesterUserId,
    }),
  cancelPeerJoinRequest: (sessionId) =>
    interviewHttp.post(
      `/api/interview/peer-sessions/${encodeURIComponent(sessionId)}/cancel-request`
    ),
  cancelPeerSession: (sessionId) =>
    interviewHttp.post(`/api/interview/peer-sessions/${encodeURIComponent(sessionId)}/cancel`),
  leavePeerSession: (sessionId) =>
    interviewHttp.post(`/api/interview/peer-sessions/${encodeURIComponent(sessionId)}/leave`),
};

/**
 * Daily / weekly DSA practice challenges.
 * Under /api/interview so production nginx forwards the call to the interview host.
 */
const PRACTICE_CHALLENGE_PREFIX = "/api/interview/practice-challenges";

export const practiceChallengeAPI = {
  getToday: () => interviewHttp.get(`${PRACTICE_CHALLENGE_PREFIX}/today`),
  getWeek: () => interviewHttp.get(`${PRACTICE_CHALLENGE_PREFIX}/week`),
  getById: (challengeId) =>
    interviewHttp.get(`${PRACTICE_CHALLENGE_PREFIX}/${encodeURIComponent(challengeId)}`),
  getHistory: (params = {}) =>
    interviewHttp.get(`${PRACTICE_CHALLENGE_PREFIX}/history`, {
      params: { kind: params.kind, limit: params.limit },
    }),
  runPreview: (challengeId, questionId, { code, language }) =>
    interviewHttp.post(
      `${PRACTICE_CHALLENGE_PREFIX}/${encodeURIComponent(challengeId)}/problems/${encodeURIComponent(questionId)}/run-preview`,
      { code, language },
      { timeout: 120000 }
    ),
  submit: (challengeId, questionId, { code, language }) =>
    interviewHttp.post(
      `${PRACTICE_CHALLENGE_PREFIX}/${encodeURIComponent(challengeId)}/problems/${encodeURIComponent(questionId)}/submit`,
      { code, language },
      { timeout: 120000 }
    ),
};

export default API;
