"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FormikProvider, useFormik } from "formik";
import * as Yup from "yup";
import { Checkbox } from "@heroui/react";
import {
    Add,
    ArrowDown2,
    ArrowLeft2,
    ArrowRight2,
    CloseCircle,
    DocumentDownload,
    Edit2,
    Eye,
    SearchNormal1,
    Trash,
} from "iconsax-reactjs";
import {
    CustomButton,
    CustomField,
    CustomText,
    FormikField,
} from "@/components/ui";
import { cn } from "@/lib/utils";
import {
    useCreateCustomQuestion,
    useDeleteCustomQuestion,
    useGetCustomQuestions,
    useGetSubjects,
    useUpdateCustomQuestion,
    useUploadQuestionsCsv,
} from "@/hooks/useQuestions";
import {
    CreateCustomQuestionPayload,
    CustomQuestion,
    CustomQuestionExamType,
    QuestionOption,
} from "@/types/question";

interface ExamMeta {
    id: CustomQuestionExamType;
    acronym: string;
    fullName: string;
}

const EXAMS: ExamMeta[] = [
    {
        id: "waec",
        acronym: "WAEC",
        fullName: "West African Examinations Council",
    },
    {
        id: "utme",
        acronym: "UTME",
        fullName: "Unified Tertiary Matriculation Examination (JAMB)",
    },
    {
        id: "neco",
        acronym: "NECO",
        fullName: "National Examinations Council",
    },
    {
        id: "post-utme",
        acronym: "POST-UTME",
        fullName: "Post-Unified Tertiary Matriculation Examination",
    },
];

const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;
const EXAM_SELECT_OPTIONS = EXAMS.map((exam) => ({
    label: exam.acronym,
    value: exam.id,
}));

const CURRENT_YEAR = new Date().getFullYear();
const EXAM_YEAR_OPTIONS = Array.from(
    { length: CURRENT_YEAR - 1900 + 1 },
    (_, i) => {
        const year = String(CURRENT_YEAR - i);
        return { label: year, value: year };
    }
);

const PREPFORA_CSV_FIELDS = [
    "subject",
    "question",
    "option",
    "section",
    "image",
    "answer",
    "solution",
    "examtype",
    "examyear",
    "has_passage",
    "category",
] as const;

const SAMPLE_CSV_CONTENT = [
    PREPFORA_CSV_FIELDS.join(","),
    [
        "mathematics",
        '"What is the value of 2 + 2?"',
        '"{""a"":""3"",""b"":""4"",""c"":""5"",""d"":""6""}"',
        "Section A",
        "",
        "b",
        '"Adding 2 and 2 equals 4."',
        "utme",
        "2025",
        "false",
        "Arithmetic",
    ].join(","),
].join("\n");

const createQuestionValidationSchema = Yup.object({
    question: Yup.string().trim().required("Question is required"),
    image: Yup.string().trim().url("Enter a valid URL").optional(),
});

interface CreateQuestionFormState {
    question: string;
    examtype: CustomQuestionExamType | "";
    examyear: string;
    subject: string;
    category: string;
    section: string;
    optionA: string;
    optionB: string;
    optionC: string;
    optionD: string;
    optionE: string;
    answer: string;
    solution: string;
    image: string;
    has_passage: boolean;
}

const initialFormState: CreateQuestionFormState = {
    question: "",
    examtype: "",
    examyear: "",
    subject: "",
    category: "",
    section: "",
    optionA: "",
    optionB: "",
    optionC: "",
    optionD: "",
    optionE: "",
    answer: "",
    solution: "",
    image: "",
    has_passage: false,
};

function getOptionEntries(option: QuestionOption | null | undefined): { key: string; text: string }[] {
    if (!option || typeof option !== "object") return [];
    return Object.entries(option)
        .filter(([, val]) => typeof val === "string" && val.trim().length > 0)
        .map(([key, val]) => ({
            key: key.toUpperCase(),
            text: (val as string).trim(),
        }));
}

function getPaginationRange(currentPage: number, totalPages: number): (number | "ellipsis")[] {
    if (totalPages <= 5) {
        return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages: (number | "ellipsis")[] = [1];

    if (currentPage > 3) {
        pages.push("ellipsis");
    }

    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);

    for (let i = start; i <= end; i++) {
        pages.push(i);
    }

    if (currentPage < totalPages - 2) {
        pages.push("ellipsis");
    }

    pages.push(totalPages);
    return pages;
}

export default function QuestionPage() {
    // Navigation view state: "exams" | "list" | "detail"
    const [view, setView] = useState<"exams" | "list" | "detail">("exams");
    const [selectedExamType, setSelectedExamType] = useState<string>("");

    // Modals
    const [isAddQuestionOpen, setIsAddQuestionOpen] = useState(false);
    const [editingQuestion, setEditingQuestion] = useState<CustomQuestion | null>(null);
    const [deletingQuestion, setDeletingQuestion] = useState<CustomQuestion | null>(null);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);

    // CSV Import state
    const csvInputRef = useRef<HTMLInputElement | null>(null);
    const [csvFile, setCsvFile] = useState<File | null>(null);
    const [csvError, setCsvError] = useState<string | null>(null);
    const [isDraggingCsv, setIsDraggingCsv] = useState(false);

    // Server-side filters for GET /questions/custom
    const [subjectInput, setSubjectInput] = useState("");
    const [debouncedSubject, setDebouncedSubject] = useState("");
    const [categoryInput, setCategoryInput] = useState("");
    const [debouncedCategory, setDebouncedCategory] = useState("");
    const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
    const [currentPage, setCurrentPage] = useState(1);

    // Dropdown open states
    const [isExamDropdownOpen, setIsExamDropdownOpen] = useState(false);
    const [isLimitDropdownOpen, setIsLimitDropdownOpen] = useState(false);

    // Detail view state
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSubject(subjectInput);
            setDebouncedCategory(categoryInput);
            setCurrentPage(1);
        }, 350);
        return () => clearTimeout(timer);
    }, [subjectInput, categoryInput]);

    // Summary count query (unfiltered total)
    const { data: totalSummaryResponse } = useGetCustomQuestions({
        page: 1,
        limit: 1,
    });

    // Main paginated list query (server-filtered)
    const {
        data: questionsResponse,
        isLoading: isLoadingQuestions,
        isFetching: isFetchingQuestions,
        isError: isQuestionsError,
        refetch: refetchQuestions,
    } = useGetCustomQuestions({
        page: currentPage,
        limit: pageSize,
        subject: debouncedSubject,
        category: debouncedCategory,
        examtype: selectedExamType,
    });

    const createQuestionMutation = useCreateCustomQuestion();
    const updateQuestionMutation = useUpdateCustomQuestion();
    const deleteQuestionMutation = useDeleteCustomQuestion();
    const uploadCsvMutation = useUploadQuestionsCsv();
    const { data: subjects = [], isLoading: isLoadingSubjects } = useGetSubjects();

    const isSavingQuestion =
        createQuestionMutation.isPending || updateQuestionMutation.isPending;

    const questions = useMemo(
        () => questionsResponse?.questions ?? [],
        [questionsResponse]
    );
    const pagination = questionsResponse?.pagination;
    const totalQuestionsInView = pagination?.total ?? 0;
    const perPage = pagination?.per_page ?? pageSize;
    const totalPages = Math.max(1, Math.ceil(totalQuestionsInView / perPage));

    const summaryStats = useMemo(() => {
        const totalQuestions =
            totalSummaryResponse?.pagination?.total !== undefined
                ? totalSummaryResponse.pagination.total.toLocaleString()
                : "—";
        const uniqueSubjects = new Set(
            questions.map((q) => q.subject?.trim()).filter(Boolean)
        ).size;
        const uniqueCategories = new Set(
            questions.map((q) => q.category?.trim()).filter(Boolean)
        ).size;

        return [
            { title: "Available Exams", value: EXAMS.length.toString() },
            { title: "Total Custom Questions", value: totalQuestions },
            { title: "Subjects (Current Page)", value: uniqueSubjects.toString() },
            { title: "Categories (Current Page)", value: uniqueCategories.toString() },
        ];
    }, [totalSummaryResponse, questions]);

    const paginationRange = useMemo(
        () => getPaginationRange(currentPage, totalPages),
        [currentPage, totalPages]
    );

    const rangeStart = totalQuestionsInView === 0 ? 0 : (currentPage - 1) * perPage + 1;
    const rangeEnd = Math.min(currentPage * perPage, totalQuestionsInView);

    const selectedExamMeta = useMemo(
        () => EXAMS.find((e) => e.id === selectedExamType) ?? null,
        [selectedExamType]
    );

    const activeExamLabel = selectedExamMeta ? selectedExamMeta.acronym : "All Exams";

    const currentQuestion: CustomQuestion | undefined =
        questions[currentQuestionIndex] ?? questions[0];

    const formik = useFormik<CreateQuestionFormState>({
        initialValues: initialFormState,
        validationSchema: createQuestionValidationSchema,
        onSubmit: async (values, helpers) => {
            const optionObj: QuestionOption = {};
            if (values.optionA.trim()) optionObj.a = values.optionA.trim();
            if (values.optionB.trim()) optionObj.b = values.optionB.trim();
            if (values.optionC.trim()) optionObj.c = values.optionC.trim();
            if (values.optionD.trim()) optionObj.d = values.optionD.trim();
            if (values.optionE.trim()) optionObj.e = values.optionE.trim();

            const hasOptions = Object.keys(optionObj).length > 0;

            const payload: CreateCustomQuestionPayload = {
                question: values.question.trim(),
                subject: values.subject.trim() || null,
                category: values.category.trim() || null,
                section: values.section.trim() || null,
                examtype: values.examtype || null,
                examyear: values.examyear.trim() || null,
                option: hasOptions ? optionObj : null,
                answer: values.answer.trim() || null,
                solution: values.solution.trim() || null,
                image: values.image.trim() || null,
                has_passage: values.has_passage,
            };

            try {
                if (editingQuestion) {
                    await updateQuestionMutation.mutateAsync({
                        id: editingQuestion.id,
                        payload,
                    });
                } else {
                    await createQuestionMutation.mutateAsync(payload);
                }
                helpers.resetForm({ values: initialFormState });
                setEditingQuestion(null);
                setIsAddQuestionOpen(false);
            } catch {
                // Error toast handled by mutation onError
            }
        },
    });

    const subjectSelectOptions = useMemo(() => {
        const mapped = subjects.map((subj) => ({
            label: subj.displayName || subj.name,
            value: subj.name,
        }));
        const currentVal = formik.values.subject.trim();
        if (
            currentVal &&
            !mapped.some(
                (opt) =>
                    opt.value.toLowerCase() === currentVal.toLowerCase() ||
                    opt.label.toLowerCase() === currentVal.toLowerCase()
            )
        ) {
            mapped.unshift({ label: currentVal, value: currentVal });
        }
        return mapped;
    }, [subjects, formik.values.subject]);

    const openAddQuestionModal = () => {
        setEditingQuestion(null);
        formik.resetForm({
            values: {
                ...initialFormState,
                examtype: (selectedExamMeta?.id as CustomQuestionExamType) || "",
                subject: subjectInput.trim(),
                category: categoryInput.trim(),
            },
        });
        setIsAddQuestionOpen(true);
    };

    const openEditQuestionModal = (questionItem: CustomQuestion) => {
        const opt = questionItem.option ?? {};
        const normalizedExam = EXAMS.some((e) => e.id === questionItem.examtype)
            ? (questionItem.examtype as CustomQuestionExamType)
            : "";

        setEditingQuestion(questionItem);
        formik.resetForm({
            values: {
                question: questionItem.question ?? "",
                examtype: normalizedExam,
                examyear: questionItem.examyear ?? "",
                subject: questionItem.subject ?? "",
                category: questionItem.category ?? "",
                section: questionItem.section ?? "",
                optionA: (opt.a ?? opt.A ?? "") as string,
                optionB: (opt.b ?? opt.B ?? "") as string,
                optionC: (opt.c ?? opt.C ?? "") as string,
                optionD: (opt.d ?? opt.D ?? "") as string,
                optionE: (opt.e ?? opt.E ?? "") as string,
                answer: questionItem.answer ?? "",
                solution: questionItem.solution ?? "",
                image: questionItem.image ?? "",
                has_passage: Boolean(questionItem.has_passage),
            },
        });
        setIsAddQuestionOpen(true);
    };

    const handleCloseQuestionModal = () => {
        if (isSavingQuestion) return;
        setIsAddQuestionOpen(false);
        setEditingQuestion(null);
    };

    const handleConfirmDeleteQuestion = async () => {
        if (!deletingQuestion) return;
        const deletedId = deletingQuestion.id;
        try {
            await deleteQuestionMutation.mutateAsync(deletedId);
            setDeletingQuestion(null);
            if (view === "detail" && currentQuestion?.id === deletedId) {
                setView("list");
                setCurrentQuestionIndex(0);
            }
        } catch {
            // Error toast handled by mutation onError
        }
    };

    const handleDownloadSampleCsv = () => {
        const blob = new Blob([SAMPLE_CSV_CONTENT], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "prepfora-questions-template.csv";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handleSelectExamCard = (examType: string) => {
        setSelectedExamType(examType);
        setCurrentPage(1);
        setCurrentQuestionIndex(0);
        setView("list");
    };

    const handleSelectQuestionRow = (index: number) => {
        setCurrentQuestionIndex(index);
        setView("detail");
    };

    const handleClearFilters = () => {
        setSubjectInput("");
        setDebouncedSubject("");
        setCategoryInput("");
        setDebouncedCategory("");
        setSelectedExamType("");
        setPageSize(DEFAULT_PAGE_SIZE);
        setCurrentPage(1);
    };

    const handleSelectCsvFile = (file: File | null | undefined) => {
        if (!file) return;
        const isCsv =
            file.name.toLowerCase().endsWith(".csv") ||
            file.type === "text/csv" ||
            file.type === "application/vnd.ms-excel";
        if (!isCsv) {
            setCsvError("Please select a valid .csv file.");
            setCsvFile(null);
            return;
        }
        setCsvError(null);
        setCsvFile(file);
    };

    const handleCloseImportModal = () => {
        if (uploadCsvMutation.isPending) return;
        setIsImportModalOpen(false);
        setCsvFile(null);
        setCsvError(null);
        setIsDraggingCsv(false);
        if (csvInputRef.current) {
            csvInputRef.current.value = "";
        }
    };

    const handleUploadCsv = async () => {
        if (!csvFile) {
            setCsvError("Please select a CSV file to upload.");
            return;
        }
        try {
            await uploadCsvMutation.mutateAsync(csvFile);
            setIsImportModalOpen(false);
            setCsvFile(null);
            setCsvError(null);
            setIsDraggingCsv(false);
            if (csvInputRef.current) {
                csvInputRef.current.value = "";
            }
        } catch {
            // Error toast handled by mutation onError
        }
    };

    return (
        <section className="w-full flex flex-col gap-8 pb-12">
            {/* ======================================================== */}
            {/* VIEW 1: AVAILABLE EXAMS (MAIN LIBRARY)                    */}
            {/* ======================================================== */}
            {view === "exams" && (
                <>
                    {/* Header Title + Add Question Button */}
                    <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <CustomText
                            type="headline-sm"
                            className="font-medium text-neutral-500 text-2xl lg:text-[26px] tracking-tight"
                        >
                            Question Library
                        </CustomText>

                        <div className="flex flex-wrap items-center gap-3 self-start sm:self-center">
                            <button
                                type="button"
                                onClick={openAddQuestionModal}
                                className="bg-primary-300 hover:bg-primary-250 text-white rounded-xl px-5 py-2.5 font-semibold text-sm transition-colors cursor-pointer shadow-xs flex items-center gap-2"
                            >
                                <Add size={18} />
                                <span>Add Question</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setIsImportModalOpen(true)}
                                className="bg-white hover:bg-neutral-50 text-neutral-500 border border-neutral-300 rounded-xl px-5 py-2.5 font-semibold text-sm transition-colors cursor-pointer"
                            >
                                Import Questions
                            </button>
                        </div>
                    </div>

                    {/* Summary 4 Stat Cards */}
                    <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        {summaryStats.map((item, idx) => (
                            <div
                                key={idx}
                                className="bg-white rounded-2xl p-6 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-col justify-between min-h-[120px]"
                            >
                                <CustomText
                                    type="body-sm"
                                    className="text-neutral-350 text-xs font-normal"
                                >
                                    {item.title}
                                </CustomText>
                                <CustomText
                                    type="headline-lg"
                                    className="font-semibold text-neutral-500 text-[32px] leading-tight my-2 tracking-tight"
                                >
                                    {item.value}
                                </CustomText>
                            </div>
                        ))}
                    </div>

                    {/* Available Exams Section */}
                    <div className="w-full flex flex-col gap-5 mt-2">
                        <CustomText
                            type="title-lg"
                            className="font-semibold text-neutral-500 text-xl lg:text-[22px]"
                        >
                            Available Exams
                        </CustomText>

                        {/* Exam Cards Grid */}
                        <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
                            {/* "All Custom Questions" Card */}
                            <button
                                type="button"
                                onClick={() => handleSelectExamCard("")}
                                className="border-2 border-dashed border-primary-300 rounded-2xl p-6 bg-[#f0f4fd] flex flex-col items-center justify-center gap-3 cursor-pointer min-h-[175px] hover:bg-[#e6eeff] transition-colors text-center"
                            >
                                <div className="w-12 h-12 rounded-xl bg-primary-300 text-white flex items-center justify-center shadow-xs font-bold text-sm">
                                    ALL
                                </div>
                                <CustomText
                                    type="body-md-bold"
                                    className="font-semibold text-sm text-neutral-500"
                                >
                                    All Custom Questions
                                </CustomText>
                            </button>

                            {/* Supported Backend Exam Type Cards */}
                            {EXAMS.map((exam) => (
                                <div
                                    key={exam.id}
                                    onClick={() => handleSelectExamCard(exam.id)}
                                    className="bg-white rounded-2xl p-6 shadow-[0_1px_3px_rgba(0,0,0,0.02)] border border-transparent hover:border-primary-200 transition-all flex flex-col justify-between min-h-[175px] cursor-pointer"
                                >
                                    <div>
                                        <CustomText
                                            type="title-lg"
                                            className="font-bold text-neutral-500 text-lg uppercase"
                                        >
                                            {exam.acronym}
                                        </CustomText>
                                        <CustomText
                                            type="body-sm"
                                            className="text-neutral-400 text-xs mt-1.5 line-clamp-3"
                                        >
                                            {exam.fullName}
                                        </CustomText>
                                    </div>

                                    <div className="pt-4 text-xs text-primary-300 font-semibold">
                                        View Questions →
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </>
            )}

            {/* ======================================================== */}
            {/* VIEW 2: EXAM QUESTIONS TABLE LIST                        */}
            {/* ======================================================== */}
            {view === "list" && (
                <div className="w-full flex flex-col gap-6">
                    {/* Header with Back button, Add Question & Import Button */}
                    <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                            <button
                                type="button"
                                onClick={() => setView("exams")}
                                className="flex items-center gap-1.5 text-xs sm:text-sm text-neutral-400 hover:text-neutral-500 transition-colors cursor-pointer mb-1"
                            >
                                <span className="w-4 h-4 rounded-full border border-neutral-400 flex items-center justify-center shrink-0">
                                    <ArrowLeft2 size={8} />
                                </span>
                                <span>Back to Question Library</span>
                            </button>
                            <div className="flex items-center gap-3">
                                <CustomText
                                    type="headline-sm"
                                    className="font-medium text-neutral-500 text-2xl lg:text-[26px] tracking-tight"
                                >
                                    {selectedExamMeta
                                        ? `${selectedExamMeta.acronym} Questions`
                                        : "All Custom Questions"}
                                </CustomText>
                                {isFetchingQuestions && !isLoadingQuestions && (
                                    <span className="text-xs text-neutral-350">Updating...</span>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 self-start sm:self-center">
                            <button
                                type="button"
                                onClick={openAddQuestionModal}
                                className="bg-primary-300 hover:bg-primary-250 text-white rounded-xl px-5 py-2.5 font-semibold text-sm transition-colors cursor-pointer shadow-xs flex items-center gap-1.5"
                            >
                                <Add size={18} />
                                <span>Add Question</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setIsImportModalOpen(true)}
                                className="bg-white hover:bg-neutral-50 text-neutral-500 border border-neutral-300 rounded-xl px-5 py-2.5 font-semibold text-sm transition-colors cursor-pointer"
                            >
                                Import Questions
                            </button>
                        </div>
                    </div>

                    {/* Server-side Filter Bar (subject, category, examtype, limit) */}
                    <div className="w-full flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:max-w-xl">
                            {/* Subject Filter Input */}
                            <div className="flex-1">
                                <CustomField
                                    placeholder="Filter by subject"
                                    value={subjectInput}
                                    onChange={(val) => setSubjectInput(String(val ?? ""))}
                                    prefix={<SearchNormal1 size={16} className="text-neutral-300" />}
                                />
                            </div>

                            {/* Category Filter Input */}
                            <div className="flex-1">
                                <CustomField
                                    placeholder="Filter by category"
                                    value={categoryInput}
                                    onChange={(val) => setCategoryInput(String(val ?? ""))}
                                    prefix={<SearchNormal1 size={16} className="text-neutral-300" />}
                                />
                            </div>
                        </div>

                        {/* Dropdowns: Exam Type & Per Page */}
                        <div className="flex flex-wrap items-center gap-3">
                            <CustomText type="body-sm" className="text-neutral-400 text-sm font-normal">
                                Filter by:
                            </CustomText>

                            {/* Exam Type Dropdown */}
                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsExamDropdownOpen(!isExamDropdownOpen);
                                        setIsLimitDropdownOpen(false);
                                    }}
                                    className="flex items-center gap-3 border border-neutral-300 rounded-xl px-3.5 py-2 text-neutral-500 bg-white hover:border-neutral-400 transition-colors cursor-pointer text-sm"
                                >
                                    <span className="font-medium text-xs sm:text-sm">
                                        {activeExamLabel}
                                    </span>
                                    <span className="w-5 h-5 rounded-full border border-neutral-400 flex items-center justify-center shrink-0">
                                        <ArrowDown2 size={10} className="text-neutral-500" />
                                    </span>
                                </button>

                                {isExamDropdownOpen && (
                                    <>
                                        <div
                                            className="fixed inset-0 z-20"
                                            onClick={() => setIsExamDropdownOpen(false)}
                                        />
                                        <div className="absolute right-0 mt-2 w-40 bg-white rounded-xl shadow-lg border border-neutral-100 py-1.5 z-30 flex flex-col">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSelectedExamType("");
                                                    setCurrentPage(1);
                                                    setIsExamDropdownOpen(false);
                                                }}
                                                className={cn(
                                                    "w-full text-left px-4 py-2 text-xs font-medium transition-colors hover:bg-neutral-50 cursor-pointer",
                                                    selectedExamType === ""
                                                        ? "text-primary-300 font-semibold"
                                                        : "text-neutral-500"
                                                )}
                                            >
                                                All Exams
                                            </button>
                                            {EXAMS.map((exam) => (
                                                <button
                                                    key={exam.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedExamType(exam.id);
                                                        setCurrentPage(1);
                                                        setIsExamDropdownOpen(false);
                                                    }}
                                                    className={cn(
                                                        "w-full text-left px-4 py-2 text-xs font-medium transition-colors hover:bg-neutral-50 cursor-pointer",
                                                        selectedExamType === exam.id
                                                            ? "text-primary-300 font-semibold"
                                                            : "text-neutral-500"
                                                    )}
                                                >
                                                    {exam.acronym}
                                                </button>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>

                            {/* Limit Dropdown */}
                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsLimitDropdownOpen(!isLimitDropdownOpen);
                                        setIsExamDropdownOpen(false);
                                    }}
                                    className="flex items-center gap-3 border border-neutral-300 rounded-xl px-3.5 py-2 text-neutral-500 bg-white hover:border-neutral-400 transition-colors cursor-pointer text-sm"
                                >
                                    <span className="font-medium text-xs sm:text-sm">
                                        {pageSize} / page
                                    </span>
                                    <span className="w-5 h-5 rounded-full border border-neutral-400 flex items-center justify-center shrink-0">
                                        <ArrowDown2 size={10} className="text-neutral-500" />
                                    </span>
                                </button>

                                {isLimitDropdownOpen && (
                                    <>
                                        <div
                                            className="fixed inset-0 z-20"
                                            onClick={() => setIsLimitDropdownOpen(false)}
                                        />
                                        <div className="absolute right-0 mt-2 w-28 bg-white rounded-xl shadow-lg border border-neutral-100 py-1.5 z-30 flex flex-col">
                                            {PAGE_SIZE_OPTIONS.map((opt) => (
                                                <button
                                                    key={opt}
                                                    type="button"
                                                    onClick={() => {
                                                        setPageSize(opt);
                                                        setCurrentPage(1);
                                                        setIsLimitDropdownOpen(false);
                                                    }}
                                                    className={cn(
                                                        "w-full text-left px-4 py-2 text-xs font-medium transition-colors hover:bg-neutral-50 cursor-pointer",
                                                        pageSize === opt
                                                            ? "text-primary-300 font-semibold"
                                                            : "text-neutral-500"
                                                    )}
                                                >
                                                    {opt} rows
                                                </button>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>

                            {(subjectInput ||
                                categoryInput ||
                                selectedExamType ||
                                pageSize !== DEFAULT_PAGE_SIZE) && (
                                    <button
                                        type="button"
                                        onClick={handleClearFilters}
                                        className="text-primary-300 font-semibold text-xs sm:text-sm hover:underline cursor-pointer ml-1"
                                    >
                                        Clear Filters
                                    </button>
                                )}
                        </div>
                    </div>

                    {/* Questions Table */}
                    <div className="w-full bg-white rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.02)] border border-neutral-100 mt-2">
                        <div className="overflow-x-auto">
                            <table className="min-w-full border-collapse">
                                <thead>
                                    <tr className="bg-primary-100 h-13">
                                        <th className="px-6 py-4 text-left font-semibold text-xs text-neutral-500 uppercase tracking-wider w-[40%]">
                                            Question
                                        </th>
                                        <th className="px-6 py-4 text-left font-semibold text-xs text-neutral-500 uppercase tracking-wider w-[18%]">
                                            Subject / Exam
                                        </th>
                                        <th className="px-6 py-4 text-left font-semibold text-xs text-neutral-500 uppercase tracking-wider w-[14%]">
                                            Options
                                        </th>
                                        <th className="px-6 py-4 text-left font-semibold text-xs text-neutral-500 uppercase tracking-wider w-[18%]">
                                            Answer
                                        </th>
                                        <th className="px-6 py-4 text-center font-semibold text-xs text-neutral-500 uppercase tracking-wider w-[10%]">
                                            Action
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-neutral-100/60">
                                    {isLoadingQuestions ? (
                                        Array.from({ length: 6 }).map((_, idx) => (
                                            <tr key={idx} className="h-18">
                                                {Array.from({ length: 5 }).map((__, colIdx) => (
                                                    <td key={colIdx} className="px-6 py-4">
                                                        <div className="h-4 bg-neutral-100 rounded animate-pulse w-28" />
                                                    </td>
                                                ))}
                                            </tr>
                                        ))
                                    ) : isQuestionsError ? (
                                        <tr>
                                            <td
                                                colSpan={5}
                                                className="px-6 py-12 text-center text-neutral-400 text-sm"
                                            >
                                                <div className="flex flex-col items-center gap-3">
                                                    <span>Failed to load custom questions.</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => refetchQuestions()}
                                                        className="px-4 py-1.5 rounded-lg bg-primary-300 text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
                                                    >
                                                        Retry
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : questions.length > 0 ? (
                                        questions.map((item, index) => {
                                            const optionEntries = getOptionEntries(item.option);
                                            const rowNumber = (currentPage - 1) * perPage + index + 1;
                                            return (
                                                <tr
                                                    key={item.id}
                                                    onClick={() => handleSelectQuestionRow(index)}
                                                    className="h-18 hover:bg-neutral-50/70 transition-colors cursor-pointer"
                                                >
                                                    <td className="px-6 py-4">
                                                        <div className="flex items-start gap-2.5">
                                                            <span className="font-bold text-neutral-500 text-sm shrink-0">
                                                                {rowNumber}
                                                            </span>
                                                            <CustomText
                                                                type="body-sm"
                                                                className="text-neutral-500 font-medium text-xs sm:text-sm line-clamp-2"
                                                            >
                                                                {item.question}
                                                            </CustomText>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <div className="flex flex-col">
                                                            <CustomText
                                                                type="body-sm"
                                                                className="text-neutral-500 font-medium text-xs sm:text-sm"
                                                            >
                                                                {item.subject || "—"}
                                                            </CustomText>
                                                            <span className="text-[11px] text-neutral-350 uppercase">
                                                                {[item.examtype, item.examyear, item.category]
                                                                    .filter(Boolean)
                                                                    .join(" • ") || "—"}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <CustomText
                                                            type="body-sm"
                                                            className="text-neutral-400 text-xs sm:text-sm font-normal"
                                                        >
                                                            {optionEntries.length > 0
                                                                ? `${optionEntries.length} options`
                                                                : "N/A"}
                                                        </CustomText>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <CustomText
                                                            type="body-sm"
                                                            className="text-neutral-450 text-xs sm:text-sm font-normal line-clamp-2"
                                                        >
                                                            {item.answer
                                                                ? item.answer.length === 1
                                                                    ? item.answer.toUpperCase()
                                                                    : item.answer
                                                                : "—"}
                                                        </CustomText>
                                                    </td>
                                                    <td
                                                        className="px-6 py-4 whitespace-nowrap text-center"
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        <div className="inline-flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                title="View details"
                                                                aria-label={`View question ${rowNumber}`}
                                                                onClick={() => handleSelectQuestionRow(index)}
                                                                className="w-8 h-8 rounded-full border border-neutral-300 inline-flex items-center justify-center text-neutral-400 hover:text-primary-300 hover:border-primary-300 transition-colors cursor-pointer"
                                                            >
                                                                <Eye size={15} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                title="Edit question"
                                                                aria-label={`Edit question ${rowNumber}`}
                                                                onClick={() => openEditQuestionModal(item)}
                                                                className="w-8 h-8 rounded-full border border-neutral-300 inline-flex items-center justify-center text-neutral-400 hover:text-primary-300 hover:border-primary-300 transition-colors cursor-pointer"
                                                            >
                                                                <Edit2 size={15} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                title="Delete question"
                                                                aria-label={`Delete question ${rowNumber}`}
                                                                onClick={() => setDeletingQuestion(item)}
                                                                className="w-8 h-8 rounded-full border border-neutral-300 inline-flex items-center justify-center text-neutral-400 hover:text-red-600 hover:border-red-300 transition-colors cursor-pointer"
                                                            >
                                                                <Trash size={15} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    ) : (
                                        <tr>
                                            <td
                                                colSpan={5}
                                                className="px-6 py-12 text-center text-neutral-350 text-sm"
                                            >
                                                <div className="flex flex-col items-center gap-3">
                                                    <span>No custom questions found.</span>
                                                    <button
                                                        type="button"
                                                        onClick={openAddQuestionModal}
                                                        className="px-4 py-2 rounded-xl bg-primary-300 text-white text-xs font-semibold hover:bg-primary-250 cursor-pointer flex items-center gap-1.5"
                                                    >
                                                        <Add size={14} />
                                                        <span>Add First Question</span>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Pagination Controls */}
                    <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                        <CustomText type="body-sm" className="text-neutral-350 text-xs">
                            {totalQuestionsInView > 0
                                ? `Showing ${rangeStart}–${rangeEnd} of ${totalQuestionsInView.toLocaleString()} questions`
                                : "Showing 0 questions"}
                        </CustomText>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                disabled={currentPage <= 1 || isLoadingQuestions}
                                aria-label="Previous page"
                                className="w-7 h-7 rounded-full border border-neutral-300 flex items-center justify-center text-neutral-400 hover:text-neutral-500 hover:border-neutral-400 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                            >
                                <ArrowLeft2 size={12} />
                            </button>

                            {paginationRange.map((item, idx) =>
                                item === "ellipsis" ? (
                                    <span
                                        key={`ellipsis-${idx}`}
                                        className="text-neutral-300 text-xs px-1"
                                    >
                                        ...
                                    </span>
                                ) : (
                                    <button
                                        key={item}
                                        type="button"
                                        onClick={() => setCurrentPage(item)}
                                        disabled={isLoadingQuestions}
                                        className={cn(
                                            "min-w-7 h-7 px-1.5 rounded-md flex items-center justify-center text-xs transition-colors cursor-pointer",
                                            currentPage === item
                                                ? "bg-primary-300 text-white font-semibold"
                                                : "text-neutral-400 hover:text-neutral-500 font-medium"
                                        )}
                                    >
                                        {item}
                                    </button>
                                )
                            )}

                            <button
                                type="button"
                                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                disabled={currentPage >= totalPages || isLoadingQuestions}
                                aria-label="Next page"
                                className="w-7 h-7 rounded-full border border-neutral-300 flex items-center justify-center text-neutral-400 hover:text-neutral-500 hover:border-neutral-400 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                            >
                                <ArrowRight2 size={12} />
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ======================================================== */}
            {/* VIEW 3: QUESTION DETAIL                                  */}
            {/* ======================================================== */}
            {view === "detail" && currentQuestion && (
                <div className="w-full flex flex-col gap-6">
                    {/* Header with Back button, Add Question & Import Button */}
                    <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                            <button
                                type="button"
                                onClick={() => setView("list")}
                                className="flex items-center gap-1.5 text-xs sm:text-sm text-neutral-400 hover:text-neutral-500 transition-colors cursor-pointer mb-1"
                            >
                                <span className="w-4 h-4 rounded-full border border-neutral-400 flex items-center justify-center shrink-0">
                                    <ArrowLeft2 size={8} />
                                </span>
                                <span>Back to {activeExamLabel} Questions</span>
                            </button>
                            <CustomText
                                type="headline-sm"
                                className="font-medium text-neutral-500 text-2xl lg:text-[26px] tracking-tight"
                            >
                                {[
                                    currentQuestion.examtype?.toUpperCase(),
                                    currentQuestion.subject,
                                    currentQuestion.examyear,
                                ]
                                    .filter(Boolean)
                                    .join(" • ") || "Custom Question Detail"}
                            </CustomText>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 self-start sm:self-center">
                            <button
                                type="button"
                                onClick={() => openEditQuestionModal(currentQuestion)}
                                className="bg-white hover:bg-neutral-50 text-neutral-500 border border-neutral-300 rounded-xl px-4 py-2.5 font-semibold text-sm transition-colors cursor-pointer flex items-center gap-1.5"
                            >
                                <Edit2 size={16} />
                                <span>Edit</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setDeletingQuestion(currentQuestion)}
                                className="bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-xl px-4 py-2.5 font-semibold text-sm transition-colors cursor-pointer flex items-center gap-1.5"
                            >
                                <Trash size={16} />
                                <span>Delete</span>
                            </button>

                            <button
                                type="button"
                                onClick={openAddQuestionModal}
                                className="bg-primary-300 hover:bg-primary-250 text-white rounded-xl px-5 py-2.5 font-semibold text-sm transition-colors cursor-pointer shadow-xs flex items-center gap-1.5"
                            >
                                <Add size={18} />
                                <span>Add Question</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setIsImportModalOpen(true)}
                                className="bg-white hover:bg-neutral-50 text-neutral-500 border border-neutral-300 rounded-xl px-5 py-2.5 font-semibold text-sm transition-colors cursor-pointer"
                            >
                                Import Questions
                            </button>
                        </div>
                    </div>

                    {/* Question Content & Question Navigator Grid */}
                    <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-2">
                        {/* Left Column: Question, Options & Solution */}
                        <div className="w-full lg:col-span-8 flex flex-col gap-6">
                            {/* Metadata Pills */}
                            <div className="flex flex-wrap items-center gap-2">
                                {currentQuestion.examtype && (
                                    <span className="px-2.5 py-1 rounded-lg bg-primary-100 text-primary-400 font-semibold text-xs uppercase">
                                        {currentQuestion.examtype}
                                    </span>
                                )}
                                {currentQuestion.subject && (
                                    <span className="px-2.5 py-1 rounded-lg bg-neutral-100 text-neutral-500 font-medium text-xs">
                                        {currentQuestion.subject}
                                    </span>
                                )}
                                {currentQuestion.category && (
                                    <span className="px-2.5 py-1 rounded-lg bg-neutral-100 text-neutral-500 font-medium text-xs">
                                        {currentQuestion.category}
                                    </span>
                                )}
                                {currentQuestion.section && (
                                    <span className="px-2.5 py-1 rounded-lg bg-neutral-100 text-neutral-500 font-medium text-xs">
                                        {currentQuestion.section}
                                    </span>
                                )}
                                {currentQuestion.has_passage && (
                                    <span className="px-2.5 py-1 rounded-lg bg-[#eaeffa] text-primary-400 font-medium text-xs">
                                        Has Passage
                                    </span>
                                )}
                            </div>

                            {/* Question Statement */}
                            <div className="pt-1">
                                <CustomText
                                    type="title-lg"
                                    className="font-semibold text-neutral-500 text-lg sm:text-xl leading-relaxed whitespace-pre-wrap"
                                >
                                    {currentQuestion.question}
                                </CustomText>
                            </div>

                            {/* Optional Question Image */}
                            {currentQuestion.image && (
                                <div className="rounded-2xl overflow-hidden border border-neutral-100 bg-white p-3 max-w-md">
                                    <img
                                        src={currentQuestion.image}
                                        alt="Question illustration"
                                        className="w-full h-auto rounded-xl object-contain"
                                    />
                                </div>
                            )}

                            {/* Options (if present) */}
                            {(() => {
                                const optionEntries = getOptionEntries(currentQuestion.option);
                                const normalizedAnswer = currentQuestion.answer?.trim().toLowerCase();

                                if (optionEntries.length > 0) {
                                    return (
                                        <div className="w-full flex flex-col gap-3.5">
                                            {optionEntries.map((opt) => {
                                                const isCorrect =
                                                    normalizedAnswer === opt.key.toLowerCase() ||
                                                    normalizedAnswer === opt.text.toLowerCase();
                                                return (
                                                    <div
                                                        key={opt.key}
                                                        className={cn(
                                                            "w-full rounded-2xl p-4 flex items-center gap-4 border transition-all",
                                                            isCorrect
                                                                ? "bg-[#ecfdf5] border-[#10b981]"
                                                                : "bg-[#eaeffa] border-transparent"
                                                        )}
                                                    >
                                                        <div
                                                            className={cn(
                                                                "w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0",
                                                                isCorrect
                                                                    ? "bg-[#059669] text-white"
                                                                    : "bg-primary-100 text-primary-400"
                                                            )}
                                                        >
                                                            {opt.key}
                                                        </div>
                                                        <span className="text-neutral-500 text-xs sm:text-sm font-medium">
                                                            {opt.text}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    );
                                }

                                return currentQuestion.answer ? (
                                    <div className="w-full border border-neutral-200 bg-[#f9fafb] rounded-2xl p-6">
                                        <CustomText
                                            type="body-sm"
                                            className="text-neutral-350 text-xs font-semibold uppercase mb-2"
                                        >
                                            Answer
                                        </CustomText>
                                        <CustomText
                                            type="body-md"
                                            className="text-neutral-500 text-sm leading-relaxed whitespace-pre-wrap"
                                        >
                                            {currentQuestion.answer}
                                        </CustomText>
                                    </div>
                                ) : null;
                            })()}

                            {/* Solution / Explanation */}
                            {currentQuestion.solution && (
                                <div className="w-full border border-neutral-200 bg-white rounded-2xl p-6">
                                    <CustomText
                                        type="body-sm"
                                        className="text-neutral-350 text-xs font-semibold uppercase mb-2"
                                    >
                                        Solution / Explanation
                                    </CustomText>
                                    <CustomText
                                        type="body-md"
                                        className="text-neutral-500 text-sm leading-relaxed whitespace-pre-wrap"
                                    >
                                        {currentQuestion.solution}
                                    </CustomText>
                                </div>
                            )}

                            {/* "View Next Question" Action Button */}
                            {questions.length > 1 && (
                                <div className="w-full flex justify-end pt-4">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setCurrentQuestionIndex((prev) =>
                                                prev + 1 < questions.length ? prev + 1 : 0
                                            )
                                        }
                                        className="bg-[#059669] hover:bg-[#047857] text-white rounded-xl px-6 py-3 font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
                                    >
                                        <span>View Next Question</span>
                                        <ArrowRight2 size={16} />
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Right Column: Question Navigator */}
                        <div className="w-full lg:col-span-4 bg-white rounded-2xl p-6 shadow-[0_1px_3px_rgba(0,0,0,0.02)] border border-neutral-100 flex flex-col gap-5">
                            <div>
                                <CustomText
                                    type="title-lg"
                                    className="font-semibold text-neutral-500 text-base sm:text-lg"
                                >
                                    Question Navigator
                                </CustomText>
                                <CustomText
                                    type="body-sm"
                                    className="text-neutral-350 text-xs font-normal mt-0.5"
                                >
                                    Jump to any question on this page ({questions.length})
                                </CustomText>
                            </div>

                            {/* Number Buttons Grid */}
                            <div className="grid grid-cols-5 gap-2.5 pt-1">
                                {questions.map((q, i) => {
                                    const isCurrent = currentQuestionIndex === i;
                                    const num = (currentPage - 1) * perPage + i + 1;
                                    return (
                                        <div key={q.id} className="relative flex justify-center">
                                            <button
                                                type="button"
                                                onClick={() => setCurrentQuestionIndex(i)}
                                                className={cn(
                                                    "w-10 h-10 rounded-xl border border-primary-300 font-semibold text-xs flex items-center justify-center transition-all cursor-pointer",
                                                    isCurrent
                                                        ? "bg-primary-300 text-white shadow-xs"
                                                        : "bg-white text-primary-300 hover:bg-primary-100/50"
                                                )}
                                            >
                                                {num}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ======================================================== */}
            {/* MODAL: CREATE / EDIT CUSTOM QUESTION                     */}
            {/* ======================================================== */}
            {isAddQuestionOpen && (
                <>
                    <div
                        className="fixed inset-0 bg-neutral-500/25 backdrop-blur-[2px] z-40 transition-opacity"
                        onClick={handleCloseQuestionModal}
                    />
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl p-6 sm:p-7 shadow-2xl flex flex-col gap-5 animate-in fade-in zoom-in-95 duration-200">
                            <div className="w-full flex items-start justify-between">
                                <div className="flex flex-col">
                                    <span className="text-secondary-350 text-xs font-semibold">
                                        Question Library
                                    </span>
                                    <CustomText
                                        type="headline-sm"
                                        className="font-bold text-neutral-500 text-xl mt-1"
                                    >
                                        {editingQuestion
                                            ? "Edit Custom Question"
                                            : "Add Custom Question"}
                                    </CustomText>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleCloseQuestionModal}
                                    disabled={isSavingQuestion}
                                    aria-label="Close modal"
                                    className="w-7 h-7 rounded-full border border-neutral-200 flex items-center justify-center text-neutral-400 hover:text-neutral-500 transition-colors disabled:opacity-40 cursor-pointer"
                                >
                                    <CloseCircle size={18} />
                                </button>
                            </div>

                            <FormikProvider value={formik}>
                                <form onSubmit={formik.handleSubmit} className="flex flex-col gap-4">
                                    {/* Question Statement */}
                                    <FormikField
                                        name="question"
                                        label="Question *"
                                        as="textarea"
                                        placeholder="Enter the question statement..."
                                    />

                                    {/* Exam Type & Year */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <FormikField
                                            name="examtype"
                                            label="Exam Type"
                                            as="select"
                                            placeholder="Select exam type"
                                            options={EXAM_SELECT_OPTIONS}
                                        />
                                        <FormikField
                                            name="examyear"
                                            label="Exam Year"
                                            as="select"
                                            placeholder="Select exam year"
                                            options={EXAM_YEAR_OPTIONS}
                                            selectPopoverClassName="max-h-60 overflow-y-auto"
                                        />
                                    </div>

                                    {/* Subject (from GET /subjects) & Category */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <FormikField
                                            name="subject"
                                            label="Subject"
                                            as="select"
                                            placeholder={
                                                isLoadingSubjects
                                                    ? "Loading subjects..."
                                                    : "Select subject"
                                            }
                                            options={subjectSelectOptions}
                                            loading={isLoadingSubjects}
                                        />
                                        <FormikField
                                            name="category"
                                            label="Category"
                                            placeholder="e.g. Algebra"
                                        />
                                    </div>

                                    {/* Section & Image URL */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <FormikField
                                            name="section"
                                            label="Section"
                                            placeholder="e.g. Section A"
                                        />
                                        <FormikField
                                            name="image"
                                            label="Image URL (Optional)"
                                            type="url"
                                            placeholder="https://..."
                                        />
                                    </div>

                                    {/* Options A - E */}
                                    <div className="flex flex-col gap-2">
                                        <CustomText
                                            type="body-sm"
                                            className="text-sm font-medium text-black"
                                        >
                                            Options (leave blank for theory questions)
                                        </CustomText>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <FormikField name="optionA" placeholder="Option A" />
                                            <FormikField name="optionB" placeholder="Option B" />
                                            <FormikField name="optionC" placeholder="Option C" />
                                            <FormikField name="optionD" placeholder="Option D" />
                                            <FormikField
                                                name="optionE"
                                                placeholder="Option E (Optional)"
                                                className="sm:col-span-2"
                                            />
                                        </div>
                                    </div>

                                    {/* Answer */}
                                    <FormikField
                                        name="answer"
                                        label="Answer"
                                        placeholder="e.g. a, b, c, d, e or theory answer"
                                    />

                                    {/* Solution */}
                                    <FormikField
                                        name="solution"
                                        label="Solution / Explanation (Optional)"
                                        as="textarea"
                                        placeholder="Explain how to arrive at the answer..."
                                    />

                                    {/* Has Passage */}
                                    <Checkbox
                                        isSelected={formik.values.has_passage}
                                        onChange={(selected) =>
                                            formik.setFieldValue("has_passage", selected)
                                        }
                                    >
                                        <Checkbox.Control>
                                            <Checkbox.Indicator />
                                        </Checkbox.Control>
                                        <Checkbox.Content>
                                            <CustomText type="body-sm" className="text-neutral-500 text-xs font-medium">
                                                This question has a passage
                                            </CustomText>
                                        </Checkbox.Content>
                                    </Checkbox>

                                    <div className="flex items-center justify-end gap-3 pt-2">
                                        <CustomButton
                                            type="button"
                                            variant="primary-outline"
                                            size="sm"
                                            disabled={isSavingQuestion}
                                            onPress={handleCloseQuestionModal}
                                            className="px-5"
                                        >
                                            Cancel
                                        </CustomButton>
                                        <CustomButton
                                            type="submit"
                                            variant="primary"
                                            size="sm"
                                            loading={isSavingQuestion}
                                            className="px-6"
                                        >
                                            {editingQuestion ? "Save Changes" : "Create Question"}
                                        </CustomButton>
                                    </div>
                                </form>
                            </FormikProvider>
                        </div>
                    </div>
                </>
            )}

            {/* ======================================================== */}
            {/* MODAL: DELETE QUESTION CONFIRMATION                      */}
            {/* ======================================================== */}
            {deletingQuestion && (
                <>
                    <div
                        className="fixed inset-0 bg-neutral-500/25 backdrop-blur-[2px] z-40 transition-opacity"
                        onClick={() => {
                            if (!deleteQuestionMutation.isPending) setDeletingQuestion(null);
                        }}
                    />
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-7 shadow-2xl flex flex-col gap-5 animate-in fade-in zoom-in-95 duration-200">
                            <div className="w-full flex items-start justify-between">
                                <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
                                    <Trash size={22} />
                                </div>
                                <button
                                    type="button"
                                    disabled={deleteQuestionMutation.isPending}
                                    onClick={() => setDeletingQuestion(null)}
                                    aria-label="Close delete modal"
                                    className="w-7 h-7 rounded-full border border-neutral-200 flex items-center justify-center text-neutral-400 hover:text-neutral-500 transition-colors disabled:opacity-40 cursor-pointer"
                                >
                                    <CloseCircle size={18} />
                                </button>
                            </div>

                            <div className="flex flex-col gap-2">
                                <CustomText
                                    type="headline-sm"
                                    className="font-bold text-neutral-500 text-xl"
                                >
                                    Delete Question
                                </CustomText>
                                <CustomText
                                    type="body-sm"
                                    className="text-neutral-400 text-sm leading-relaxed"
                                >
                                    Are you sure you want to delete this custom question? This action cannot be undone.
                                </CustomText>
                                <div className="mt-1 rounded-xl bg-neutral-50 border border-neutral-100 p-3">
                                    <CustomText
                                        type="body-sm"
                                        className="text-neutral-500 text-xs line-clamp-3"
                                    >
                                        {deletingQuestion.question}
                                    </CustomText>
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-1">
                                <CustomButton
                                    type="button"
                                    variant="primary-outline"
                                    size="sm"
                                    disabled={deleteQuestionMutation.isPending}
                                    onPress={() => setDeletingQuestion(null)}
                                    className="px-5"
                                >
                                    Cancel
                                </CustomButton>
                                <CustomButton
                                    type="button"
                                    variant="error"
                                    size="sm"
                                    loading={deleteQuestionMutation.isPending}
                                    onPress={handleConfirmDeleteQuestion}
                                    className="px-6"
                                >
                                    Delete Question
                                </CustomButton>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* ======================================================== */}
            {/* MODAL: IMPORT QUESTIONS (POST /questions/upload-csv)     */}
            {/* ======================================================== */}
            {isImportModalOpen && (
                <>
                    <div
                        className="fixed inset-0 bg-neutral-500/25 backdrop-blur-[2px] z-40 transition-opacity"
                        onClick={handleCloseImportModal}
                    />
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl p-6 sm:p-7 shadow-2xl flex flex-col gap-5 animate-in fade-in zoom-in-95 duration-200">
                            <div className="w-full flex items-start justify-between">
                                <div className="flex flex-col">
                                    <span className="text-secondary-350 text-xs font-semibold">
                                        Question Library
                                    </span>
                                    <CustomText
                                        type="headline-sm"
                                        className="font-bold text-neutral-500 text-xl mt-1"
                                    >
                                        Import Questions ({activeExamLabel})
                                    </CustomText>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleCloseImportModal}
                                    disabled={uploadCsvMutation.isPending}
                                    aria-label="Close import modal"
                                    className="w-7 h-7 rounded-full border border-neutral-200 flex items-center justify-center text-neutral-400 hover:text-neutral-500 transition-colors disabled:opacity-40 cursor-pointer"
                                >
                                    <CloseCircle size={18} />
                                </button>
                            </div>

                            {/* Prepfora CSV Format Guide */}
                            <div className="rounded-2xl border border-neutral-150 bg-[#fafbfe] p-4 flex flex-col gap-3">
                                <div className="flex items-center justify-between gap-2">
                                    <CustomText
                                        type="body-md-bold"
                                        className="font-semibold text-neutral-500 text-xs sm:text-sm"
                                    >
                                        Prepfora CSV Format Guide
                                    </CustomText>
                                    <button
                                        type="button"
                                        onClick={handleDownloadSampleCsv}
                                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-300 hover:underline cursor-pointer"
                                    >
                                        <DocumentDownload size={15} />
                                        <span>Download Sample CSV</span>
                                    </button>
                                </div>

                                <CustomText type="body-sm" className="text-neutral-400 text-xs">
                                    Include a header row using the following Prepfora CSV columns:
                                </CustomText>

                                <div className="flex flex-wrap gap-1.5">
                                    {PREPFORA_CSV_FIELDS.map((field) => (
                                        <code
                                            key={field}
                                            className={cn(
                                                "px-2 py-0.5 rounded-md text-[11px] font-mono border",
                                                field === "question"
                                                    ? "bg-primary-100 text-primary-400 border-primary-200 font-semibold"
                                                    : "bg-white text-neutral-500 border-neutral-200"
                                            )}
                                        >
                                            {field}
                                            {field === "question" ? "*" : ""}
                                        </code>
                                    ))}
                                </div>

                                <ul className="text-[11px] text-neutral-400 space-y-1 list-disc pl-4">
                                    <li>
                                        <strong className="text-neutral-500">question</strong> is required for every row.
                                    </li>
                                    <li>
                                        <strong className="text-neutral-500">option</strong> should be a JSON object (e.g.{" "}
                                        <code className="text-[10px] bg-white px-1 py-0.5 rounded border border-neutral-200">
                                            {`{"a":"3","b":"4","c":"5","d":"6"}`}
                                        </code>
                                        ) or empty for theory questions.
                                    </li>
                                    <li>
                                        <strong className="text-neutral-500">examtype</strong> accepts{" "}
                                        <code className="text-[10px]">waec</code>,{" "}
                                        <code className="text-[10px]">utme</code>,{" "}
                                        <code className="text-[10px]">neco</code>, or{" "}
                                        <code className="text-[10px]">post-utme</code>.
                                    </li>
                                    <li>
                                        <strong className="text-neutral-500">has_passage</strong> accepts{" "}
                                        <code className="text-[10px]">true</code> or{" "}
                                        <code className="text-[10px]">false</code>.
                                    </li>
                                </ul>
                            </div>

                            <input
                                ref={csvInputRef}
                                type="file"
                                accept=".csv,text/csv"
                                className="hidden"
                                onChange={(e) => handleSelectCsvFile(e.target.files?.[0])}
                            />

                            <div
                                role="button"
                                tabIndex={0}
                                onClick={() => csvInputRef.current?.click()}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        csvInputRef.current?.click();
                                    }
                                }}
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setIsDraggingCsv(true);
                                }}
                                onDragLeave={(e) => {
                                    e.preventDefault();
                                    setIsDraggingCsv(false);
                                }}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    setIsDraggingCsv(false);
                                    handleSelectCsvFile(e.dataTransfer.files?.[0]);
                                }}
                                className={cn(
                                    "border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center text-center gap-2 transition-colors cursor-pointer",
                                    isDraggingCsv
                                        ? "border-primary-300 bg-[#eef3ff]"
                                        : "border-primary-200 bg-[#f8faff] hover:border-primary-300"
                                )}
                            >
                                <span className="text-3xl">📄</span>
                                <CustomText type="body-md-bold" className="font-semibold text-neutral-500">
                                    {csvFile
                                        ? csvFile.name
                                        : "Drop question CSV file here or click to browse"}
                                </CustomText>
                                <CustomText type="body-sm" className="text-neutral-350 text-xs">
                                    {csvFile
                                        ? `${(csvFile.size / 1024).toFixed(1)} KB • Ready to upload`
                                        : "Supports .csv files matching the Question DB structure"}
                                </CustomText>

                                {csvFile && (
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setCsvFile(null);
                                            setCsvError(null);
                                            if (csvInputRef.current) {
                                                csvInputRef.current.value = "";
                                            }
                                        }}
                                        className="mt-1 text-xs font-semibold text-error-300 hover:underline cursor-pointer"
                                    >
                                        Remove file
                                    </button>
                                )}
                            </div>

                            {csvError && (
                                <CustomText type="body-sm" className="text-red-500 text-xs font-medium">
                                    {csvError}
                                </CustomText>
                            )}

                            <div className="flex items-center justify-end gap-3 pt-2">
                                <CustomButton
                                    type="button"
                                    variant="primary-outline"
                                    size="sm"
                                    disabled={uploadCsvMutation.isPending}
                                    onPress={handleCloseImportModal}
                                    className="px-5"
                                >
                                    Cancel
                                </CustomButton>
                                <CustomButton
                                    type="button"
                                    variant="primary"
                                    size="sm"
                                    loading={uploadCsvMutation.isPending}
                                    disabled={!csvFile || uploadCsvMutation.isPending}
                                    onPress={handleUploadCsv}
                                    className="px-6"
                                >
                                    Upload & Import
                                </CustomButton>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </section>
    );
}
