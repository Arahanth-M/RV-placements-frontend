// import React, { useState } from "react";

// function OATab({ company = {} }) {
//   const [openQuestionIndex, setOpenQuestionIndex] = useState(null);
//   const [openSolutionIndex, setOpenSolutionIndex] = useState(null);

//   const toggleQuestionAccordion = (index) => {
//     setOpenQuestionIndex(openQuestionIndex === index ? null : index);
//     setOpenSolutionIndex(null);
//   };

//   const toggleSolutionAccordion = (index) => {
//     setOpenSolutionIndex(openSolutionIndex === index ? null : index);
//   };

//   return (
//     <div className="space-y-6 px-4 sm:px-6 lg:px-0 max-w-screen-xl mx-auto">
//       {/* MCQs */}
//       {company.mcqQuestions && company.mcqQuestions.length > 0 && (
//         <div className="bg-white shadow-md rounded-lg p-6 border mb-6 overflow-hidden">
//           <h2 className="text-2xl font-bold mb-4 text-blue-800">MCQs</h2>
//           {company.mcqQuestions.map((q, index) => (
//             <div
//               key={index}
//               className="border p-4 my-3 rounded bg-gray-50 shadow-sm break-words min-w-0"
//             >
//               <p className="font-medium text-gray-800 break-words">
//                 {index + 1}. {q.question}
//               </p>
//               <div className="mt-2 space-y-1 break-words">
//                 <p className="break-words">A. {q.optionA}</p>
//                 <p className="break-words">B. {q.optionB}</p>
//                 <p className="break-words">C. {q.optionC}</p>
//                 <p className="break-words">D. {q.optionD}</p>
//               </div>
//               <p className="mt-2 text-green-700 font-semibold break-words">
//                 ✅ Correct Answer: {q.answer}
//               </p>
//             </div>
//           ))}
//         </div>
//       )}

//       {/* Online Questions */}
//       {company.onlineQuestions && company.onlineQuestions.length > 0 && (
//         <div className="bg-white shadow-md rounded-lg p-6 border overflow-hidden">
//           <h2 className="text-2xl font-bold mb-4 text-blue-800">
//             Online Questions
//           </h2>
//           <div className="space-y-4">
//             {company.onlineQuestions.map((q, index) => (
//               <div
//                 key={index}
//                 className="border rounded-lg shadow-sm bg-gray-100 min-w-0 overflow-hidden"
//               >
//                 <button
//                   onClick={() => toggleQuestionAccordion(index)}
//                   className="w-full text-left px-4 py-3 font-semibold text-gray-800 flex justify-between items-center min-w-0"
//                 >
//                   <span className="truncate">Question {index + 1}</span>
//                   <span className="text-lg">
//                     {openQuestionIndex === index ? "−" : "+"}
//                   </span>
//                 </button>

//                 {openQuestionIndex === index && (
//                   <div className="px-4 pb-4 text-gray-700 leading-relaxed space-y-3 break-words whitespace-pre-wrap">
//                     <p className="break-words">{q}</p>

//                     {company.onlineQuestions_solution &&
//                       company.onlineQuestions_solution[index] && (
//                         <div className="border rounded-lg bg-white shadow-sm overflow-hidden">
//                           <button
//                             onClick={() => toggleSolutionAccordion(index)}
//                             className="w-full text-left px-4 py-2 font-medium text-blue-700 flex justify-between items-center"
//                           >
//                             <span>View Solution</span>
//                             <span className="text-lg">
//                               {openSolutionIndex === index ? "−" : "+"}
//                             </span>
//                           </button>

//                           {openSolutionIndex === index && (
//                             <div className="px-4 pb-4">
//                               <pre className="bg-gray-900 text-green-200 rounded-lg p-4 overflow-x-auto max-w-full text-sm leading-relaxed whitespace-pre-wrap break-words">
//                                 <code className="language-cpp break-words">
//                                   {company.onlineQuestions_solution[index]}
//                                 </code>
//                               </pre>
//                             </div>
//                           )}
//                         </div>
//                       )}
//                   </div>
//                 )}
//               </div>
//             ))}
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }

// export default OATab;

// import React, { useState } from "react";

// function OATab({ company }) {
//   const [showModal, setShowModal] = useState(false);
//   const [question, setQuestion] = useState("");
//   const [solution, setSolution] = useState("");
//   const [openQuestionIndex, setOpenQuestionIndex] = useState(null);
//   const [openSolutionIndex, setOpenSolutionIndex] = useState(null);

//   const handleSubmit = async (e) => {
//     e.preventDefault();
//     try {
//       const res = await fetch("http://localhost:7779/api/submissions", {
//         method: "POST",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify({
//           companyId: company._id,
//           type: "onlineQuestions",
//           content: JSON.stringify({ question, solution }),
//         }),
//       });

//       if (!res.ok) throw new Error("Failed to submit");
//       const data = await res.json();
//       alert(data.message);

//       setQuestion("");
//       setSolution("");
//       setShowModal(false);
//     } catch (err) {
//       console.error(err);
//       alert("Something went wrong. Try again.");
//     }
//   };

//   const toggleQuestionAccordion = (index) => {
//     setOpenQuestionIndex(openQuestionIndex === index ? null : index);
//     setOpenSolutionIndex(null);
//   };

//   const toggleSolutionAccordion = (index) => {
//     setOpenSolutionIndex(openSolutionIndex === index ? null : index);
//   };

//   // Parse questions safely if stored as JSON
//   const parsedOA =
//     company.onlineQuestions?.map((qa) => {
//       try {
//         return JSON.parse(qa);
//       } catch {
//         return { question: qa, solution: "" };
//       }
//     }) || [];

//   return (
//     <div className="space-y-6 px-4 sm:px-6 lg:px-0 max-w-screen-xl mx-auto">
//       <div className="bg-white shadow-md rounded-lg p-6 border overflow-hidden">
//         <h2 className="text-2xl font-bold mb-4 text-blue-800 flex justify-between items-center">
//           Online Assessment Questions
//           <button
//             className="text-white bg-blue-600 rounded-full w-6 h-6 flex items-center justify-center"
//             onClick={() => setShowModal(true)}
//           >
//             +
//           </button>
//         </h2>

//         {parsedOA.length > 0 ? (
//           <div className="space-y-4">
//             {parsedOA.map((qa, index) => (
//               <div
//                 key={index}
//                 className="border rounded-lg shadow-sm bg-gray-100 min-w-0 overflow-hidden"
//               >
//                 {/* Question Accordion */}
//                 <button
//                   onClick={() => toggleQuestionAccordion(index)}
//                   className="w-full text-left px-4 py-3 font-semibold text-gray-800 flex justify-between items-center min-w-0"
//                 >
//                   <span className="truncate">Question {index + 1}</span>
//                   <span className="text-lg">
//                     {openQuestionIndex === index ? "−" : "+"}
//                   </span>
//                 </button>

//                 {openQuestionIndex === index && (
//                   <div className="px-4 pb-4 text-gray-700 leading-relaxed space-y-3 break-words whitespace-pre-wrap">
//                     <p>{qa.question}</p>

//                     {/* Solution Accordion */}
//                     {qa.solution && (
//                       <div className="border rounded-lg bg-white shadow-sm overflow-hidden">
//                         <button
//                           onClick={() => toggleSolutionAccordion(index)}
//                           className="w-full text-left px-4 py-2 font-medium text-blue-700 flex justify-between items-center"
//                         >
//                           <span>View Solution</span>
//                           <span className="text-lg">
//                             {openSolutionIndex === index ? "−" : "+"}
//                           </span>
//                         </button>
//                         {openSolutionIndex === index && (
//                           <div className="px-4 pb-4">
//                             <pre className="bg-gray-900 text-green-200 rounded-lg p-4 overflow-x-auto max-w-full text-sm leading-relaxed whitespace-pre-wrap break-words">
//                               <code>{qa.solution}</code>
//                             </pre>
//                           </div>
//                         )}
//                       </div>
//                     )}
//                   </div>
//                 )}
//               </div>
//             ))}
//           </div>
//         ) : (
//           <p>No online assessment questions yet.</p>
//         )}
//       </div>

//       {/* Modal to add new question */}
//       {showModal && (
//         <div className="fixed inset-0 flex items-center justify-center bg-black/50 z-50">
//           <div className="bg-white p-4 rounded w-96">
//             <h3 className="text-lg font-bold mb-2">Add Online Assessment</h3>
//             <form onSubmit={handleSubmit} className="space-y-3">
//               <textarea
//                 value={question}
//                 onChange={(e) => setQuestion(e.target.value)}
//                 placeholder="Enter question"
//                 className="w-full p-2 border rounded"
//                 required
//               />
//               <textarea
//                 value={solution}
//                 onChange={(e) => setSolution(e.target.value)}
//                 placeholder="Enter solution (optional)"
//                 className="w-full p-2 border rounded"
//               />
//               <div className="flex justify-end gap-2">
//                 <button
//                   type="button"
//                   className="px-3 py-1 border rounded"
//                   onClick={() => setShowModal(false)}
//                 >
//                   Cancel
//                 </button>
//                 <button
//                   type="submit"
//                   className="px-3 py-1 bg-blue-600 text-white rounded"
//                 >
//                   Submit
//                 </button>
//               </div>
//             </form>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }

// export default OATab;

import React, { useEffect, useMemo, useRef, useState } from "react";
import { PrepRoleChromeDark } from "../PrepRoleChrome.jsx";
import {
  buildPrepRoleTabs,
  catalogHasNamedPrepRoles,
  itemMatchesPrepRoleTab,
  pickDefaultPrepRoleTab,
  uniformPrepRoleTabOptions,
} from "../../utils/prepRoleTabs.js";
import { usePrepRoleSwitchTransition } from "../../hooks/usePrepRoleSwitchTransition.js";
import PrepRoleSwitchShimmer from "../PrepRoleSwitchShimmer.jsx";
import { DEFAULT_PLACEMENT_DETAIL_YEAR } from "../../constants/placementYears.js";
import { FaCopy, FaCheck, FaEdit, FaTrash } from "react-icons/fa";
import { API_ENDPOINTS, MESSAGES, CONFIG } from "../../utils/constants";
import { adminCompanyVisitOpts, companyContentAdminAPI } from "../../utils/api";
import LanguageSolutionPanel from "../LanguageSolutionPanel";
import McqPracticeCard from "./McqPracticeCard.jsx";
import PlatformQuestionEditModal from "../platform/PlatformQuestionEditModal.jsx";
import QuestionReportButton from "../QuestionReportButton.jsx";
import BookmarkButton from "../BookmarkButton.jsx";
import { bookmarkIdFromCompany } from "../../utils/contentBookmark.js";
import PlatformMcqEditModal, {
  platformMcqEditDraft,
  platformMcqEditPayload,
} from "../platform/PlatformMcqEditModal.jsx";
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
import { submissionPrepRoleField, submissionTargetFields } from "../../utils/submissionTargetFields.js";
import {
  findFocusIndex,
  PREP_FOCUS_HIGHLIGHT_CLASS,
  scrollFocusNode,
} from "../../utils/prepPathCompanyFocus.js";

function questionTextIsPresent(value) {
  return String(value ?? "").trim().length > 0;
}

const OA_TYPE_TABS = Object.freeze([
  { id: "mcq", label: "MCQ" },
  { id: "dsa", label: "DSA" },
  { id: "long", label: "Long answer" },
]);

function oaTypeFromKind(kind) {
  return isCodingQuestionKind(kind) ? "dsa" : "long";
}

function OATab({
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
}) {
  const [showModal, setShowModal] = useState(false);
  const [question, setQuestion] = useState("");
  const [solution, setSolution] = useState("");
  const [openQuestionIndex, setOpenQuestionIndex] = useState(null);
  const [openSolutionIndex, setOpenSolutionIndex] = useState({}); // track solution open per question
  const [copiedIndex, setCopiedIndex] = useState(null); // track which solution was copied
  const [editIndex, setEditIndex] = useState(null);
  const [editQuestion, setEditQuestion] = useState("");
  const [editSolution, setEditSolution] = useState("");
  const [platformDraft, setPlatformDraft] = useState(null);
  const [platformAddDraft, setPlatformAddDraft] = useState(null);
  const [mcqDraft, setMcqDraft] = useState(null);
  const [editMcqIndex, setEditMcqIndex] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [enhanceBusyKeys, setEnhanceBusyKeys] = useState(() => new Set());
  const [enhanceAllBusy, setEnhanceAllBusy] = useState(false);
  const [enhanceAllBusyField, setEnhanceAllBusyField] = useState(null);
  const [enhanceAllProgress, setEnhanceAllProgress] = useState(null);
  const [enhanceAllConfirm, setEnhanceAllConfirm] = useState(null);
  const [enhanceCompletedFields, setEnhanceCompletedFields] = useState({});
  const [submissionFeedback, setSubmissionFeedback] = useState(null);
  const [activeOaPrepRoleKey, setActiveOaPrepRoleKey] = useState(null);
  const [oaTypeTab, setOaTypeTab] = useState("mcq");
  const contributionRoleKeyRef = useRef("");
  const questionRowRefs = useRef({});
  const oaTypeTabInitializedRef = useRef(false);

  const safeCompany = company || {};
  const contentAdmin = companyContentAdminAPI(isGeneral);

  useEffect(() => {
    if (!isGeneral || !safeCompany._id) {
      setEnhanceCompletedFields({});
      return;
    }
    setEnhanceCompletedFields(
      loadPlatformEnhanceCompletion(
        safeCompany._id,
        "oa",
        safeCompany.platformEnhanceCompletion
      )
    );
  }, [isGeneral, safeCompany._id, safeCompany.platformEnhanceCompletion]);
  const adminOpts = adminCompanyVisitOpts({
    placementYear,
    placementListContext,
    placementCompanyVisitId: placementCompanyVisitId || safeCompany.placementCompanyVisitId,
    placementCluster,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(API_ENDPOINTS.SUBMISSIONS, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include", // Include cookies for authentication
        body: JSON.stringify({
          companyId: safeCompany._id,
          type: "onlineQuestions",
          content: JSON.stringify({ question, solution }),
          ...submissionTargetFields({
            isGeneral,
            placementYear,
            placementListContext,
            placementCompanyVisitId,
          }),
          ...submissionPrepRoleField(isGeneral, contributionRoleKeyRef.current),
        }),
      });

      if (!res.ok) throw new Error("Failed to submit");
      const data = await res.json();
      setSubmissionFeedback({
        variant: "success",
        message: data.message || MESSAGES.SUBMISSION_SUCCESS,
      });

      setQuestion("");
      setSolution("");
      setShowModal(false);
    } catch (err) {
      console.error(err);
      setSubmissionFeedback({
        variant: "error",
        message: MESSAGES.SUBMISSION_ERROR,
      });
    }
  };

  const toggleQuestionAccordion = (index) => {
    setOpenQuestionIndex(openQuestionIndex === index ? null : index);
  };

  const toggleSolutionAccordion = (questionIdx) => {
    setOpenSolutionIndex((prev) => ({
      ...prev,
      [questionIdx]: !prev[questionIdx],
    }));
  };

  const closeEditOA = () => {
    setEditIndex(null);
    setEditQuestion("");
    setEditSolution("");
    setPlatformDraft(null);
  };

  const handleEditOA = (index, questionText, solutionText) => {
    setEditIndex(index);
    if (isGeneral) {
      setPlatformDraft(
        platformQuestionEditDraft({
          question: questionText,
          solutions: safeCompany.onlineQuestions_solutions?.[index],
          intuition: safeCompany.onlineQuestions_intuition?.[index],
          explanation: safeCompany.onlineQuestions_explanation?.[index],
          kind: safeCompany.onlineQuestions_kind?.[index] || "non_coding",
          prepRoleKey: safeCompany.onlineQuestions_prepRoleKey?.[index] || "",
        })
      );
      return;
    }
    setPlatformDraft(null);
    setEditQuestion(questionText || "");
    setEditSolution(solutionText || "");
  };

  const openPlatformAddOAQuestion = (preferredKind = "coding") => {
    setPlatformAddDraft(
      platformQuestionEditDraft({
        kind: preferredKind === "non_coding" || preferredKind === "sql" ? preferredKind : "coding",
        prepRoleKey: contributionRoleKeyRef.current || "",
      })
    );
  };

  const closePlatformAddOAQuestion = () => {
    setPlatformAddDraft(null);
  };

  const handleSavePlatformAddOAQuestion = async (e) => {
    e.preventDefault();
    if (!safeCompany._id || !platformAddDraft || !contentAdmin.createOAQuestion) return;
    setActionLoading(true);
    try {
      await contentAdmin.createOAQuestion(
        safeCompany._id,
        platformQuestionEditPayload({
          ...platformAddDraft,
          prepRoleKey: platformAddDraft.prepRoleKey || contributionRoleKeyRef.current || "",
        })
      );
      clearGeneralCompanyListCache();
      if (onCompanyUpdate) onCompanyUpdate();
      closePlatformAddOAQuestion();
    } catch (err) {
      console.error(err);
      alert(
        err?.response?.data?.error ||
          err?.response?.data?.message ||
          "Failed to create OA question."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const openAddMcq = () => {
    setEditMcqIndex(null);
    setMcqDraft(
      platformMcqEditDraft({
        prepRoleKey: contributionRoleKeyRef.current || "",
      })
    );
  };

  const openEditMcq = (qIndex, question) => {
    setEditMcqIndex(qIndex);
    setMcqDraft(platformMcqEditDraft(question || {}));
  };

  const closeMcqModal = () => {
    setMcqDraft(null);
    setEditMcqIndex(null);
  };

  const handleSaveMcq = async (e) => {
    e.preventDefault();
    if (!safeCompany._id || !mcqDraft) return;
    const existingMcqRoleKey =
      editMcqIndex != null
        ? String(
            (Array.isArray(safeCompany.mcqQuestions)
              ? safeCompany.mcqQuestions
              : [])[editMcqIndex]?.prepRoleKey ?? ""
          )
        : "";
    const payload = {
      ...platformMcqEditPayload(mcqDraft),
      prepRoleKey:
        existingMcqRoleKey || contributionRoleKeyRef.current || "",
    };
    setActionLoading(true);
    try {
      if (editMcqIndex == null) {
        if (!contentAdmin.createMcqQuestion) throw new Error("MCQ create unavailable");
        await contentAdmin.createMcqQuestion(safeCompany._id, payload);
      } else {
        if (!contentAdmin.updateMcqQuestion) throw new Error("MCQ update unavailable");
        await contentAdmin.updateMcqQuestion(safeCompany._id, editMcqIndex, payload);
      }
      clearGeneralCompanyListCache();
      if (onCompanyUpdate) onCompanyUpdate();
      closeMcqModal();
    } catch (err) {
      console.error(err);
      alert(
        err?.response?.data?.error ||
          err?.response?.data?.message ||
          "Failed to save MCQ."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteMcq = async (qIndex) => {
    if (!safeCompany._id || !contentAdmin.deleteMcqQuestion) return;
    if (!window.confirm("Delete this MCQ?")) return;
    setActionLoading(true);
    try {
      await contentAdmin.deleteMcqQuestion(safeCompany._id, qIndex);
      clearGeneralCompanyListCache();
      if (onCompanyUpdate) onCompanyUpdate();
    } catch (err) {
      console.error(err);
      alert(
        err?.response?.data?.error ||
          err?.response?.data?.message ||
          "Failed to delete MCQ."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveEditOA = async (e) => {
    e.preventDefault();
    if (editIndex == null || !safeCompany._id) return;
    setActionLoading(true);
    try {
      const body =
        isGeneral && platformDraft
          ? platformQuestionEditPayload({
              ...platformDraft,
              prepRoleKey:
                platformDraft.prepRoleKey ||
                safeCompany.onlineQuestions_prepRoleKey?.[editIndex] ||
                "",
            })
          : { question: editQuestion, solution: editSolution };
      await contentAdmin.updateOAQuestion(safeCompany._id, editIndex, body, adminOpts);
      if (onCompanyUpdate) onCompanyUpdate();
      closeEditOA();
    } catch (err) {
      console.error(err);
      alert("Failed to update question.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteOA = async (index) => {
    if (!safeCompany._id || !window.confirm("Delete this OA question?")) return;
    setActionLoading(true);
    try {
      await contentAdmin.deleteOAQuestion(safeCompany._id, index, adminOpts);
      if (onCompanyUpdate) onCompanyUpdate();
      setOpenQuestionIndex(null);
    } catch (err) {
      console.error(err);
      alert(
        err?.response?.data?.error ||
          err?.response?.data?.message ||
          "Failed to delete question."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleEnhanceOAField = async (index, field) => {
    if (!isGeneral || !safeCompany._id || !contentAdmin.enhanceOAQuestionField) return;
    if (enhanceAllBusy) return;
    const key = platformEnhanceBusyKey(index, field);
    if (enhanceBusyKeys.has(key)) return;
    setEnhanceBusyKeys((prev) => addPlatformEnhanceBusyKey(prev, index, field));
    try {
      await contentAdmin.enhanceOAQuestionField(safeCompany._id, index, field);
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

  const requestEnhanceAllOA = ({
    fields,
    busyField,
    title,
    message,
    confirmLabel,
    successMessage,
    codingOnly = false,
  }) => {
    if (!isGeneral || !safeCompany._id || !contentAdmin.enhanceOAQuestionField) return;
    if (enhanceAllBusy || enhanceBusyKeys.size > 0 || actionLoading || enhanceAllConfirm) return;
    const allIndexes = parsedQuestions
      .map((q, index) => {
        if (!questionTextIsPresent(q)) return -1;
        if (codingOnly && !isCodingQuestionKind(oaQuestionKinds[index])) return -1;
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
        alert("No coding OA questions to enhance for this field.");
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

  const executeEnhanceAllOA = async (pending) => {
    if (!pending || !safeCompany._id || !contentAdmin.enhanceOAQuestionField) return;
    setEnhanceAllConfirm(null);
    setEnhanceAllBusy(true);
    setEnhanceAllBusyField(pending.busyField);
    setEnhanceAllProgress(null);
    try {
      const summary = await runEnhanceEverythingForCompany({
        indexes: pending.indexes,
        fields: pending.fields,
        enhanceOne: (index, field) =>
          contentAdmin.enhanceOAQuestionField(safeCompany._id, index, field),
        shouldEnhance: (index, field) => {
          const codingOk =
            !isCodingOnlyEnhanceField(field) ||
            isCodingQuestionKind(oaQuestionKinds[index]);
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
      savePlatformEnhanceCompletion(safeCompany._id, "oa", nextCompletion);
      try {
        if (contentAdmin.saveEnhanceCompletion) {
          const res = await contentAdmin.saveEnhanceCompletion(
            safeCompany._id,
            "oa",
            nextCompletion
          );
          const serverMap = res?.data?.platformEnhanceCompletion?.oa;
          if (serverMap && typeof serverMap === "object") {
            setEnhanceCompletedFields(serverMap);
            savePlatformEnhanceCompletion(safeCompany._id, "oa", serverMap);
          }
        }
      } catch (persistErr) {
        console.error("Failed to persist OA enhance completion:", persistErr);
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

  const handleEnhanceAllOAField = (field) => {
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
    requestEnhanceAllOA({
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
            ? `This will update ${label} for ${count} coding OA question(s) across every role in this company.\n\nExplanation-only questions are skipped.\n\nThis can take a while. Keep this tab open until it finishes.\n\nAre you sure you want to continue?`
            : `This will update all ${label} for ${count} OA question(s) across every role in this company.\n\nThis can take a while. Keep this tab open until it finishes.\n\nAre you sure you want to continue?`,
      successMessage: (count, retryFailedOnly) =>
        retryFailedOnly
          ? `Retried only the ${count} failed ${label} (successful ones were left unchanged).`
          : codingOnly
            ? `Enhanced ${label} for ${count} coding question(s).`
            : `Enhanced all ${label} for ${count} question(s).`,
    });
  };

  const handleEnhanceAllOA = () =>
    requestEnhanceAllOA({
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
          : `This will enhance all ${count} OA question(s) across every role in this company.\n\nQuestion and explanation update for every question. Intuition, C++, Java, and Python run only on coding questions.\n\nThis can take a long time. Keep this tab open until it finishes.\n\nAre you sure you want to continue?`,
      successMessage: (count, retryFailedOnly) =>
        retryFailedOnly
          ? `Retried only failed enhance fields (successful ones were left unchanged).`
          : `Enhanced everything for ${count} question(s).`,
    });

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

  /** React cannot render objects/arrays as text; keeps DB payload unchanged, only coerces for display. */
  const normalizeOaDisplayString = (value) => {
    if (value == null) return "";
    if (typeof value === "string") return value;
    if (typeof value === "number" || typeof value === "boolean") return String(value);
    if (typeof value === "object") {
      try {
        return JSON.stringify(value, null, 2);
      } catch {
        return String(value);
      }
    }
    return String(value);
  };

  // Normalize questions & solutions
  const oaQuestionKinds = Array.isArray(safeCompany.onlineQuestions_kind)
    ? safeCompany.onlineQuestions_kind
    : [];

  const parsedQuestions =
    safeCompany.onlineQuestions?.map((qa) => {
      if (!qa) return "";
      if (typeof qa === "string") return normalizeOaDisplayString(qa);
      if (typeof qa === "object" && qa != null && qa.question != null) {
        return normalizeOaDisplayString(qa.question);
      }
      try {
        const parsed = JSON.parse(qa);
        if (typeof parsed === "string") return normalizeOaDisplayString(parsed);
        if (parsed && typeof parsed === "object" && parsed.question != null) {
          return normalizeOaDisplayString(parsed.question);
        }
        return normalizeOaDisplayString(String(qa));
      } catch {
        return normalizeOaDisplayString(qa);
      }
    }) || [];

  const oaPrepRoleKeys = Array.isArray(safeCompany.onlineQuestions_prepRoleKey)
    ? safeCompany.onlineQuestions_prepRoleKey
    : [];
  const mcqQuestions = Array.isArray(safeCompany.mcqQuestions) ? safeCompany.mcqQuestions : [];
  const prepRoles = Array.isArray(safeCompany.prepRoles) ? safeCompany.prepRoles : [];
  const roleTabOptions = useMemo(() => uniformPrepRoleTabOptions(prepRoles), [prepRoles]);
  const oaRoleItemKeys = useMemo(() => {
    const keys = [];
    parsedQuestions.forEach((question, index) => {
      if (!questionTextIsPresent(question)) return;
      keys.push(String(oaPrepRoleKeys[index] ?? ""));
    });
    mcqQuestions.forEach((question) => {
      if (!questionTextIsPresent(question?.question)) return;
      keys.push(String(question?.prepRoleKey ?? ""));
    });
    return keys;
  }, [parsedQuestions, oaPrepRoleKeys, mcqQuestions]);
  const oaRoleTabs = useMemo(
    () => buildPrepRoleTabs(prepRoles, oaRoleItemKeys, roleTabOptions),
    [prepRoles, oaRoleItemKeys, roleTabOptions]
  );
  const showOaRoleChrome =
    isGeneral && (catalogHasNamedPrepRoles(prepRoles) || oaRoleItemKeys.length > 0);
  const effectiveOaPrepRoleKey = useMemo(() => {
    if (!showOaRoleChrome) return "";
    const preferred = pickDefaultPrepRoleTab(prepRoles, oaRoleItemKeys, roleTabOptions);
    if (activeOaPrepRoleKey === null) return preferred;
    return oaRoleTabs.some((tab) => tab.key === activeOaPrepRoleKey)
      ? activeOaPrepRoleKey
      : preferred;
  }, [showOaRoleChrome, prepRoles, oaRoleItemKeys, oaRoleTabs, activeOaPrepRoleKey, roleTabOptions]);
  contributionRoleKeyRef.current = showOaRoleChrome ? effectiveOaPrepRoleKey : "";
  const roleSwitching = usePrepRoleSwitchTransition(
    showOaRoleChrome ? effectiveOaPrepRoleKey : "__static__"
  );
  const oaQuestionVisible = (index) => {
    if (!questionTextIsPresent(parsedQuestions[index])) return false;
    if (!showOaRoleChrome) return true;
    return itemMatchesPrepRoleTab(oaPrepRoleKeys[index], effectiveOaPrepRoleKey);
  };
  const oaQuestionVisibleInType = (index, typeId) => {
    if (!oaQuestionVisible(index)) return false;
    return oaTypeFromKind(oaQuestionKinds[index]) === typeId;
  };
  const mcqVisible = (question) => {
    if (!showOaRoleChrome) return true;
    return itemMatchesPrepRoleTab(question?.prepRoleKey, effectiveOaPrepRoleKey);
  };
  const visibleMcqCount = mcqQuestions.filter((question) => mcqVisible(question)).length;
  const visibleDsaCount = parsedQuestions.filter((_, index) =>
    oaQuestionVisibleInType(index, "dsa")
  ).length;
  const visibleLongCount = parsedQuestions.filter((_, index) =>
    oaQuestionVisibleInType(index, "long")
  ).length;
  const hasAnyOaCoding = parsedQuestions.some(questionTextIsPresent);

  useEffect(() => {
    if (oaTypeTabInitializedRef.current) return;
    const preferred =
      (visibleMcqCount > 0 && "mcq") ||
      (visibleDsaCount > 0 && "dsa") ||
      (visibleLongCount > 0 && "long") ||
      (isAdmin && isGeneral ? "mcq" : null) ||
      "dsa";
    setOaTypeTab(preferred);
    oaTypeTabInitializedRef.current = true;
  }, [visibleMcqCount, visibleDsaCount, visibleLongCount, isAdmin, isGeneral]);

  useEffect(() => {
    oaTypeTabInitializedRef.current = false;
  }, [safeCompany._id]);

  useEffect(() => {
    // An exact question id (from an admin report link) wins over text matching.
    const idIndex = focusQuestionId
      ? (Array.isArray(safeCompany.onlineQuestions_id)
          ? safeCompany.onlineQuestions_id
          : []
        ).indexOf(focusQuestionId)
      : -1;
    const idx = idIndex >= 0 ? idIndex : findFocusIndex(parsedQuestions, focusQuery);
    if (idx < 0) return;
    setActiveOaPrepRoleKey(String(oaPrepRoleKeys[idx] ?? ""));
    setOaTypeTab(oaTypeFromKind(oaQuestionKinds[idx]));
    setOpenQuestionIndex(idx);
    // The question list can still be switching role tabs; wait a beat before scrolling.
    setTimeout(() => scrollFocusNode(questionRowRefs.current[idx]), 150);
  }, [focusQuery, focusQuestionId, company]);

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

  const solutions =
    safeCompany.onlineQuestions_solution?.map((sol) => {
      if (!sol) return "";
      let processedSol;
      
      // Extended list of common solution/answer keys
      const solutionKeys = ["solution", "answer", "ans", "text", "content", "code"];
      const questionKeys = ["question", "q", "problem"];

      // Helper to extract solution from object
      const getFromObject = (obj) => {
        for (const key of solutionKeys) {
          if (obj[key]) return obj[key];
        }
        // If we only have question/problem keys, and nothing else, use JSON.stringify as fallback
        // but if we have ANY solution key, we should have used it above.
        // If no solution key but has question key, we should probably return empty or handle it.
        // Let's try to find any key that is NOT a question key.
        const otherKeys = Object.keys(obj).filter(k => !questionKeys.includes(k.toLowerCase()));
        if (otherKeys.length > 0) {
          return obj[otherKeys[0]];
        }
        return JSON.stringify(obj);
      };

      // Handle different input formats
      if (typeof sol === "string") {
        const trimmed = sol.trim();
        // Try to parse as JSON first
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const item = parsed[0];
            processedSol = typeof item === "object" ? getFromObject(item) : String(item);
          } else if (typeof parsed === "object" && parsed !== null) {
            processedSol = getFromObject(parsed);
          } else {
            processedSol = String(parsed);
          }
        } catch {
          // If it's a string representation of an array like "[...]"
          if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
            processedSol = stripQuestionMarkers(trimmed.slice(1, -1));
          } else {
            processedSol = stripQuestionMarkers(sol);
          }
        }
      } else if (Array.isArray(sol) && sol.length > 0) {
        const item = sol[0];
        processedSol = typeof item === "object" ? getFromObject(item) : String(item);
      } else if (typeof sol === "object" && sol !== null) {
        processedSol = getFromObject(sol);
      } else {
        processedSol = String(sol);
      }

      const afterUnescape =
        typeof processedSol === "string"
          ? unescapeString(processedSol)
          : processedSol;
      return normalizeOaDisplayString(afterUnescape);
    }) || [];

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-5 py-4 sm:py-6 space-y-5 sm:space-y-6 text-slate-200">
      {showOaRoleChrome ? (
        <PrepRoleChromeDark
          prepRoles={prepRoles}
          itemRoleKeys={oaRoleItemKeys}
          activeKey={effectiveOaPrepRoleKey}
          onChange={setActiveOaPrepRoleKey}
          ariaLabel="OA question roles"
          excludeGeneralTab={false}
          alwaysIncludeGeneral={roleTabOptions.alwaysIncludeGeneral}
          switching={roleSwitching}
        />
      ) : null}
      {showOaRoleChrome && roleSwitching ? <PrepRoleSwitchShimmer variant="dark" /> : null}
      {roleSwitching ? null : (
      <>
      {isAdmin && isGeneral ? (
        <PlatformQuestionEnhanceAllButton
          busy={enhanceAllBusy}
          busyField={enhanceAllBusyField}
          progress={enhanceAllProgress}
          disabled={actionLoading || enhanceBusyKeys.size > 0}
          questionCount={parsedQuestions.filter(questionTextIsPresent).length}
          completedFields={enhanceCompletedFields}
          onEnhanceField={handleEnhanceAllOAField}
          onEnhanceEverything={handleEnhanceAllOA}
        />
      ) : null}

      <div className="bg-slate-900/70 backdrop-blur border border-slate-800 rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg sm:text-xl font-semibold text-indigo-400 shrink-0">
            Online Assessment
          </h2>
          {oaTypeTab === "mcq" && isAdmin && isGeneral ? (
            <button
              type="button"
              className="flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 sm:py-1.5 rounded-md shadow-sm hover:shadow-md transition-all duration-200 text-xs sm:text-sm font-medium w-full sm:w-auto"
              onClick={openAddMcq}
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              <span>Add MCQ</span>
            </button>
          ) : null}
          {oaTypeTab !== "mcq" ? (
            <button
              type="button"
              className="flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 sm:py-1.5 rounded-md shadow-sm hover:shadow-md transition-all duration-200 text-xs sm:text-sm font-medium w-full sm:w-auto"
              onClick={() => {
                if (isAdmin && isGeneral) {
                  openPlatformAddOAQuestion(oaTypeTab === "long" ? "non_coding" : "coding");
                } else {
                  setShowModal(true);
                }
              }}
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              <span>{oaTypeTab === "dsa" ? "Add DSA Question" : "Add Long Answer"}</span>
            </button>
          ) : null}
        </div>

        <div
          className="flex w-full min-w-0 flex-wrap gap-2 rounded-xl border border-slate-700 bg-slate-950/50 p-1.5"
          role="tablist"
          aria-label="OA question types"
        >
          {OA_TYPE_TABS.map((tab) => {
            const selected = oaTypeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setOaTypeTab(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                  selected
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div role="tabpanel">
          {oaTypeTab === "mcq" ? (
            visibleMcqCount > 0 ? (
              <div className="space-y-5 sm:space-y-6">
                {mcqQuestions.map((q, qIndex) => {
                  if (!mcqVisible(q)) return null;
                  const displayNumber = mcqQuestions
                    .slice(0, qIndex + 1)
                    .filter((question) => mcqVisible(question)).length;
                  return (
                    <div
                      key={`${effectiveOaPrepRoleKey || "all"}-${qIndex}-${String(q.question || "").slice(0, 48)}`}
                      className="relative"
                    >
                      {isAdmin && isGeneral ? (
                        <div className="mb-2 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditMcq(qIndex, q)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-600 px-2 py-1 text-xs text-slate-300 hover:bg-slate-700"
                            disabled={actionLoading}
                          >
                            <FaEdit className="w-3 h-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMcq(qIndex)}
                            className="inline-flex items-center gap-1 rounded-md border border-red-700/60 px-2 py-1 text-xs text-red-300 hover:bg-red-900/30"
                            disabled={actionLoading}
                          >
                            <FaTrash className="w-3 h-3" /> Delete
                          </button>
                        </div>
                      ) : null}
                      <McqPracticeCard
                        question={q}
                        displayNumber={displayNumber}
                        testIdIndex={qIndex}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-slate-400 text-sm">
                {isAdmin && isGeneral
                  ? "No MCQs yet. Use Add MCQ to create one."
                  : showOaRoleChrome && oaRoleItemKeys.length > 0
                    ? "No MCQs for this role yet."
                    : "No MCQs yet."}
              </p>
            )
          ) : (
            (() => {
              const typeId = oaTypeTab === "dsa" ? "dsa" : "long";
              const typeCount = typeId === "dsa" ? visibleDsaCount : visibleLongCount;
              if (typeCount > 0) {
                return (
                  <div className="space-y-3 sm:space-y-4">
                    {parsedQuestions.map((q, index) => {
                      if (!oaQuestionVisibleInType(index, typeId)) return null;
                      const displayNumber = parsedQuestions
                        .slice(0, index + 1)
                        .filter((_, itemIndex) => oaQuestionVisibleInType(itemIndex, typeId))
                        .length;
                      return (
                        <div
                          key={index}
                          ref={(el) => {
                            questionRowRefs.current[index] = el;
                          }}
                          className={`border border-slate-700 rounded-lg bg-slate-800/60 min-w-0 overflow-hidden ${
                            (focusQuery || focusQuestionId) && openQuestionIndex === index
                              ? PREP_FOCUS_HIGHLIGHT_CLASS
                              : ""
                          }`}
                        >
                          <div className="flex items-center gap-1 sm:gap-2">
                            <button
                              onClick={() => toggleQuestionAccordion(index)}
                              className="flex-1 text-left px-3 py-3 sm:px-4 sm:py-3 font-semibold text-slate-200 flex justify-between items-center min-w-0 gap-2 text-sm sm:text-base"
                            >
                              <span className="truncate min-w-0">
                                Question {displayNumber}
                              </span>
                              <span className="text-base sm:text-lg text-slate-400 shrink-0">
                                {openQuestionIndex === index ? "−" : "+"}
                              </span>
                            </button>
                            {isGeneral && !isAdmin ? (
                              <div
                                className="flex items-center pr-2"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <BookmarkButton
                                  key={`bookmark-${safeCompany.onlineQuestions_id?.[index] || index}`}
                                  companyId={safeCompany._id}
                                  kind="onlineQuestions"
                                  itemId={safeCompany.onlineQuestions_id?.[index]}
                                  bookmarkId={bookmarkIdFromCompany(
                                    safeCompany,
                                    "onlineQuestions",
                                    safeCompany.onlineQuestions_id?.[index]
                                  )}
                                  label={`OA question ${displayNumber}`}
                                />
                                <QuestionReportButton
                                  key={safeCompany.onlineQuestions_id?.[index] || index}
                                  companyId={safeCompany._id}
                                  field="onlineQuestions"
                                  questionId={safeCompany.onlineQuestions_id?.[index]}
                                  existingReport={
                                    safeCompany.myQuestionReports?.[
                                      safeCompany.onlineQuestions_id?.[index]
                                    ] || null
                                  }
                                  questionLabel={`OA question ${displayNumber}`}
                                />
                              </div>
                            ) : null}
                            {isAdmin && (
                              <div
                                className="flex items-center gap-1 pr-2"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => handleEditOA(index, q, solutions[index])}
                                  className="p-2 rounded-md text-amber-400 hover:bg-slate-700 transition-colors"
                                  title="Edit question"
                                >
                                  <FaEdit className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteOA(index)}
                                  disabled={actionLoading}
                                  className="p-2 rounded-md text-red-400 hover:bg-slate-700 transition-colors disabled:opacity-50"
                                  title="Delete question"
                                >
                                  <FaTrash className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </div>

                          {openQuestionIndex === index && (
                            <div className="px-3 pb-4 sm:px-4 text-slate-300 text-sm sm:text-base leading-7 sm:leading-relaxed space-y-4 break-words whitespace-pre-wrap">
                              <p className="min-w-0">{q}</p>

                              {isAdmin && isGeneral ? (
                                <PlatformQuestionEnhanceBar
                                  busyFields={platformEnhanceBusyFieldsForIndex(
                                    enhanceBusyKeys,
                                    index
                                  )}
                                  disabled={actionLoading || enhanceAllBusy}
                                  isCoding={isCodingQuestionKind(oaQuestionKinds[index])}
                                  onEnhance={(field) => handleEnhanceOAField(index, field)}
                                />
                              ) : null}

                              {(() => {
                                const langSol = safeCompany.onlineQuestions_solutions?.[index];
                                const intuition = String(
                                  safeCompany.onlineQuestions_intuition?.[index] || ""
                                ).trim();
                                const explanation = String(
                                  safeCompany.onlineQuestions_explanation?.[index] || ""
                                ).trim();
                                const hasLang =
                                  Boolean(String(langSol?.cpp || "").trim()) ||
                                  Boolean(String(langSol?.java || "").trim()) ||
                                  Boolean(String(langSol?.python || "").trim()) ||
                                  Boolean(intuition) ||
                                  Boolean(explanation);
                                const fallback = solutions[index];
                                const hasAny =
                                  hasLang || Boolean(String(fallback || "").trim());
                                if (!hasAny) {
                                  return (
                                    <p className="text-xs sm:text-sm text-slate-400 italic">
                                      No solution submitted yet.
                                    </p>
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
                                            inferSolutionLanguage(
                                              formatSolutionCode(solutions[index])
                                            )
                                          ) ? (
                                            <PlatformAdminCodeBlock
                                              code={solutions[index]}
                                              language={inferSolutionLanguage(
                                                formatSolutionCode(solutions[index])
                                              )}
                                              toolbar={
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    handleCopySolution(solutions[index], index)
                                                  }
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
                                                  onClick={() =>
                                                    handleCopySolution(solutions[index], index)
                                                  }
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
                );
              }
              if (hasAnyOaCoding && showOaRoleChrome) {
                return (
                  <p className="text-slate-400">
                    No {typeId === "dsa" ? "DSA" : "long answer"} questions for this role yet.
                    Use Add Question to contribute one.
                  </p>
                );
              }
              return (
                <p className="text-slate-400">
                  No {typeId === "dsa" ? "DSA" : "long answer"} questions yet.
                </p>
              );
            })()
          )}
        </div>
      </div>
      </>
      )}

      {/* Modal to add new question */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm px-4">
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-theme bg-theme-card shadow-2xl">
            <div className="border-b border-theme bg-theme-card px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="h-14 w-24 shrink-0 rounded-lg border border-theme bg-white/95 p-2 shadow-sm">
                  <BrandLogo />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-theme-primary">Add Online Assessment Question</h3>
                  <p className="mt-1 text-sm text-theme-secondary">Submit a clear OA question with an optional solution.</p>
                </div>
              </div>
            </div>
            <form onSubmit={handleSubmit} className="space-y-5 px-6 py-5">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-theme-primary">Question</label>
                <textarea
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Enter the complete question statement"
                  className="w-full min-h-[130px] rounded-xl border border-theme bg-theme-input px-4 py-3 text-theme-primary placeholder:text-theme-muted focus:outline-none focus:ring-2 focus:ring-theme-accent"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-theme-primary">Solution (optional)</label>
                <textarea
                  value={solution}
                  onChange={(e) => setSolution(e.target.value)}
                  placeholder="Add explanation, approach, or sample code"
                  className="w-full min-h-[130px] rounded-xl border border-theme bg-theme-input px-4 py-3 text-theme-primary placeholder:text-theme-muted focus:outline-none focus:ring-2 focus:ring-theme-accent"
                />
              </div>
              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  className="rounded-lg border border-theme px-5 py-2.5 text-sm font-medium text-theme-secondary hover:bg-theme-nav transition-colors"
                  onClick={() => setShowModal(false)}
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

      {isGeneral && platformAddDraft ? (
        <PlatformQuestionEditModal
          title="Add Online Assessment Question"
          draft={platformAddDraft}
          onChange={setPlatformAddDraft}
          onSubmit={handleSavePlatformAddOAQuestion}
          onCancel={closePlatformAddOAQuestion}
          saving={actionLoading}
          showKindSelect
          showCodingFields
          requireExplanation={false}
          showBrandLogo
          subtitle="Submit a clear OA question with an optional solution."
        />
      ) : null}

      {isGeneral && editIndex !== null && platformDraft ? (
        <PlatformQuestionEditModal
          title={`Edit OA Question ${editIndex + 1}`}
          draft={platformDraft}
          onChange={setPlatformDraft}
          onSubmit={handleSaveEditOA}
          onCancel={closeEditOA}
          saving={actionLoading}
          showCodingFields={isCodingDraftKind(platformDraft.kind)}
          requireExplanation={false}
        />
      ) : null}

      {isGeneral && mcqDraft ? (
        <PlatformMcqEditModal
          title={editMcqIndex == null ? "Add MCQ" : `Edit MCQ ${editMcqIndex + 1}`}
          draft={mcqDraft}
          onChange={setMcqDraft}
          onSubmit={handleSaveMcq}
          onCancel={closeMcqModal}
          saving={actionLoading}
        />
      ) : null}

      {/* Modal to edit OA question (admin) */}
      {!isGeneral && editIndex !== null && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50 z-50">
          <div className="bg-slate-800 border border-slate-700 p-6 rounded-xl w-96 max-w-[90vw]">
            <h3 className="text-lg font-semibold mb-4 text-amber-400">Edit OA Question {editIndex + 1}</h3>
            <form onSubmit={handleSaveEditOA} className="space-y-3">
              <textarea
                value={editQuestion}
                onChange={(e) => setEditQuestion(e.target.value)}
                placeholder="Question"
                className="w-full p-3 border border-slate-600 rounded-lg bg-slate-900 text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
              <textarea
                value={editSolution}
                onChange={(e) => setEditSolution(e.target.value)}
                placeholder="Solution (optional)"
                className="w-full p-3 border border-slate-600 rounded-lg bg-slate-900 text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="px-4 py-2 border border-slate-600 rounded-lg text-slate-300 hover:bg-slate-700 transition-colors"
                  onClick={closeEditOA}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors disabled:opacity-50"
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
        onConfirm={() => executeEnhanceAllOA(enhanceAllConfirm)}
      />
    </div>
  );
}

export default OATab;
