// import React, { useState } from "react";

// function InterviewTab({ company = {} }) {
//   const [openIndex, setOpenIndex] = useState(null);

//   const toggleAccordion = (index) => {
//     setOpenIndex(openIndex === index ? null : index);
//   };

//   const interviewQuestions = Array.isArray(company.interviewQuestions)
//     ? company.interviewQuestions
//     : company.interviewQuestions
//     ? [company.interviewQuestions]
//     : [];

//   let interviewProcess = [];
//   if (typeof company.interviewProcess === "string") {
//     interviewProcess = company.interviewProcess
//       .split(/(?=Round\s+\d+:)/)
//       .map((round) => round.trim())
//       .filter((round) => round.length > 0);
//   } else if (Array.isArray(company.interviewProcess)) {
//     interviewProcess = company.interviewProcess;
//   }

//   return (
//     <div className="space-y-6 px-4 sm:px-6 lg:px-0 max-w-screen-xl mx-auto">
//       {/* Interview Questions */}
//       {interviewQuestions.length > 0 && (
//         <div className="bg-white shadow-md rounded-lg p-6 border overflow-hidden">
//           <h2 className="text-2xl font-bold mb-4 text-blue-800">
//             Interview Questions
//           </h2>
//           <div className="space-y-4">
//             {interviewQuestions.map((q, index) => (
//               <div
//                 key={index}
//                 className="border rounded-lg shadow-sm bg-gray-100 min-w-0 overflow-hidden"
//               >
//                 <button
//                   onClick={() => toggleAccordion(index)}
//                   className="w-full text-left px-4 py-3 font-semibold text-gray-800 flex justify-between items-center min-w-0"
//                 >
//                   <span className="truncate">Question {index + 1}</span>
//                   <span className="text-lg">{openIndex === index ? "−" : "+"}</span>
//                 </button>

//                 {openIndex === index && (
//                   <div className="px-4 pb-4 text-gray-700 leading-relaxed break-words whitespace-pre-wrap">
//                     {q}
//                   </div>
//                 )}
//               </div>
//             ))}
//           </div>
//         </div>
//       )}

//       {/* Interview Process */}
//       {interviewProcess.length > 0 && (
//         <div className="bg-white shadow-md rounded-lg p-6 border overflow-hidden">
//           <h2 className="text-2xl font-bold mb-4 text-blue-800">
//             Interview Process
//           </h2>
//           <div className="space-y-6 text-gray-700 leading-relaxed">
//             {interviewProcess.map((round, index) => (
//               <div
//                 key={index}
//                 className="p-4 bg-gray-50 rounded-md shadow-sm break-words"
//               >
//                 <p className="font-semibold text-blue-900 mb-2">
//                   {round.split(":")[0]}:
//                 </p>
//                 <p className="whitespace-pre-wrap break-words">
//                   {round.substring(round.indexOf(":") + 1).trim()}
//                 </p>
//               </div>
//             ))}
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }

// export default InterviewTab;

import React, { useState, useRef, useEffect, useMemo } from "react";
import { PrepRoleChromeDark } from "../PrepRoleChrome.jsx";
import {
  buildPrepRoleTabs,
  catalogHasNamedPrepRoles,
  itemMatchesPrepRoleTab,
  pickDefaultPrepRoleTab,
  uniformPrepRoleTabOptions,
} from "../../utils/prepRoleTabs.js";
import { DEFAULT_PLACEMENT_DETAIL_YEAR } from "../../constants/placementYears.js";
import { FaCopy, FaCheck, FaEdit, FaTrash } from "react-icons/fa";
import { API_ENDPOINTS, MESSAGES } from "../../utils/constants";
import { adminCompanyVisitOpts, companyAPI, companyContentAdminAPI } from "../../utils/api";
import { usePrepRoleSwitchTransition } from "../../hooks/usePrepRoleSwitchTransition.js";
import PrepRoleSwitchShimmer from "../PrepRoleSwitchShimmer.jsx";
import LanguageSolutionPanel from "../LanguageSolutionPanel";
import PlatformQuestionEditModal from "../platform/PlatformQuestionEditModal.jsx";
import PlatformQuestionEnhanceBar from "../platform/PlatformQuestionEnhanceBar.jsx";
import PlatformQuestionEnhanceAllButton, {
  PLATFORM_ENHANCE_ALL_FIELDS,
  isCodingOnlyEnhanceField,
  isCodingQuestionKind,
  runEnhanceEverythingForCompany,
} from "../platform/PlatformQuestionEnhanceAllButton.jsx";
import PlatformEnhanceConfirmModal from "../platform/PlatformEnhanceConfirmModal.jsx";
import {
  addPlatformEnhanceBusyKey,
  loadPlatformEnhanceCompletion,
  mergePlatformEnhanceCompletion,
  platformEnhanceBusyFieldsForIndex,
  platformEnhanceBusyKey,
  removePlatformEnhanceBusyKey,
  resolveEnhanceRunIndexes,
  savePlatformEnhanceCompletion,
  shouldEnhanceIndexForRetry,
} from "../../utils/platformEnhanceCompletion.js";
import { clearGeneralCompanyListCache } from "../../utils/generalCompanyListCache.js";
import {
  isCodingDraftKind,
  platformQuestionEditDraft,
  platformQuestionEditPayload,
} from "../../utils/platformQuestionEdit.js";
import PrepSolutionBody from "../PrepSolutionBody";
import PlatformAdminCodeBlock from "../platform/PlatformAdminCodeBlock.jsx";
import SubmissionFeedbackModal from "../SubmissionFeedbackModal";
import BrandLogo from "../BrandLogo.jsx";
import { stripQuestionMarkers } from "../../utils/stripQuestionMarkers";
import { formatSolutionCode } from "../../utils/formatSolutionCode.js";
import { inferSolutionLanguage } from "../../utils/inferSolutionLanguage.js";
import { parseExperienceStoredEntry } from "../../utils/parseExperienceStoredEntry.js";
import {
  composeInterviewProcess,
  composeStoredInterviewExperience,
} from "../../utils/splitExperienceNarrative.js";
import InterviewProcessFields, {
  blankInterviewRound,
} from "./InterviewProcessFields.jsx";
import { submissionPrepRoleField, submissionTargetFields } from "../../utils/submissionTargetFields.js";
import {
  ExperienceEmptyState,
  ExperienceSectionHeader,
  ExperienceStoryCard,
} from "./ExperienceStoryCard.jsx";
import {
  findFocusIndex,
  PREP_FOCUS_HIGHLIGHT_CLASS,
  scrollFocusNode,
} from "../../utils/prepPathCompanyFocus.js";
import QuestionReportButton from "../QuestionReportButton.jsx";
import BookmarkButton from "../BookmarkButton.jsx";
import { bookmarkIdFromCompany } from "../../utils/contentBookmark.js";
import { displayExperienceLikeCount } from "../../utils/experienceLikeDisplay.js";

function questionTextIsPresent(value) {
  return String(value ?? "").trim().length > 0;
}

function InterviewTab({
  company,
  isAdmin,
  onCompanyUpdate,
  isGeneral = false,
  placementYear = DEFAULT_PLACEMENT_DETAIL_YEAR,
  placementListContext,
  placementCompanyVisitId,
  placementCluster,
  focusQuery = "",
  focusQuestionId = "",
  /** General platform: `"questions"` | `"experience"`; college: null (both). */
  generalSection = null,
  /** Platform admins see stored like counts; students see a boosted display count. */
  showRealExperienceLikes = false,
}) {
  const showQuestionsSection =
    generalSection == null || generalSection === "questions";
  const showExperienceSection =
    generalSection == null || generalSection === "experience";
  const contentAdmin = companyContentAdminAPI(isGeneral);
  const [showAddQuestionModal, setShowAddQuestionModal] = useState(false);
  const [showAddProcessModal, setShowAddProcessModal] = useState(false);
  const [newInterviewQuestion, setNewInterviewQuestion] = useState("");
  const [newInterviewSolution, setNewInterviewSolution] = useState("");
  const [processOverview, setProcessOverview] = useState("");
  const [processRounds, setProcessRounds] = useState(() => [blankInterviewRound()]);
  const [processFormError, setProcessFormError] = useState("");
  const [newInterviewProcessAnonymous, setNewInterviewProcessAnonymous] = useState(false);
  const [processDeclaration, setProcessDeclaration] = useState(false);
  const [openIndexQ, setOpenIndexQ] = useState(null);
  const [openSolutionIndex, setOpenSolutionIndex] = useState({});
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [editIQIndex, setEditIQIndex] = useState(null);
  const [editIQQuestion, setEditIQQuestion] = useState("");
  const [editIQSolution, setEditIQSolution] = useState("");
  const [platformDraft, setPlatformDraft] = useState(null);
  const [platformAddDraft, setPlatformAddDraft] = useState(null);
  const [editIPIndex, setEditIPIndex] = useState(null);
  const [editIPContent, setEditIPContent] = useState("");
  const [editIPOverview, setEditIPOverview] = useState("");
  const [editIPRounds, setEditIPRounds] = useState([]);
  const [editIPUsesStoredShape, setEditIPUsesStoredShape] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [enhanceBusyKeys, setEnhanceBusyKeys] = useState(() => new Set());
  const [enhanceAllBusy, setEnhanceAllBusy] = useState(false);
  const [enhanceAllBusyField, setEnhanceAllBusyField] = useState(null);
  const [enhanceAllProgress, setEnhanceAllProgress] = useState(null);
  const [enhanceAllConfirm, setEnhanceAllConfirm] = useState(null);
  const [enhanceCompletedFields, setEnhanceCompletedFields] = useState({});
  const [submissionFeedback, setSubmissionFeedback] = useState(null);
  const [likeOverride, setLikeOverride] = useState({});
  const [likePendingKey, setLikePendingKey] = useState("");
  const [likeError, setLikeError] = useState("");
  const [doneQuestionIds, setDoneQuestionIds] = useState(() => new Set());
  const [progressPendingId, setProgressPendingId] = useState("");
  const [progressError, setProgressError] = useState("");
  const contributionRoleKeyRef = useRef("");

  useEffect(() => {
    setLikeOverride({});
    setLikeError("");
    setProgressError("");
    setProgressPendingId("");
  }, [company?._id]);

  useEffect(() => {
    const ids = Array.isArray(company?.myInterviewProgress?.doneQuestionIds)
      ? company.myInterviewProgress.doneQuestionIds
      : [];
    setDoneQuestionIds(new Set(ids.map((id) => String(id))));
  }, [company?._id, company?.myInterviewProgress]);

  useEffect(() => {
    if (!isGeneral || !company?._id) {
      setEnhanceCompletedFields({});
      return;
    }
    setEnhanceCompletedFields(
      loadPlatformEnhanceCompletion(
        company._id,
        "interview",
        company.platformEnhanceCompletion
      )
    );
  }, [isGeneral, company?._id, company?.platformEnhanceCompletion]);
  const questionRowRefs = useRef({});
  const processRowRefs = useRef({});
  const [focusedProcessIndex, setFocusedProcessIndex] = useState(-1);
  const adminOpts = adminCompanyVisitOpts({
    placementYear,
    placementListContext,
    placementCompanyVisitId: placementCompanyVisitId || company?.placementCompanyVisitId,
    placementCluster,
  });

  // Normalize interview questions
  const interviewQuestions = Array.isArray(company.interviewQuestions)
    ? company.interviewQuestions
    : company.interviewQuestions
    ? [company.interviewQuestions]
    : [];

  const interviewQuestionKinds = Array.isArray(company.interviewQuestions_kind)
    ? company.interviewQuestions_kind
    : [];

  const interviewPrepRoleKeys = Array.isArray(company.interviewQuestions_prepRoleKey)
    ? company.interviewQuestions_prepRoleKey
    : [];
  const prepRoles = Array.isArray(company.prepRoles) ? company.prepRoles : [];
  const roleTabOptions = useMemo(() => uniformPrepRoleTabOptions(prepRoles), [prepRoles]);
  /** `null` = user has not picked a tab yet; use smart default. */
  const [activeInterviewPrepRoleKey, setActiveInterviewPrepRoleKey] = useState(null);
  const [activeExperiencePrepRoleKey, setActiveExperiencePrepRoleKey] = useState(null);
  const interviewRoleItemKeys = useMemo(
    () =>
      interviewQuestions.map((_, index) => String(interviewPrepRoleKeys[index] ?? "")),
    [interviewQuestions, interviewPrepRoleKeys]
  );
  const interviewRoleTabs = useMemo(
    () => buildPrepRoleTabs(prepRoles, interviewRoleItemKeys, roleTabOptions),
    [prepRoles, interviewRoleItemKeys, roleTabOptions]
  );
  const showInterviewRoleChrome =
    isGeneral &&
    (catalogHasNamedPrepRoles(prepRoles) ||
      interviewQuestions.some((q) => questionTextIsPresent(q)));

  const effectiveInterviewPrepRoleKey = useMemo(() => {
    if (!showInterviewRoleChrome) return "";
    const preferred = pickDefaultPrepRoleTab(prepRoles, interviewRoleItemKeys, roleTabOptions);
    if (activeInterviewPrepRoleKey === null) return preferred;
    return interviewRoleTabs.some((tab) => tab.key === activeInterviewPrepRoleKey)
      ? activeInterviewPrepRoleKey
      : preferred;
  }, [
    showInterviewRoleChrome,
    prepRoles,
    interviewRoleItemKeys,
    interviewRoleTabs,
    activeInterviewPrepRoleKey,
    roleTabOptions,
  ]);
  const roleSwitching = usePrepRoleSwitchTransition(
    showInterviewRoleChrome ? effectiveInterviewPrepRoleKey : "__static__"
  );

  const interviewQuestionVisible = (index) => {
    if (!questionTextIsPresent(interviewQuestions[index])) return false;
    if (!showInterviewRoleChrome) return true;
    return itemMatchesPrepRoleTab(
      interviewPrepRoleKeys[index],
      effectiveInterviewPrepRoleKey
    );
  };

  const visibleInterviewQuestionCount = interviewQuestions.filter((_, index) =>
    interviewQuestionVisible(index)
  ).length;
  const totalInterviewQuestionCount = interviewQuestions.filter((q) =>
    questionTextIsPresent(q)
  ).length;

  // Function to convert escape sequences to their actual characters and remove unnecessary quotes
  const unescapeString = (str) => {
    if (typeof str !== "string") return str;
    
    // Handle common escape sequences
    let processed = str
      .replace(/\\n/g, "\n")      // \n -> newline
      .replace(/\\t/g, "\t")      // \t -> tab
      .replace(/\\r/g, "\r")      // \r -> carriage return
      .replace(/\\"/g, '"')       // \" -> double quote
      .replace(/\\'/g, "'")       // \' -> single quote
      .replace(/\\\\/g, "\\");     // \\ -> backslash (must be last to avoid double replacement)
    
    // Remove outer quotes if the string is wrapped in matching quotes
    // Only remove if the entire string is wrapped and there are no quotes in the middle
    const trimmed = processed.trim();
    if (trimmed.length > 1) {
      if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
        const innerContent = trimmed.slice(1, -1);
        // Only remove if there are no unescaped quotes in the middle
        if (!innerContent.includes('"') || innerContent.match(/^["'].*["']$/)) {
          processed = innerContent;
        }
      } else if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
        const innerContent = trimmed.slice(1, -1);
        // Only remove if there are no unescaped quotes in the middle
        if (!innerContent.includes("'") || innerContent.match(/^["'].*["']$/)) {
          processed = innerContent;
        }
      }
    }
    
    return processed;
  };

  // Process interview questions solutions
  // Supported structures (often stored as JSON or JSON-like strings):
  // - [{ "answer": "solution text" }]
  // - [{ "answers": "solution text" }]
  // - [{ "answers": ["line1", "line2"] }]
  // If parsing fails but the string still looks JSON-like, we fall back to
  // regex extraction of just the answer/answers value so we never dump
  // the whole JSON into the UI.
  const solutions =
    company.interviewQuestions_solution?.map((sol) => {
      if (!sol) return "";
      let processedSol = "";
      
      // Handle different input formats
      const extractAnswerFromJsonish = (str) => {
        if (typeof str !== "string") return "";
        const trimmed = str.trim();

        // Try to capture "answer": "...."
        const answerMatch = trimmed.match(/"answer"\s*:\s*"([\s\S]*?)"/);
        if (answerMatch && answerMatch[1]) {
          return answerMatch[1];
        }

        // Try to capture "answers": "...."
        const answersSingleMatch = trimmed.match(/"answers"\s*:\s*"([\s\S]*?)"/);
        if (answersSingleMatch && answersSingleMatch[1]) {
          return answersSingleMatch[1];
        }

        // Try to capture "answers": ["...","..."]
        const answersArrayMatch = trimmed.match(
          /"answers"\s*:\s*\[([\s\S]*?)\]/
        );
        if (answersArrayMatch && answersArrayMatch[1]) {
          const rawInside = answersArrayMatch[1];
          // Grab all quoted strings inside the array
          const itemMatches = [...rawInside.matchAll(/"([\s\S]*?)"/g)].map(
            (m) => m[1]
          );
          if (itemMatches.length > 0) {
            return itemMatches.join("\n\n");
          }
        }

        return "";
      };

      if (typeof sol === "string") {
        // Try to parse as JSON first (handles cases like [{"answer":"solution"}])
        try {
          const parsed = JSON.parse(sol);

          const extractAnswerLike = (obj) => {
            if (!obj || typeof obj !== "object") return "";
            const raw =
              obj.answer ??
              obj.answers ??
              obj.solution ??
              obj.text ??
              obj.content ??
              "";
            // If answers is an array, join lines nicely
            if (Array.isArray(raw)) {
              return raw.map((v) => String(v)).join("\n\n");
            }
            return raw;
          };

          // If it's an array of objects, extract the answer/answers field from first object
          if (Array.isArray(parsed) && parsed.length > 0) {
            const firstItem = parsed[0];
            if (typeof firstItem === "object" && firstItem !== null) {
              processedSol = extractAnswerLike(firstItem);
            } else {
              processedSol = String(firstItem);
            }
          } else if (typeof parsed === "object" && parsed !== null) {
            // Single object, extract answer/answers field
            processedSol = extractAnswerLike(parsed);
          } else {
            processedSol = String(parsed);
          }
        } catch {
          // Not valid JSON, check if it starts and ends with brackets
          const trimmed = sol.trim();
          if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
            // Try one more time to parse after trimming
            try {
              const parsed = JSON.parse(trimmed);
              if (Array.isArray(parsed) && parsed.length > 0) {
                const firstItem = parsed[0];
                if (typeof firstItem === "object" && firstItem !== null) {
                  const raw =
                    firstItem.answer ??
                    firstItem.answers ??
                    firstItem.solution ??
                    firstItem.text ??
                    firstItem.content ??
                    "";
                  processedSol = Array.isArray(raw)
                    ? raw.map((v) => String(v)).join("\n\n")
                    : raw;
                } else {
                  processedSol = String(firstItem);
                }
              } else if (typeof parsed === "object" && parsed !== null) {
                const raw =
                  parsed.answer ??
                  parsed.answers ??
                  parsed.solution ??
                  parsed.text ??
                  parsed.content ??
                  "";
                processedSol = Array.isArray(raw)
                  ? raw.map((v) => String(v)).join("\n\n")
                  : raw;
              } else {
                processedSol = String(parsed);
              }
            } catch {
              // If still can't parse, try regex extraction of answer/answers
              const extracted = extractAnswerFromJsonish(trimmed);
              processedSol =
                extracted || stripQuestionMarkers(trimmed.slice(1, -1));
            }
          } else {
            // Try regex extraction of answer/answers before falling back
            const extracted = extractAnswerFromJsonish(sol);
            processedSol = extracted || stripQuestionMarkers(sol);
          }
        }
      } else if (Array.isArray(sol) && sol.length > 0) {
        // If it's already an array, extract the answer from first object
        const firstItem = sol[0];
        if (typeof firstItem === "object" && firstItem !== null) {
          const raw =
            firstItem.answer ??
            firstItem.answers ??
            firstItem.solution ??
            firstItem.text ??
            firstItem.content ??
            "";
          processedSol = Array.isArray(raw)
            ? raw.map((v) => String(v)).join("\n\n")
            : raw;
        } else {
          processedSol = String(firstItem);
        }
      } else if (typeof sol === "object" && sol !== null) {
        // If it's an object, extract the answer field
        const raw =
          sol.answer ??
          sol.answers ??
          sol.solution ??
          sol.text ??
          sol.content ??
          "";
        processedSol = Array.isArray(raw)
          ? raw.map((v) => String(v)).join("\n\n")
          : raw;
      } else {
        processedSol = String(sol);
      }
      
      // Convert escape sequences to actual characters (e.g., \n -> newline)
      return unescapeString(processedSol);
    }) || [];

  const toggleSolutionAccordion = (questionIdx) => {
    setOpenSolutionIndex((prev) => ({
      ...prev,
      [questionIdx]: !prev[questionIdx],
    }));
  };

  const scrollQuestionRowIntoView = (row) => {
    if (!row) return;
    const offset = 88;
    const targetTop = row.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
  };

  const handleQuestionToggle = (index) => {
    const isClosing = openIndexQ === index;
    const previousOpen = openIndexQ;

    if (!isClosing && previousOpen !== null && previousOpen !== index) {
      setOpenSolutionIndex((prev) => ({ ...prev, [previousOpen]: false }));
    }

    setOpenIndexQ(isClosing ? null : index);

    if (!isClosing) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          scrollQuestionRowIntoView(questionRowRefs.current[index]);
        });
      });
    }
  };

  const handleCopySolution = async (solutionText, index) => {
    try {
      await navigator.clipboard.writeText(solutionText);
      setCopiedIndex(index);
      setTimeout(() => {
        setCopiedIndex(null);
      }, 2000); // Reset after 2 seconds
    } catch (err) {
      console.error("Failed to copy solution:", err);
      // Fallback for older browsers
      const textArea = document.createElement("textarea");
      textArea.value = solutionText;
      textArea.style.position = "fixed";
      textArea.style.opacity = "0";
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand("copy");
        setCopiedIndex(index);
        setTimeout(() => {
          setCopiedIndex(null);
        }, 2000);
      } catch (fallbackErr) {
        console.error("Fallback copy failed:", fallbackErr);
        alert("Failed to copy solution. Please try selecting and copying manually.");
      }
      document.body.removeChild(textArea);
    }
  };

  const closeEditIQ = () => {
    setEditIQIndex(null);
    setEditIQQuestion("");
    setEditIQSolution("");
    setPlatformDraft(null);
  };

  const handleEditIQ = (index, questionText, solutionText) => {
    setEditIQIndex(index);
    if (isGeneral) {
      setPlatformDraft(
        platformQuestionEditDraft({
          question: questionText,
          solutions: company?.interviewQuestions_solutions?.[index],
          intuition: company?.interviewQuestions_intuition?.[index],
          explanation: company?.interviewQuestions_explanation?.[index],
          kind: company?.interviewQuestions_kind?.[index] || "non_coding",
          prepRoleKey: company?.interviewQuestions_prepRoleKey?.[index] || "",
        })
      );
      return;
    }
    setPlatformDraft(null);
    setEditIQQuestion(questionText || "");
    setEditIQSolution(solutionText || "");
  };

  const openPlatformAddInterviewQuestion = () => {
    setPlatformAddDraft(
      platformQuestionEditDraft({
        kind: "coding",
        prepRoleKey: contributionRoleKeyRef.current || effectiveInterviewPrepRoleKey || "",
      })
    );
  };

  const closePlatformAddInterviewQuestion = () => {
    setPlatformAddDraft(null);
  };

  const handleSavePlatformAddInterviewQuestion = async (e) => {
    e.preventDefault();
    if (!company?._id || !platformAddDraft || !contentAdmin.createInterviewQuestion) return;
    setActionLoading(true);
    try {
      await contentAdmin.createInterviewQuestion(
        company._id,
        platformQuestionEditPayload({
          ...platformAddDraft,
          prepRoleKey:
            platformAddDraft.prepRoleKey ||
            contributionRoleKeyRef.current ||
            effectiveInterviewPrepRoleKey ||
            "",
        })
      );
      clearGeneralCompanyListCache();
      if (onCompanyUpdate) onCompanyUpdate();
      closePlatformAddInterviewQuestion();
    } catch (err) {
      console.error(err);
      alert(
        err?.response?.data?.error ||
          err?.response?.data?.message ||
          "Failed to create interview question."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveEditIQ = async (e) => {
    e.preventDefault();
    if (editIQIndex == null || !company?._id) return;
    setActionLoading(true);
    try {
      const body =
        isGeneral && platformDraft
          ? platformQuestionEditPayload({
              ...platformDraft,
              prepRoleKey:
                platformDraft.prepRoleKey ||
                company?.interviewQuestions_prepRoleKey?.[editIQIndex] ||
                "",
            })
          : { question: editIQQuestion, solution: editIQSolution };
      await contentAdmin.updateInterviewQuestion(company._id, editIQIndex, body, adminOpts);
      if (onCompanyUpdate) onCompanyUpdate();
      closeEditIQ();
    } catch (err) {
      console.error(err);
      alert("Failed to update question.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteIQ = async (index) => {
    if (!company?._id || !window.confirm("Delete this interview question?")) return;
    setActionLoading(true);
    try {
      await contentAdmin.deleteInterviewQuestion(company._id, index, adminOpts);
      if (onCompanyUpdate) onCompanyUpdate();
      setOpenIndexQ(null);
    } catch (err) {
      console.error(err);
      alert("Failed to delete question.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleEnhanceIQField = async (index, field) => {
    if (!isGeneral || !company?._id || !contentAdmin.enhanceInterviewQuestionField) return;
    if (enhanceAllBusy) return;
    const key = platformEnhanceBusyKey(index, field);
    if (enhanceBusyKeys.has(key)) return;
    setEnhanceBusyKeys((prev) => addPlatformEnhanceBusyKey(prev, index, field));
    try {
      await contentAdmin.enhanceInterviewQuestionField(company._id, index, field);
      if (onCompanyUpdate) onCompanyUpdate();
    } catch (err) {
      console.error(err);
      alert(
        err?.response?.data?.error ||
          err?.response?.data?.message ||
          "Enhance failed. Try again."
      );
    } finally {
      setEnhanceBusyKeys((prev) => removePlatformEnhanceBusyKey(prev, index, field));
    }
  };

  const requestEnhanceAllIQ = ({
    fields,
    busyField,
    title,
    message,
    confirmLabel,
    successMessage,
    codingOnly = false,
  }) => {
    if (!isGeneral || !company?._id || !contentAdmin.enhanceInterviewQuestionField) return;
    if (enhanceAllBusy || enhanceBusyKeys.size > 0 || actionLoading || enhanceAllConfirm) return;
    const allIndexes = interviewQuestions
      .map((q, index) => {
        if (!questionTextIsPresent(q)) return -1;
        if (codingOnly && !isCodingQuestionKind(interviewQuestionKinds[index])) return -1;
        return index;
      })
      .filter((index) => index >= 0);
    const { indexes, retryFailedOnly } = resolveEnhanceRunIndexes({
      allIndexes,
      completion: enhanceCompletedFields,
      fields,
    });
    if (indexes.length < 1) {
      if (codingOnly) {
        alert("No coding interview questions to enhance for this field.");
      }
      return;
    }
    setEnhanceAllConfirm({
      fields,
      busyField,
      indexes,
      codingOnly,
      retryFailedOnly,
      title: typeof title === "function" ? title(indexes.length, retryFailedOnly) : title,
      message: message(indexes.length, retryFailedOnly),
      confirmLabel:
        typeof confirmLabel === "function"
          ? confirmLabel(indexes.length, retryFailedOnly)
          : confirmLabel,
      successMessage,
    });
  };

  const executeEnhanceAllIQ = async (pending) => {
    if (!pending || !company?._id || !contentAdmin.enhanceInterviewQuestionField) return;
    setEnhanceAllConfirm(null);
    setEnhanceAllBusy(true);
    setEnhanceAllBusyField(pending.busyField);
    setEnhanceAllProgress(null);
    try {
      const summary = await runEnhanceEverythingForCompany({
        indexes: pending.indexes,
        fields: pending.fields,
        enhanceOne: (index, field) =>
          contentAdmin.enhanceInterviewQuestionField(company._id, index, field),
        shouldEnhance: (index, field) => {
          const codingOk =
            !isCodingOnlyEnhanceField(field) ||
            isCodingQuestionKind(interviewQuestionKinds[index]);
          if (!codingOk) return false;
          if (!pending.retryFailedOnly) return true;
          return shouldEnhanceIndexForRetry(enhanceCompletedFields, index, field);
        },
        onProgress: (progress) => {
          setEnhanceAllProgress(progress);
        },
      });
      const nextCompletion = mergePlatformEnhanceCompletion(enhanceCompletedFields, {
        fields: pending.fields,
        fieldStats: summary.fieldStats,
        indexes: pending.indexes,
        retryFailedOnly: Boolean(pending.retryFailedOnly),
      });
      setEnhanceCompletedFields(nextCompletion);
      savePlatformEnhanceCompletion(company._id, "interview", nextCompletion);
      try {
        if (contentAdmin.saveEnhanceCompletion) {
          const res = await contentAdmin.saveEnhanceCompletion(
            company._id,
            "interview",
            nextCompletion
          );
          const serverMap = res?.data?.platformEnhanceCompletion?.interview;
          if (serverMap && typeof serverMap === "object") {
            setEnhanceCompletedFields(serverMap);
            savePlatformEnhanceCompletion(company._id, "interview", serverMap);
          }
        }
      } catch (persistErr) {
        console.error("Failed to persist interview enhance completion:", persistErr);
      }
      clearGeneralCompanyListCache();
      if (onCompanyUpdate) onCompanyUpdate();
      alert(
        summary.failureCount === 0
          ? pending.successMessage(summary.questionCount, pending.retryFailedOnly)
          : `Finished for ${summary.questionCount} question(s): ${summary.successCount} succeeded, ${summary.failureCount} failed.`
      );
    } catch (err) {
      console.error(err);
      alert(
        err?.response?.data?.error ||
          err?.response?.data?.message ||
          "Enhance failed. Try again."
      );
    } finally {
      setEnhanceAllBusy(false);
      setEnhanceAllBusyField(null);
      setEnhanceAllProgress(null);
    }
  };

  const handleEnhanceAllIQField = (field) => {
    const labels = {
      question: "questions",
      intuition: "intuitions",
      explanation: "explanations",
      cpp: "C++ solutions",
      java: "Java solutions",
      python: "Python solutions",
    };
    const label = labels[field] || field;
    const codingOnly = isCodingOnlyEnhanceField(field);
    requestEnhanceAllIQ({
      fields: [field],
      busyField: field,
      codingOnly,
      title: (count, retryFailedOnly) =>
        retryFailedOnly
          ? `Retry ${count} failed ${label}?`
          : `Enhance all ${label}?`,
      confirmLabel: (count, retryFailedOnly) =>
        retryFailedOnly
          ? `Yes, retry ${count} failed`
          : `Yes, enhance ${label}`,
      message: (count, retryFailedOnly) =>
        retryFailedOnly
          ? `Only the ${count} failed ${label} will be enhanced again.\n\nThis is not a full re-run — questions that already succeeded will not be touched.\n\nAre you sure you want to continue?`
          : codingOnly
            ? `This will update ${label} for ${count} coding interview question(s) across every role in this company.\n\nExplanation-only questions are skipped.\n\nThis can take a while. Keep this tab open until it finishes.\n\nAre you sure you want to continue?`
            : `This will update all ${label} for ${count} interview question(s) across every role in this company.\n\nThis can take a while. Keep this tab open until it finishes.\n\nAre you sure you want to continue?`,
      successMessage: (count, retryFailedOnly) =>
        retryFailedOnly
          ? `Retried only the ${count} failed ${label} (successful ones were left unchanged).`
          : codingOnly
            ? `Enhanced ${label} for ${count} coding question(s).`
            : `Enhanced all ${label} for ${count} question(s).`,
    });
  };

  const handleEnhanceAllIQ = () =>
    requestEnhanceAllIQ({
      fields: PLATFORM_ENHANCE_ALL_FIELDS,
      busyField: "all",
      title: (_count, retryFailedOnly) =>
        retryFailedOnly
          ? "Retry failed enhance fields only?"
          : "Enhance everything for this company?",
      confirmLabel: (_count, retryFailedOnly) =>
        retryFailedOnly ? "Yes, retry failures only" : "Yes, enhance everything",
      message: (count, retryFailedOnly) =>
        retryFailedOnly
          ? `Only previously failed enhance fields/questions will be run again.\n\nThis is not a full “Everything” re-run — fields and questions that already succeeded will be skipped.\n\nAre you sure you want to continue?`
          : `This will enhance all ${count} interview question(s) across every role in this company.\n\nQuestion and explanation update for every question. Intuition, C++, Java, and Python run only on coding questions.\n\nThis can take a long time. Keep this tab open until it finishes.\n\nAre you sure you want to continue?`,
      successMessage: (count, retryFailedOnly) =>
        retryFailedOnly
          ? `Retried only failed enhance fields (successful ones were left unchanged).`
          : `Enhanced everything for ${count} question(s).`,
    });

  const closeEditIP = () => {
    setEditIPIndex(null);
    setEditIPContent("");
    setEditIPOverview("");
    setEditIPRounds([]);
    setEditIPUsesStoredShape(false);
  };

  const handleEditIP = (index, process) => {
    const polished = process?.polishedContent;
    const storedRounds = Array.isArray(polished?.rounds) ? polished.rounds : [];
    const overview = String(polished?.overview || "");
    const hasStoredShape =
      overview.trim().length > 0 ||
      storedRounds.some((round) => round?.type || round?.title || round?.details);
    setEditIPIndex(index);
    setEditIPUsesStoredShape(hasStoredShape);
    if (hasStoredShape) {
      setEditIPOverview(overview);
      setEditIPRounds(
        (storedRounds.length ? storedRounds : [{}]).map((round, roundIndex) => ({
          ...blankInterviewRound(),
          id: `stored-${index}-${roundIndex}`,
          type: round?.type || "",
          title: round?.title || "",
          details: round?.details || "",
        }))
      );
      setEditIPContent("");
      return;
    }
    setEditIPOverview("");
    setEditIPRounds([]);
    setEditIPContent(typeof process === "string" ? process : process?.content || "");
  };

  const handleSaveEditIP = async (e) => {
    e.preventDefault();
    if (editIPIndex == null || !company?._id) return;
    const storedRounds = editIPRounds
      .map((round, roundIndex) => ({
        order: roundIndex + 1,
        type: String(round.type || "").trim(),
        title: String(round.title || "").trim(),
        details: String(round.details || "").trim(),
      }))
      .filter((round) => round.type || round.title || round.details);
    const content = editIPUsesStoredShape
      ? composeStoredInterviewExperience({ overview: editIPOverview, rounds: storedRounds })
      : editIPContent;
    if (!String(content || "").trim()) {
      alert("Add an overview or at least one round.");
      return;
    }
    setActionLoading(true);
    try {
      await contentAdmin.updateInterviewProcess(
        company._id,
        editIPIndex,
        editIPUsesStoredShape
          ? {
              content,
              polishedContent: {
                overview: editIPOverview.trim(),
                rounds: storedRounds,
              },
            }
          : { content, polishedContent: null },
        adminOpts
      );
      if (onCompanyUpdate) onCompanyUpdate();
      closeEditIP();
    } catch (err) {
      console.error(err);
      alert("Failed to update entry.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleLikeExperience = async (experienceKey) => {
    if (!experienceKey || !company?._id || likePendingKey) return;
    setLikePendingKey(experienceKey);
    setLikeError("");
    try {
      const response = await companyAPI.likeInterviewExperience(company._id, experienceKey);
      setLikeOverride((prev) => ({
        ...prev,
        [experienceKey]: {
          likeCount: Number(response?.data?.likeCount) || 0,
          likedByMe: response?.data?.likedByMe === true,
        },
      }));
    } catch (err) {
      console.error(err);
      setLikeError(err?.response?.data?.error || "Could not update like. Please try again.");
    } finally {
      setLikePendingKey("");
    }
  };

  const handleDeleteIP = async (index) => {
    if (!company?._id || !window.confirm("Delete this interview process entry?")) return;
    setActionLoading(true);
    try {
      await contentAdmin.deleteInterviewProcess(company._id, index, adminOpts);
      if (onCompanyUpdate) onCompanyUpdate();
    } catch (err) {
      console.error(err);
      alert("Failed to delete entry.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSubmitInterviewQuestion = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(API_ENDPOINTS.SUBMISSIONS, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          companyId: company?._id,
          type: "interviewQuestions",
          content: JSON.stringify({
            question: newInterviewQuestion,
            solution: newInterviewSolution,
          }),
          ...submissionTargetFields({
            isGeneral,
            placementYear,
            placementListContext,
            placementCompanyVisitId,
          }),
          ...submissionPrepRoleField(isGeneral, effectiveInterviewPrepRoleKey),
        }),
      });

      if (!res.ok) throw new Error("Failed to submit interview question");
      const data = await res.json();
      setSubmissionFeedback({
        variant: "success",
        message: data.message || MESSAGES.SUBMISSION_SUCCESS,
      });
      setNewInterviewQuestion("");
      setNewInterviewSolution("");
      setShowAddQuestionModal(false);
    } catch (err) {
      console.error(err);
      setSubmissionFeedback({
        variant: "error",
        message: MESSAGES.SUBMISSION_ERROR,
      });
    }
  };

  const resetInterviewProcessForm = () => {
    setProcessOverview("");
    setProcessRounds([blankInterviewRound()]);
    setProcessFormError("");
    setNewInterviewProcessAnonymous(false);
    setProcessDeclaration(false);
  };

  const handleSubmitInterviewProcess = async (e) => {
    e.preventDefault();
    if (!processDeclaration) {
      setProcessFormError("Please confirm the declaration before submitting.");
      return;
    }
    const content = composeInterviewProcess({
      overview: processOverview,
      rounds: processRounds,
    });
    if (!content || !processRounds.some((round) => round.title.trim() || round.details.trim())) {
      setProcessFormError("Add at least one round before submitting.");
      return;
    }
    setProcessFormError("");
    try {
      const res = await fetch(API_ENDPOINTS.SUBMISSIONS, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          companyId: company?._id,
          type: "interviewProcess",
          content,
          isAnonymous: newInterviewProcessAnonymous,
          ...submissionTargetFields({
            isGeneral,
            placementYear,
            placementListContext,
            placementCompanyVisitId,
          }),
          ...submissionPrepRoleField(isGeneral, contributionRoleKeyRef.current),
        }),
      });

      if (!res.ok) throw new Error("Failed to submit interview process");
      const data = await res.json();
      setSubmissionFeedback({
        variant: "success",
        message: data.message || MESSAGES.SUBMISSION_SUCCESS,
      });
      resetInterviewProcessForm();
      setShowAddProcessModal(false);
    } catch (err) {
      console.error(err);
      setSubmissionFeedback({
        variant: "error",
        message: MESSAGES.SUBMISSION_ERROR,
      });
    }
  };

  // Normalize interview process - handle both legacy string format and new JSON string format
  let interviewProcess = [];
  const processDates = Array.isArray(company.interviewProcessUpdatedAt)
    ? company.interviewProcessUpdatedAt
    : [];
  if (Array.isArray(company.interviewProcess)) {
    interviewProcess = company.interviewProcess
      .map((p, index) => {
        if (!p || (typeof p !== "string" && typeof p !== "object")) return null;
        const parsed = parseExperienceStoredEntry(p, processDates[index]);
        if (!parsed.content) return null;
        return parsed;
      })
      .filter((p) => p !== null);
  } else if (typeof company.interviewProcess === "string" && company.interviewProcess.trim().length > 0) {
    // Legacy support: convert string to array
    interviewProcess = [parseExperienceStoredEntry(company.interviewProcess, processDates[0])];
  }

  const experienceRoleItemKeys = interviewProcess.map((process) =>
    String(process?.prepRoleKey ?? "")
  );
  const experienceRoleTabs = buildPrepRoleTabs(prepRoles, experienceRoleItemKeys, roleTabOptions);
  const showExperienceRoleChrome =
    isGeneral &&
    (catalogHasNamedPrepRoles(prepRoles) || interviewProcess.length > 0);
  const effectiveExperiencePrepRoleKey = (() => {
    if (!showExperienceRoleChrome) return "";
    const preferred = pickDefaultPrepRoleTab(prepRoles, experienceRoleItemKeys, roleTabOptions);
    if (activeExperiencePrepRoleKey === null) return preferred;
    return experienceRoleTabs.some((tab) => tab.key === activeExperiencePrepRoleKey)
      ? activeExperiencePrepRoleKey
      : preferred;
  })();
  contributionRoleKeyRef.current = showExperienceRoleChrome ? effectiveExperiencePrepRoleKey : "";
  const experienceVisible = (process) => {
    if (!showExperienceRoleChrome) return true;
    return itemMatchesPrepRoleTab(process?.prepRoleKey, effectiveExperiencePrepRoleKey);
  };
  const visibleInterviewProcess = interviewProcess.filter(experienceVisible);
  const canTrackInterviewProgress = isGeneral && !isAdmin;
  const interviewQuestionIds = Array.isArray(company?.interviewQuestions_id)
    ? company.interviewQuestions_id
    : [];
  const interviewProgressTotal = interviewQuestionIds.filter((id) => String(id || "").trim()).length;
  const interviewProgressDone = interviewQuestionIds.filter((id) =>
    doneQuestionIds.has(String(id || ""))
  ).length;
  const interviewProgressPercent =
    interviewProgressTotal > 0
      ? Math.round((interviewProgressDone / interviewProgressTotal) * 100)
      : 0;

  const handleToggleInterviewDone = async (questionId, nextDone) => {
    const id = String(questionId || "").trim();
    if (!canTrackInterviewProgress || !company?._id || !id || progressPendingId) return;
    setProgressPendingId(id);
    setProgressError("");
    const previous = new Set(doneQuestionIds);
    setDoneQuestionIds((prev) => {
      const next = new Set(prev);
      if (nextDone) next.add(id);
      else next.delete(id);
      return next;
    });
    try {
      const res = await companyAPI.setInterviewQuestionProgress(company._id, {
        questionId: id,
        done: nextDone,
      });
      const saved = Array.isArray(res?.data?.doneQuestionIds) ? res.data.doneQuestionIds : null;
      if (saved) setDoneQuestionIds(new Set(saved.map((value) => String(value))));
    } catch (error) {
      setDoneQuestionIds(previous);
      setProgressError(
        error?.response?.data?.error || "Could not save progress. Try again."
      );
    } finally {
      setProgressPendingId("");
    }
  };

  useEffect(() => {
    // An exact question id (from an admin report link) wins over text matching.
    const idIndex = focusQuestionId
      ? (Array.isArray(company.interviewQuestions_id)
          ? company.interviewQuestions_id
          : []
        ).indexOf(focusQuestionId)
      : -1;
    const qIdx =
      idIndex >= 0
        ? idIndex
        : findFocusIndex(interviewQuestions, focusQuery, (q) =>
            typeof q === "string" ? q : String(q?.question || q || "")
          );
    if (qIdx >= 0) {
      setActiveInterviewPrepRoleKey(String(interviewPrepRoleKeys[qIdx] ?? ""));
      setOpenIndexQ(qIdx);
      setFocusedProcessIndex(-1);
      // The list can still be switching role tabs; wait a beat before scrolling.
      setTimeout(() => scrollFocusNode(questionRowRefs.current[qIdx]), 150);
      return;
    }
    const pIdx = findFocusIndex(
      interviewProcess,
      focusQuery,
      (p) => p?.content || p
    );
    if (pIdx >= 0) {
      setActiveExperiencePrepRoleKey(String(interviewProcess[pIdx]?.prepRoleKey ?? ""));
      setFocusedProcessIndex(pIdx);
      scrollFocusNode(processRowRefs.current[pIdx]);
    }
  }, [focusQuery, focusQuestionId, company]);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-5 py-4 sm:py-6 space-y-5 sm:space-y-6 text-slate-200">
      <div data-tour="company-contribute-actions" className="space-y-5 sm:space-y-6">
      {showQuestionsSection && showInterviewRoleChrome ? (
        <PrepRoleChromeDark
          prepRoles={prepRoles}
          itemRoleKeys={interviewRoleItemKeys}
          activeKey={effectiveInterviewPrepRoleKey}
          onChange={setActiveInterviewPrepRoleKey}
          ariaLabel="Interview question roles"
          excludeGeneralTab={false}
          alwaysIncludeGeneral={roleTabOptions.alwaysIncludeGeneral}
          switching={roleSwitching}
        />
      ) : null}
      {showQuestionsSection && roleSwitching ? (
        <PrepRoleSwitchShimmer variant="dark" />
      ) : null}
      {showQuestionsSection && !roleSwitching && isAdmin && isGeneral ? (
        <PlatformQuestionEnhanceAllButton
          busy={enhanceAllBusy}
          busyField={enhanceAllBusyField}
          progress={enhanceAllProgress}
          disabled={actionLoading || enhanceBusyKeys.size > 0}
          questionCount={totalInterviewQuestionCount}
          completedFields={enhanceCompletedFields}
          onEnhanceField={handleEnhanceAllIQField}
          onEnhanceEverything={handleEnhanceAllIQ}
        />
      ) : null}
      {showQuestionsSection && !roleSwitching ? (
      <div className="bg-slate-900/70 backdrop-blur border border-slate-800 rounded-xl p-4 sm:p-6">
        <h2 className="text-lg sm:text-xl font-semibold text-indigo-400 mb-3 sm:mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span className="min-w-0">Interview Questions</span>
          <button
            type="button"
            data-tour="company-add-interview-question"
            className="flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 sm:py-1.5 rounded-md shadow-sm hover:shadow-md transition-all duration-200 text-xs sm:text-sm font-medium w-full sm:w-auto"
            onClick={() => {
              if (isAdmin && isGeneral) openPlatformAddInterviewQuestion();
              else setShowAddQuestionModal(true);
            }}
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            <span>Add Interview Question</span>
          </button>
        </h2>
        {canTrackInterviewProgress && interviewProgressTotal > 0 ? (
          <div
            className="mb-3 sm:mb-4 w-full min-w-0 rounded-lg border border-slate-700 bg-slate-800/40 px-3 py-2.5 sm:px-4"
            data-testid="interview-progress-panel"
          >
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p
                className="text-xs sm:text-sm font-medium text-slate-200 tabular-nums"
                data-testid="interview-progress-summary"
              >
                You: {interviewProgressDone} / {interviewProgressTotal} done
              </p>
              <p className="text-xs sm:text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                {interviewProgressPercent}%
              </p>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-slate-700/70"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={interviewProgressPercent}
              aria-label="Interview questions completed"
              data-testid="interview-progress-bar"
            >
              <div
                className="h-full rounded-full bg-emerald-600 transition-[width] duration-300 ease-out dark:bg-emerald-400"
                style={{ width: `${interviewProgressPercent}%` }}
              />
            </div>
          </div>
        ) : null}
        {progressError ? (
          <p className="mb-3 text-sm text-rose-600 dark:text-rose-300" role="alert">
            {progressError}
          </p>
        ) : null}
        {visibleInterviewQuestionCount > 0 ? (
          <div className="space-y-3 sm:space-y-4">
            {interviewQuestions.map((q, index) => {
              if (!interviewQuestionVisible(index)) return null;
              const displayNumber = interviewQuestions
                .slice(0, index + 1)
                .filter((_, i) => interviewQuestionVisible(i)).length;
              return (
              <div
                key={index}
                ref={(el) => {
                  questionRowRefs.current[index] = el;
                }}
                data-interview-question
                className={`interview-question-row border border-slate-700 rounded-lg bg-slate-800/60 min-w-0 overflow-hidden ${
                  (focusQuery || focusQuestionId) && openIndexQ === index
                    ? PREP_FOCUS_HIGHLIGHT_CLASS
                    : ""
                }`}
              >
                <div className="flex items-center gap-1 sm:gap-2">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleQuestionToggle(index)}
                    className="flex-1 text-left px-3 py-3 sm:px-4 sm:py-3 font-semibold text-slate-200 flex justify-between items-center min-w-0 gap-2 text-sm sm:text-base"
                  >
                    <span className="inline-flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="truncate">Question {displayNumber}</span>
                      {isCodingQuestionKind(interviewQuestionKinds[index]) ? (
                        <span className="shrink-0 rounded-md border border-blue-700/50 bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-blue-800 dark:border-blue-400/50 dark:bg-blue-500/20 dark:text-blue-200">
                          DSA
                        </span>
                      ) : null}
                      {canTrackInterviewProgress &&
                      doneQuestionIds.has(String(interviewQuestionIds[index] || "")) ? (
                        <span className="shrink-0 rounded-md border border-emerald-700/40 bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-800 dark:border-emerald-400/50 dark:bg-emerald-500/20 dark:text-emerald-200">
                          Done
                        </span>
                      ) : null}
                    </span>
                    <span className="text-base sm:text-lg text-slate-400 shrink-0">
                      {openIndexQ === index ? "−" : "+"}
                    </span>
                  </button>
                  {isGeneral && !isAdmin ? (
                    <div
                      className="flex items-center pr-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <BookmarkButton
                        key={`bookmark-${company.interviewQuestions_id?.[index] || index}`}
                        companyId={company._id}
                        kind="interviewQuestions"
                        itemId={company.interviewQuestions_id?.[index]}
                        bookmarkId={bookmarkIdFromCompany(
                          company,
                          "interviewQuestions",
                          company.interviewQuestions_id?.[index]
                        )}
                        label={`interview question ${displayNumber}`}
                      />
                      <QuestionReportButton
                        key={company.interviewQuestions_id?.[index] || index}
                        companyId={company._id}
                        field="interviewQuestions"
                        questionId={company.interviewQuestions_id?.[index]}
                        existingReport={
                          company.myQuestionReports?.[company.interviewQuestions_id?.[index]] ||
                          null
                        }
                        questionLabel={`interview question ${displayNumber}`}
                      />
                    </div>
                  ) : null}
                  {isAdmin && (
                    <div className="flex items-center gap-1 pr-2" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => handleEditIQ(index, q, solutions[index])}
                        className="p-2 rounded-md text-amber-400 hover:bg-slate-700 transition-colors"
                        title="Edit question"
                      >
                        <FaEdit className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteIQ(index)}
                        disabled={actionLoading}
                        className="p-2 rounded-md text-red-400 hover:bg-slate-700 transition-colors disabled:opacity-50"
                        title="Delete question"
                      >
                        <FaTrash className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {openIndexQ === index && (
                  <div className="px-3 pb-4 sm:px-4 text-slate-300 text-sm sm:text-base leading-7 sm:leading-relaxed space-y-4 break-words whitespace-pre-wrap">
                    <p className="min-w-0">{q}</p>
                    {canTrackInterviewProgress && interviewQuestionIds[index] ? (
                      <div>
                        <button
                          type="button"
                          data-testid={`interview-mark-done-${interviewQuestionIds[index]}`}
                          disabled={progressPendingId === String(interviewQuestionIds[index])}
                          onClick={(event) => {
                            event.stopPropagation();
                            const questionId = String(interviewQuestionIds[index]);
                            handleToggleInterviewDone(
                              questionId,
                              !doneQuestionIds.has(questionId)
                            );
                          }}
                          className={`inline-flex w-full items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors disabled:opacity-60 sm:w-auto sm:py-1.5 sm:text-sm ${
                            doneQuestionIds.has(String(interviewQuestionIds[index]))
                              ? "border-emerald-700/50 bg-emerald-100 text-emerald-900 hover:bg-emerald-200 dark:border-emerald-400/60 dark:bg-emerald-500/20 dark:text-emerald-100 dark:hover:bg-emerald-500/30"
                              : "border-indigo-300 bg-indigo-50 text-indigo-800 hover:border-indigo-500 hover:bg-indigo-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-indigo-400 dark:hover:text-white"
                          }`}
                        >
                          {doneQuestionIds.has(String(interviewQuestionIds[index])) ? (
                            <>
                              <FaCheck className="h-3 w-3 shrink-0" aria-hidden />
                              <span className="truncate">Done · click to undo</span>
                            </>
                          ) : (
                            "Mark as done"
                          )}
                        </button>
                      </div>
                    ) : null}

                    {isAdmin && isGeneral ? (
                      <PlatformQuestionEnhanceBar
                        busyFields={platformEnhanceBusyFieldsForIndex(
                          enhanceBusyKeys,
                          index
                        )}
                        disabled={actionLoading || enhanceAllBusy}
                        isCoding={isCodingQuestionKind(interviewQuestionKinds[index])}
                        onEnhance={(field) => handleEnhanceIQField(index, field)}
                      />
                    ) : null}

                    {(() => {
                      const langSol = company.interviewQuestions_solutions?.[index];
                      const intuition = String(
                        company.interviewQuestions_intuition?.[index] || ""
                      ).trim();
                      const explanation = String(
                        company.interviewQuestions_explanation?.[index] || ""
                      ).trim();
                      const hasLang =
                        Boolean(String(langSol?.cpp || "").trim()) ||
                        Boolean(String(langSol?.java || "").trim()) ||
                        Boolean(String(langSol?.python || "").trim()) ||
                        Boolean(intuition) ||
                        Boolean(explanation);
                      const fallback = solutions[index];
                      const hasAny = hasLang || Boolean(String(fallback || "").trim());
                      if (!hasAny) {
                        return (
                      <div className="border border-slate-700 rounded-lg bg-slate-800/60 overflow-hidden">
                        <div className="px-3 py-2.5 sm:px-4 sm:py-2">
                          <p className="text-xs sm:text-sm text-slate-400 italic">
                            Solution not yet provided
                          </p>
                        </div>
                      </div>
                        );
                      }
                      return (
                      <div className="min-w-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-800/60">
                        <button
                          type="button"
                          onClick={() => toggleSolutionAccordion(index)}
                          className="w-full text-left px-3 py-2.5 sm:px-4 sm:py-2 font-medium text-indigo-400 flex justify-between items-center gap-2 border-b border-slate-700 bg-slate-900/40"
                        >
                          <span>View Solution</span>
                          <span className="text-base sm:text-lg text-slate-400 shrink-0">
                            {openSolutionIndex[index] ? "−" : "+"}
                          </span>
                        </button>
                        {openSolutionIndex[index] &&
                          (hasLang ? (
                            <div className="p-2 sm:p-3">
                              <LanguageSolutionPanel
                                solutions={langSol}
                                intuition={intuition}
                                explanation={explanation}
                                fallbackCode={fallback}
                                copied={copiedIndex === index}
                                onCopy={(code) => handleCopySolution(code, index)}
                                embedded
                                richTextVariant="theme"
                                platformAdminCodeDisplay={isGeneral}
                              />
                            </div>
                          ) : (
                            <div className="p-2 sm:p-3">
                              {isGeneral &&
                              ["cpp", "java", "python"].includes(
                                inferSolutionLanguage(formatSolutionCode(solutions[index]))
                              ) ? (
                                <PlatformAdminCodeBlock
                                  code={solutions[index]}
                                  language={inferSolutionLanguage(
                                    formatSolutionCode(solutions[index])
                                  )}
                                  toolbar={
                                    <button
                                      type="button"
                                      onClick={() => handleCopySolution(solutions[index], index)}
                                      className="rounded-lg bg-slate-800/95 hover:bg-slate-700 text-slate-200 px-2 py-1.5 text-xs font-medium transition-colors border border-slate-600 flex items-center gap-1.5"
                                      title="Copy solution"
                                    >
                                      {copiedIndex === index ? (
                                        <>
                                          <FaCheck className="w-3 h-3 shrink-0" />
                                          <span>Copied!</span>
                                        </>
                                      ) : (
                                        <>
                                          <FaCopy className="w-3 h-3 shrink-0" />
                                          <span>Copy</span>
                                        </>
                                      )}
                                    </button>
                                  }
                                />
                              ) : (
                                <PrepSolutionBody
                                  code={solutions[index]}
                                  richTextVariant="theme"
                                  toolbar={
                                    <button
                                      type="button"
                                      onClick={() => handleCopySolution(solutions[index], index)}
                                      className="rounded-lg bg-slate-800/95 hover:bg-slate-700 text-slate-200 px-2 py-1.5 text-xs font-medium transition-colors border border-slate-600 flex items-center gap-1.5"
                                      title="Copy solution"
                                    >
                                      {copiedIndex === index ? (
                                        <>
                                          <FaCheck className="w-3 h-3 shrink-0" />
                                          <span>Copied!</span>
                                        </>
                                      ) : (
                                        <>
                                          <FaCopy className="w-3 h-3 shrink-0" />
                                          <span>Copy</span>
                                        </>
                                      )}
                                    </button>
                                  }
                                />
                              )}
                            </div>
                          ))}
                      </div>
                      );
                    })()}
                  </div>
                )}
              </div>
              );
            })}
          </div>
        ) : totalInterviewQuestionCount > 0 && showInterviewRoleChrome ? (
          <p className="text-slate-400">
            No questions for this role yet. Use Add Interview Question to contribute one.
          </p>
        ) : (
          <p className="text-slate-400">No interview questions yet.</p>
        )}
      </div>
      ) : null}

      {showExperienceSection && showExperienceRoleChrome ? (
        <PrepRoleChromeDark
          prepRoles={prepRoles}
          itemRoleKeys={experienceRoleItemKeys}
          activeKey={effectiveExperiencePrepRoleKey}
          onChange={setActiveExperiencePrepRoleKey}
          ariaLabel="Interview experience roles"
          excludeGeneralTab={false}
          alwaysIncludeGeneral={roleTabOptions.alwaysIncludeGeneral}
        />
      ) : null}
      {showExperienceSection ? (
      <div className="bg-slate-900/70 backdrop-blur border border-slate-800 rounded-xl p-4 sm:p-6">
        <ExperienceSectionHeader
          title="Interview experience"
          count={visibleInterviewProcess.length}
          addLabel="Add interview experience"
          onAdd={() => setShowAddProcessModal(true)}
          variant="dark"
        />

        {visibleInterviewProcess.length > 0 ? (
          <div className="space-y-3 sm:space-y-4">
            {interviewProcess.map((process, index) => {
              if (!experienceVisible(process)) return null;
              const processContent = process.content || process;
              const experienceKey = String(process.experienceKey || "");
              const like = likeOverride[experienceKey] || {
                likeCount: process.likeCount,
                likedByMe: process.likedByMe,
              };
              const displayedLikeCount = displayExperienceLikeCount({
                experienceKey,
                realLikeCount: like.likeCount,
                showRealLikes: showRealExperienceLikes,
              });

              return (
                <div
                  key={experienceKey || index}
                  ref={(el) => {
                    processRowRefs.current[index] = el;
                  }}
                >
                <ExperienceStoryCard
                  key={experienceKey || index}
                  content={processContent}
                  polishedContent={process.polishedContent}
                  layout={isAdmin ? "stored" : "story"}
                  overviewLabel="Overview of the interview"
                  highlighted={focusedProcessIndex === index}
                  forceExpanded={focusedProcessIndex === index}
                  variant="dark"
                  showContributor={false}
                  likeCount={displayedLikeCount}
                  likedByMe={like.likedByMe === true}
                  likePending={likePendingKey === experienceKey}
                  onLike={
                    experienceKey ? () => handleLikeExperience(experienceKey) : null
                  }
                  headerAction={
                    isGeneral && !isAdmin && experienceKey.startsWith("p:") ? (
                      <BookmarkButton
                        companyId={company._id}
                        kind="interviewExperiences"
                        itemId={experienceKey}
                        bookmarkId={bookmarkIdFromCompany(
                          company,
                          "interviewExperiences",
                          experienceKey
                        )}
                        label="this interview experience"
                      />
                    ) : null
                  }
                  adminActions={
                    isAdmin ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleEditIP(index, process)}
                          className="rounded-md p-2 text-amber-400 transition-colors hover:bg-slate-700"
                          title="Edit entry"
                        >
                          <FaEdit className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteIP(index)}
                          disabled={actionLoading}
                          className="rounded-md p-2 text-red-400 transition-colors hover:bg-slate-700 disabled:opacity-50"
                          title="Delete entry"
                        >
                          <FaTrash className="h-4 w-4" />
                        </button>
                      </>
                    ) : null
                  }
                />
                </div>
              );
            })}
          </div>
        ) : (
          <ExperienceEmptyState
            message="No interview experiences yet. Share the rounds you faced so others can prepare."
            actionLabel="Add interview experience"
            onAction={() => setShowAddProcessModal(true)}
            variant="dark"
          />
        )}
        {likeError ? (
          <p className="mt-3 text-sm text-red-400" role="alert">
            {likeError}
          </p>
        ) : null}
      </div>
      ) : null}
      </div>

      {/* Add Interview Question Modal */}
      {showAddQuestionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm px-4">
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-theme bg-theme-card shadow-2xl">
            <div className="border-b border-theme bg-theme-card px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="h-14 w-24 shrink-0 rounded-lg border border-theme bg-white/95 p-2 shadow-sm">
                  <BrandLogo />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-theme-primary">Add Interview Question</h3>
                  <p className="mt-1 text-sm text-theme-secondary">Add a high-quality interview prompt with optional answer guidance.</p>
                </div>
              </div>
            </div>
            <form onSubmit={handleSubmitInterviewQuestion} className="space-y-5 px-6 py-5">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-theme-primary">Question</label>
                <textarea
                  value={newInterviewQuestion}
                  onChange={(e) => setNewInterviewQuestion(e.target.value)}
                  placeholder="Enter the interview question"
                  className="w-full min-h-[130px] rounded-xl border border-theme bg-theme-input px-4 py-3 text-theme-primary placeholder:text-theme-muted focus:outline-none focus:ring-2 focus:ring-theme-accent"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-theme-primary">Suggested answer (optional)</label>
                <textarea
                  value={newInterviewSolution}
                  onChange={(e) => setNewInterviewSolution(e.target.value)}
                  placeholder="Add key points, approach, or sample answer"
                  className="w-full min-h-[130px] rounded-xl border border-theme bg-theme-input px-4 py-3 text-theme-primary placeholder:text-theme-muted focus:outline-none focus:ring-2 focus:ring-theme-accent"
                />
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  className="rounded-lg border border-theme px-5 py-2.5 text-sm font-medium text-theme-secondary hover:bg-theme-nav transition-colors"
                  onClick={() => {
                    setShowAddQuestionModal(false);
                    setNewInterviewQuestion("");
                    setNewInterviewSolution("");
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-theme-accent px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity"
                >
                  Submit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Interview Process Modal */}
      {showAddProcessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm px-4 py-6">
          <div className="flex max-h-[min(90vh,860px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-theme bg-theme-card shadow-2xl">
            <div className="border-b border-theme bg-theme-card px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="h-14 w-52 shrink-0 rounded-lg border border-theme bg-white/95 px-3 py-2 shadow-sm">
                  <BrandLogo />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-theme-primary">Add interview experience</h3>
                  <p className="mt-1 text-sm text-theme-secondary">Add the overview, then enter each round separately.</p>
                </div>
              </div>
            </div>
            <form onSubmit={handleSubmitInterviewProcess} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
                <InterviewProcessFields
                  overview={processOverview}
                  onOverviewChange={setProcessOverview}
                  rounds={processRounds}
                  onRoundsChange={setProcessRounds}
                  error={processFormError}
                />
                <label className="flex items-start gap-3 rounded-xl border border-theme bg-theme-input/50 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={newInterviewProcessAnonymous}
                    onChange={(e) => setNewInterviewProcessAnonymous(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-theme text-theme-accent focus:ring-theme-accent"
                  />
                  <span className="text-sm text-theme-secondary">
                    Submit anonymously (your name will be hidden in public interview experience view).
                  </span>
                </label>
                <label className="flex items-start gap-3 rounded-xl border border-theme bg-theme-input/50 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={processDeclaration}
                    onChange={(e) => {
                      setProcessDeclaration(e.target.checked);
                      if (e.target.checked) setProcessFormError("");
                    }}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-theme text-theme-accent focus:ring-theme-accent"
                    required
                  />
                  <span className="text-sm text-theme-secondary">
                    I confirm that the information I am submitting is accurate and based on my own
                    participation in this company&apos;s interview process. I understand the platform
                    may contact me by email to verify this submission.
                  </span>
                </label>
              </div>
              <div className="flex items-center justify-end gap-3 border-t border-theme px-6 py-4">
                <button
                  type="button"
                  className="rounded-lg border border-theme px-5 py-2.5 text-sm font-medium text-theme-secondary hover:bg-theme-nav transition-colors"
                  onClick={() => {
                    setShowAddProcessModal(false);
                    resetInterviewProcessForm();
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!processDeclaration}
                  className="rounded-lg bg-theme-accent px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  Submit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isGeneral && platformAddDraft ? (
        <PlatformQuestionEditModal
          title="Add Interview Question"
          draft={platformAddDraft}
          onChange={setPlatformAddDraft}
          onSubmit={handleSavePlatformAddInterviewQuestion}
          onCancel={closePlatformAddInterviewQuestion}
          saving={actionLoading}
          showKindSelect
          showCodingFields
          requireExplanation={false}
          showBrandLogo
          subtitle="Submit a clear interview question with an optional solution."
        />
      ) : null}

      {isGeneral && editIQIndex !== null && platformDraft ? (
        <PlatformQuestionEditModal
          title={`Edit Interview Question ${editIQIndex + 1}`}
          draft={platformDraft}
          onChange={setPlatformDraft}
          onSubmit={handleSaveEditIQ}
          onCancel={closeEditIQ}
          saving={actionLoading}
          showCodingFields={isCodingDraftKind(platformDraft.kind)}
          requireExplanation={false}
        />
      ) : null}

      {/* Edit Interview Question modal (admin) */}
      {!isGeneral && editIQIndex !== null && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50 z-50">
          <div className="bg-slate-800 border border-slate-700 p-6 rounded-xl w-96 max-w-[90vw]">
            <h3 className="text-lg font-semibold mb-4 text-amber-400">Edit Interview Question {editIQIndex + 1}</h3>
            <form onSubmit={handleSaveEditIQ} className="space-y-3">
              <textarea
                value={editIQQuestion}
                onChange={(e) => setEditIQQuestion(e.target.value)}
                placeholder="Question"
                className="w-full p-3 border border-slate-600 rounded-lg bg-slate-900 text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
              <textarea
                value={editIQSolution}
                onChange={(e) => setEditIQSolution(e.target.value)}
                placeholder="Solution (optional)"
                className="w-full p-3 border border-slate-600 rounded-lg bg-slate-900 text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="flex justify-end gap-2">
                <button type="button" className="px-4 py-2 border border-slate-600 rounded-lg text-slate-300 hover:bg-slate-700" onClick={closeEditIQ}>Cancel</button>
                <button type="submit" disabled={actionLoading} className="px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50">{actionLoading ? "Saving…" : "Save"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Interview Process modal (admin) */}
      {editIPIndex !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm px-4 py-6">
          <div className="flex max-h-[min(90vh,860px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-theme bg-theme-card shadow-2xl">
            <div className="shrink-0 border-b border-theme px-6 py-4">
              <h3 className="text-xl font-semibold text-theme-primary">
                Edit Interview Process {editIPIndex + 1}
              </h3>
              <p className="mt-1 text-sm text-theme-secondary">
                {editIPUsesStoredShape
                  ? "Overview, type, title, and details are saved exactly as shown."
                  : "This entry is saved as one write-up."}
              </p>
            </div>
            <form onSubmit={handleSaveEditIP} className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
                {editIPUsesStoredShape ? (
                  <InterviewProcessFields
                    overview={editIPOverview}
                    onOverviewChange={setEditIPOverview}
                    rounds={editIPRounds}
                    onRoundsChange={setEditIPRounds}
                    showRoundType
                  />
                ) : (
                  <textarea
                    value={editIPContent}
                    onChange={(e) => setEditIPContent(e.target.value)}
                    placeholder="Content"
                    className="w-full min-h-[280px] whitespace-pre-wrap rounded-xl border border-theme bg-theme-input px-4 py-3 text-theme-primary placeholder:text-theme-muted focus:outline-none focus:ring-2 focus:ring-theme-accent"
                    required
                  />
                )}
              </div>
              <div className="flex shrink-0 justify-end gap-3 border-t border-theme bg-theme-card px-6 py-4">
                <button
                  type="button"
                  className="rounded-lg border border-theme px-5 py-2.5 text-sm font-medium text-theme-secondary transition-colors hover:bg-theme-nav"
                  onClick={closeEditIP}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="rounded-lg bg-theme-accent px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
                >
                  {actionLoading ? "Saving…" : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <SubmissionFeedbackModal
        open={submissionFeedback !== null}
        onClose={() => setSubmissionFeedback(null)}
        variant={submissionFeedback?.variant}
        statusMessage={submissionFeedback?.message}
      />

      <PlatformEnhanceConfirmModal
        open={enhanceAllConfirm !== null}
        title={enhanceAllConfirm?.title}
        message={enhanceAllConfirm?.message}
        confirmLabel={enhanceAllConfirm?.confirmLabel}
        onCancel={() => setEnhanceAllConfirm(null)}
        onConfirm={() => executeEnhanceAllIQ(enhanceAllConfirm)}
      />
    </div>
  );
}

export default InterviewTab;


