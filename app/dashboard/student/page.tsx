"use client";

import { useEffect, useMemo, useState } from "react";
import moment from "moment";
import {
    SearchNormal1,
    ArrowDown2,
    ArrowLeft2,
    ArrowRight2,
    More,
    CloseCircle,
    Award,
} from "iconsax-reactjs";
import { CustomText } from "@/components/ui";
import { cn } from "@/lib/utils";
import { useAnalyticsDashboard } from "@/hooks/useAnalytics";
import { useGetStudentById, useGetStudents } from "@/hooks/useStudents";
import { Examination, StudentListItem } from "@/types/student";

const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

function getFullName(student: Pick<StudentListItem, "first_name" | "last_name" | "email">): string {
    const full = [student.first_name, student.last_name].filter(Boolean).join(" ").trim();
    return full || student.email;
}

function getInitials(student: Pick<StudentListItem, "first_name" | "last_name" | "email">): string {
    const parts = [student.first_name, student.last_name].filter(Boolean) as string[];
    if (parts.length >= 2) {
        return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    if (parts.length === 1 && parts[0].length > 0) {
        return parts[0].slice(0, 2).toUpperCase();
    }
    return student.email.slice(0, 2).toUpperCase();
}

function formatExaminations(exams: Examination[] | null | undefined): string {
    if (!exams || exams.length === 0) return "—";
    const first = exams[0].toUpperCase();
    if (exams.length === 1) return first;
    return `${first} +${exams.length - 1} more`;
}

function formatRelativeTime(dateStr: string | null | undefined): string {
    if (!dateStr) return "—";
    const parsed = moment(dateStr);
    return parsed.isValid() ? parsed.fromNow() : "—";
}

function formatDate(dateStr: string | null | undefined): string {
    if (!dateStr) return "—";
    const parsed = moment(dateStr);
    return parsed.isValid() ? parsed.format("MMM Do, YYYY") : dateStr;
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

function RosetteBadgeIcon({ muted = false }: { muted?: boolean }) {
    return (
        <svg
            width="40"
            height="40"
            viewBox="0 0 44 44"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
        >
            <path
                d="M22 2L25.8 5.6L30.9 4.3L33.3 8.9L38.4 9.8L38.7 15L43 18L41.1 22.9L43.4 27.6L39.4 30.9L39.5 36.1L34.5 37.3L32.4 42L27.2 41L23.7 44.8L19.7 41.5L14.5 42.9L12.1 38.3L7 37.4L6.7 32.2L2.4 29.2L4.3 24.3L2 19.6L6 16.3L5.9 11.1L10.9 9.9L13 5.2L18.2 6.2L21.7 2.4L22 2Z"
                fill={muted ? "#FCE4E4" : "#DC2626"}
            />
            <path
                d="M17.5 18C17.5 16.9 18.4 16 19.5 16C20.6 16 21.5 16.9 21.5 18C21.5 19.1 20.6 20 19.5 20C18.4 20 17.5 19.1 17.5 18ZM25.5 16L18.5 28M22.5 26C22.5 24.9 23.4 24 24.5 24C25.6 24 26.5 24.9 26.5 26C26.5 27.1 25.6 28 24.5 28C23.4 28 22.5 27.1 22.5 26Z"
                stroke={muted ? "#F87171" : "white"}
                strokeWidth="2"
                strokeLinecap="round"
            />
        </svg>
    );
}

export default function StudentPage() {
    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
    const [isLimitDropdownOpen, setIsLimitDropdownOpen] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchQuery);
            setCurrentPage(1);
        }, 350);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    const { data: analytics } = useAnalyticsDashboard();
    const {
        data: studentsResponse,
        isLoading: isLoadingStudents,
        isFetching: isFetchingStudents,
        isError: isStudentsError,
        refetch: refetchStudents,
    } = useGetStudents({
        page: currentPage,
        limit: pageSize,
        search: debouncedSearch,
    });

    const {
        data: studentDetail,
        isLoading: isLoadingDetail,
        isError: isDetailError,
        refetch: refetchDetail,
    } = useGetStudentById(selectedStudentId);

    const students = useMemo(() => studentsResponse?.users ?? [], [studentsResponse]);
    const pagination = studentsResponse?.pagination;
    const totalStudentsCount = pagination?.total ?? 0;
    const perPage = pagination?.per_page ?? pageSize;
    const totalPages = Math.max(1, Math.ceil(totalStudentsCount / perPage));

    const summaryCards = useMemo(
        () => [
            {
                title: "Total Students",
                number:
                    analytics?.total_students !== undefined
                        ? analytics.total_students.toLocaleString()
                        : pagination?.total !== undefined
                            ? pagination.total.toLocaleString()
                            : "—",
            },
            {
                title: "Active Students",
                number:
                    analytics?.active_students?.daily_active !== undefined
                        ? analytics.active_students.daily_active.toLocaleString()
                        : "—",
            },
            {
                title: "New (Last 30 Days)",
                number:
                    analytics?.new_signups?.this_month !== undefined
                        ? analytics.new_signups.this_month.toLocaleString()
                        : "—",
            },
        ],
        [analytics, pagination]
    );

    const paginationRange = useMemo(
        () => getPaginationRange(currentPage, totalPages),
        [currentPage, totalPages]
    );

    const rangeStart = totalStudentsCount === 0 ? 0 : (currentPage - 1) * perPage + 1;
    const rangeEnd = Math.min(currentPage * perPage, totalStudentsCount);

    const handleClearFilters = () => {
        setSearchQuery("");
        setDebouncedSearch("");
        setPageSize(DEFAULT_PAGE_SIZE);
        setCurrentPage(1);
    };

    return (
        <section className="w-full flex flex-col gap-8 pb-12">
            {/* Header Title */}
            <CustomText
                type="headline-sm"
                className="font-medium text-neutral-500 text-2xl lg:text-[26px] tracking-tight"
            >
                Student Management
            </CustomText>

            {/* Top 3 Metric Cards */}
            <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-6">
                {summaryCards.map((card, index) => (
                    <div
                        key={index}
                        className="bg-white rounded-2xl p-6 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-col justify-between min-h-[120px]"
                    >
                        <CustomText
                            type="body-sm"
                            className="text-neutral-350 text-xs font-normal"
                        >
                            {card.title}
                        </CustomText>
                        <CustomText
                            type="headline-lg"
                            className="font-semibold text-neutral-500 text-[32px] leading-tight my-2 tracking-tight"
                        >
                            {card.number}
                        </CustomText>
                    </div>
                ))}
            </div>

            {/* Students Section */}
            <div className="w-full flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                    <CustomText
                        type="title-lg"
                        className="font-semibold text-neutral-500 text-xl lg:text-[22px]"
                    >
                        Students
                    </CustomText>
                    {isFetchingStudents && !isLoadingStudents && (
                        <span className="text-xs text-neutral-350">Updating...</span>
                    )}
                </div>

                {/* Filter and Search Bar */}
                <div className="w-full flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
                    {/* Search Input */}
                    <div className="relative w-full max-w-sm">
                        <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                            <SearchNormal1 size={18} className="text-neutral-300" />
                        </span>
                        <input
                            type="text"
                            placeholder="Search by name or email"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full bg-white border border-neutral-300 rounded-xl pl-10 pr-4 py-2.5 text-sm text-neutral-500 placeholder:text-neutral-300 focus:outline-none focus:border-primary-300 transition-colors"
                        />
                    </div>

                    {/* Rows Per Page & Clear Action */}
                    <div className="flex flex-wrap items-center gap-3">
                        <CustomText type="body-sm" className="text-neutral-400 text-sm font-normal">
                            Per page:
                        </CustomText>

                        {/* Limit Dropdown (maps directly to /users/all `limit` param) */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setIsLimitDropdownOpen(!isLimitDropdownOpen)}
                                className="flex items-center gap-3 border border-neutral-300 rounded-xl px-3.5 py-2 text-neutral-500 bg-white hover:border-neutral-400 transition-colors cursor-pointer text-sm"
                            >
                                <span className="font-medium text-xs sm:text-sm">{pageSize}</span>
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

                        {/* Clear Search / Reset Action */}
                        {(searchQuery || pageSize !== DEFAULT_PAGE_SIZE) && (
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

                {/* Table Container */}
                <div className="w-full bg-white rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.02)] border border-neutral-100 mt-2">
                    <div className="overflow-x-auto">
                        <table className="min-w-full border-collapse">
                            <thead>
                                <tr className="bg-primary-100 h-13">
                                    <th className="px-6 py-4 text-left font-semibold text-xs text-neutral-500 uppercase tracking-wider">
                                        Name
                                    </th>
                                    <th className="px-6 py-4 text-left font-semibold text-xs text-neutral-500 uppercase tracking-wider">
                                        Email
                                    </th>
                                    <th className="px-6 py-4 text-left font-semibold text-xs text-neutral-500 uppercase tracking-wider">
                                        Exams
                                    </th>
                                    <th className="px-6 py-4 text-left font-semibold text-xs text-neutral-500 uppercase tracking-wider">
                                        Preppoints
                                    </th>
                                    <th className="px-6 py-4 text-left font-semibold text-xs text-neutral-500 uppercase tracking-wider">
                                        Last Active
                                    </th>
                                    <th className="px-6 py-4 text-center font-semibold text-xs text-neutral-500 uppercase tracking-wider">
                                        Action
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-100/60">
                                {isLoadingStudents ? (
                                    Array.from({ length: 6 }).map((_, idx) => (
                                        <tr key={idx} className="h-16">
                                            {Array.from({ length: 6 }).map((__, colIdx) => (
                                                <td key={colIdx} className="px-6 py-4">
                                                    <div className="h-4 bg-neutral-100 rounded animate-pulse w-24" />
                                                </td>
                                            ))}
                                        </tr>
                                    ))
                                ) : isStudentsError ? (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="px-6 py-12 text-center text-neutral-400 text-sm"
                                        >
                                            <div className="flex flex-col items-center gap-3">
                                                <span>Failed to load students.</span>
                                                <button
                                                    type="button"
                                                    onClick={() => refetchStudents()}
                                                    className="px-4 py-1.5 rounded-lg bg-primary-300 text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
                                                >
                                                    Retry
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ) : students.length > 0 ? (
                                    students.map((row) => (
                                        <tr
                                            key={row.id}
                                            onClick={() => setSelectedStudentId(row.id)}
                                            className="h-16 hover:bg-neutral-50/70 transition-colors cursor-pointer"
                                        >
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <CustomText
                                                    type="body-sm"
                                                    className="font-bold text-neutral-500 text-sm"
                                                >
                                                    {getFullName(row)}
                                                </CustomText>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-450 text-sm font-normal"
                                                >
                                                    {row.email}
                                                </CustomText>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-450 text-sm font-normal"
                                                >
                                                    {formatExaminations(row.examinations)}
                                                </CustomText>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-450 text-sm font-normal"
                                                >
                                                    {(row.prep_points ?? 0).toLocaleString()}
                                                </CustomText>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-450 text-sm font-normal"
                                                >
                                                    {formatRelativeTime(row.updated_at || row.created_at)}
                                                </CustomText>
                                            </td>
                                            <td
                                                className="px-6 py-4 whitespace-nowrap text-center"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setSelectedStudentId(row.id);
                                                }}
                                            >
                                                <button
                                                    type="button"
                                                    aria-label={`View details for ${getFullName(row)}`}
                                                    className="w-8 h-8 rounded-full border border-neutral-300 inline-flex items-center justify-center text-neutral-400 hover:text-neutral-500 hover:border-neutral-400 transition-colors cursor-pointer"
                                                >
                                                    <More size={16} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="px-6 py-12 text-center text-neutral-350 text-sm"
                                        >
                                            No students found matching your criteria.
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
                        {totalStudentsCount > 0
                            ? `Showing ${rangeStart}–${rangeEnd} of ${totalStudentsCount.toLocaleString()} students`
                            : "Showing 0 students"}
                    </CustomText>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                            disabled={currentPage <= 1 || isLoadingStudents}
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
                                    disabled={isLoadingStudents}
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
                            disabled={currentPage >= totalPages || isLoadingStudents}
                            aria-label="Next page"
                            className="w-7 h-7 rounded-full border border-neutral-300 flex items-center justify-center text-neutral-400 hover:text-neutral-500 hover:border-neutral-400 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                            <ArrowRight2 size={12} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Student Detail Slide-Over Drawer */}
            {selectedStudentId && (
                <>
                    {/* Backdrop */}
                    <div
                        className="fixed inset-0 bg-neutral-500/25 backdrop-blur-[2px] z-40 transition-opacity"
                        onClick={() => setSelectedStudentId(null)}
                    />

                    {/* Slide-over Panel */}
                    <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-[540px] bg-white shadow-2xl overflow-y-auto p-6 sm:p-8 flex flex-col justify-between animate-in slide-in-from-right duration-300">
                        <div>
                            {/* Close Trigger */}
                            <div className="w-full flex justify-end pb-2">
                                <button
                                    type="button"
                                    onClick={() => setSelectedStudentId(null)}
                                    aria-label="Close student details"
                                    className="w-8 h-8 rounded-full border border-neutral-200 flex items-center justify-center text-neutral-400 hover:text-neutral-500 hover:border-neutral-300 transition-colors cursor-pointer"
                                >
                                    <CloseCircle size={18} />
                                </button>
                            </div>

                            {isLoadingDetail ? (
                                <div className="flex flex-col gap-5 mt-2">
                                    <div className="h-24 rounded-2xl bg-neutral-100 animate-pulse" />
                                    <div className="grid grid-cols-2 gap-3.5">
                                        <div className="h-18 rounded-xl bg-neutral-100 animate-pulse" />
                                        <div className="h-18 rounded-xl bg-neutral-100 animate-pulse" />
                                        <div className="h-18 rounded-xl bg-neutral-100 animate-pulse" />
                                        <div className="h-18 rounded-xl bg-neutral-100 animate-pulse" />
                                    </div>
                                    <div className="h-28 rounded-xl bg-neutral-100 animate-pulse" />
                                    <div className="h-28 rounded-xl bg-neutral-100 animate-pulse" />
                                </div>
                            ) : isDetailError || !studentDetail ? (
                                <div className="py-16 flex flex-col items-center text-center gap-3">
                                    <CustomText type="body-sm" className="text-neutral-400 text-sm">
                                        Unable to load student details.
                                    </CustomText>
                                    <button
                                        type="button"
                                        onClick={() => refetchDetail()}
                                        className="px-4 py-2 rounded-xl bg-primary-300 text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
                                    >
                                        Retry
                                    </button>
                                </div>
                            ) : (
                                <>
                                    {/* Profile Header Box */}
                                    <div className="border border-primary-300 rounded-2xl p-4 sm:p-5 bg-white relative flex items-center justify-between gap-4 mt-1">
                                        <div className="flex items-center gap-3.5 min-w-0">
                                            <div className="w-16 h-16 rounded-full border-2 border-primary-300 overflow-hidden shrink-0 bg-primary-100 flex items-center justify-center">
                                                {studentDetail.profile_picture ? (
                                                    <img
                                                        src={studentDetail.profile_picture}
                                                        alt={getFullName(studentDetail)}
                                                        className="w-full h-full object-cover"
                                                    />
                                                ) : (
                                                    <span className="text-primary-400 font-bold text-lg">
                                                        {getInitials(studentDetail)}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex flex-col gap-0.5 min-w-0">
                                                <CustomText
                                                    type="body-lg-bold"
                                                    className="text-neutral-500 font-bold text-base truncate"
                                                >
                                                    {getFullName(studentDetail)}
                                                </CustomText>
                                                {studentDetail.referral_code && (
                                                    <CustomText
                                                        type="body-sm"
                                                        className="text-neutral-300 text-xs truncate"
                                                    >
                                                        Referral: {studentDetail.referral_code}
                                                    </CustomText>
                                                )}
                                                <div className="flex flex-wrap items-center gap-2 mt-1">
                                                    <span className="text-xs text-neutral-400 flex items-center gap-1 font-medium">
                                                        <Award size={13} className="text-accent-300" />
                                                        {studentDetail.total_badges}{" "}
                                                        {studentDetail.total_badges === 1
                                                            ? "Badge"
                                                            : "Badges"}
                                                    </span>
                                                    <span className="flex items-center gap-1 bg-[#eaeffa] text-primary-400 px-2 py-0.5 rounded-md text-[11px] font-semibold">
                                                        <span>
                                                            {(studentDetail.prep_points ?? 0).toLocaleString()} PP
                                                        </span>
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="border border-neutral-400 rounded-full px-3 py-1 text-xs text-neutral-500 font-medium shrink-0">
                                            Best: {studentDetail.best_score ?? 0}
                                        </div>
                                    </div>

                                    {/* Personal Info */}
                                    <div className="mt-6">
                                        <CustomText
                                            type="title-md"
                                            className="font-semibold text-neutral-500 text-sm mb-2.5"
                                        >
                                            Personal Info
                                        </CustomText>
                                        <div className="grid grid-cols-2 gap-3.5">
                                            <div className="border border-neutral-100 rounded-xl p-3.5 bg-white">
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-350 text-xs mb-1 font-normal"
                                                >
                                                    Email Address
                                                </CustomText>
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-500 font-medium text-xs sm:text-sm truncate"
                                                >
                                                    {studentDetail.email}
                                                </CustomText>
                                            </div>
                                            <div className="border border-neutral-100 rounded-xl p-3.5 bg-white">
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-350 text-xs mb-1 font-normal"
                                                >
                                                    Phone Number
                                                </CustomText>
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-500 font-medium text-xs sm:text-sm"
                                                >
                                                    {studentDetail.phone || "—"}
                                                </CustomText>
                                            </div>
                                            <div className="border border-neutral-100 rounded-xl p-3.5 bg-white">
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-350 text-xs mb-1 font-normal"
                                                >
                                                    State
                                                </CustomText>
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-500 font-medium text-xs sm:text-sm"
                                                >
                                                    {studentDetail.state || "—"}
                                                </CustomText>
                                            </div>
                                            <div className="border border-neutral-100 rounded-xl p-3.5 bg-white">
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-350 text-xs mb-1 font-normal"
                                                >
                                                    University
                                                </CustomText>
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-500 font-medium text-xs sm:text-sm truncate"
                                                >
                                                    {studentDetail.university || "—"}
                                                </CustomText>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Preferences */}
                                    <div className="mt-5">
                                        <CustomText
                                            type="title-md"
                                            className="font-semibold text-neutral-500 text-sm mb-2.5"
                                        >
                                            Preferences
                                        </CustomText>
                                        <div className="border border-neutral-100 rounded-xl p-3.5 bg-white mb-3">
                                            <CustomText
                                                type="body-sm"
                                                className="text-neutral-350 text-xs mb-2 font-normal"
                                            >
                                                Exam Types
                                            </CustomText>
                                            {studentDetail.examinations &&
                                                studentDetail.examinations.length > 0 ? (
                                                <div className="flex flex-wrap gap-2">
                                                    {studentDetail.examinations.map((type) => (
                                                        <span
                                                            key={type}
                                                            className="px-2.5 py-1 rounded-lg bg-primary-100 text-primary-400 font-semibold text-xs uppercase"
                                                        >
                                                            {type}
                                                        </span>
                                                    ))}
                                                </div>
                                            ) : (
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-400 text-xs"
                                                >
                                                    None selected
                                                </CustomText>
                                            )}
                                        </div>
                                        <div className="grid grid-cols-2 gap-3.5">
                                            <div className="border border-neutral-100 rounded-xl p-3.5 bg-white">
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-350 text-xs mb-1 font-normal"
                                                >
                                                    Current Expectation
                                                </CustomText>
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-500 font-medium text-xs sm:text-sm"
                                                >
                                                    {studentDetail.current_expectation || "—"}
                                                </CustomText>
                                            </div>
                                            <div className="border border-neutral-100 rounded-xl p-3.5 bg-white">
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-350 text-xs mb-1 font-normal"
                                                >
                                                    Target Exam Date
                                                </CustomText>
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-500 font-medium text-xs sm:text-sm"
                                                >
                                                    {studentDetail.current_examination_date || "—"}
                                                </CustomText>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Exam Activity */}
                                    <div className="mt-5">
                                        <CustomText
                                            type="title-md"
                                            className="font-semibold text-neutral-500 text-sm mb-2.5"
                                        >
                                            Exam Activity
                                        </CustomText>
                                        <div className="grid grid-cols-3 gap-3">
                                            <div className="border border-neutral-100 rounded-xl p-3.5 bg-white text-center">
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-350 text-xs mb-1 font-normal"
                                                >
                                                    Total Exams
                                                </CustomText>
                                                <CustomText
                                                    type="body-lg-bold"
                                                    className="text-neutral-500 font-bold text-lg"
                                                >
                                                    {studentDetail.total_exams.toLocaleString()}
                                                </CustomText>
                                            </div>
                                            <div className="border border-neutral-100 rounded-xl p-3.5 bg-white text-center">
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-350 text-xs mb-1 font-normal"
                                                >
                                                    Mock Exams
                                                </CustomText>
                                                <CustomText
                                                    type="body-lg-bold"
                                                    className="text-neutral-500 font-bold text-lg"
                                                >
                                                    {studentDetail.total_mock_exams.toLocaleString()}
                                                </CustomText>
                                            </div>
                                            <div className="border border-neutral-100 rounded-xl p-3.5 bg-white text-center">
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-350 text-xs mb-1 font-normal"
                                                >
                                                    Practice Exams
                                                </CustomText>
                                                <CustomText
                                                    type="body-lg-bold"
                                                    className="text-neutral-500 font-bold text-lg"
                                                >
                                                    {studentDetail.total_practice_exams.toLocaleString()}
                                                </CustomText>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Badges */}
                                    <div className="mt-5">
                                        <CustomText
                                            type="title-md"
                                            className="font-semibold text-neutral-500 text-sm mb-2.5"
                                        >
                                            Badges ({studentDetail.total_badges})
                                        </CustomText>
                                        {studentDetail.badges && studentDetail.badges.length > 0 ? (
                                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                                {studentDetail.badges.map((badge) => (
                                                    <div
                                                        key={badge.id}
                                                        className="bg-[#fafafc] border border-neutral-100 rounded-xl p-3 flex flex-col items-center text-center"
                                                    >
                                                        {badge.image ? (
                                                            <img
                                                                src={badge.image}
                                                                alt={badge.title}
                                                                className="w-10 h-10 object-contain"
                                                            />
                                                        ) : (
                                                            <RosetteBadgeIcon muted={!badge.is_active} />
                                                        )}
                                                        <CustomText
                                                            type="body-sm"
                                                            className="text-neutral-500 font-bold text-xs mt-2"
                                                        >
                                                            {badge.title}
                                                        </CustomText>
                                                        <CustomText
                                                            type="body-sm"
                                                            className="text-neutral-350 text-[11px] mt-0.5"
                                                        >
                                                            {badge.description}
                                                        </CustomText>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="border border-neutral-100 rounded-xl p-4 bg-[#fafafc] text-center">
                                                <CustomText
                                                    type="body-sm"
                                                    className="text-neutral-350 text-xs"
                                                >
                                                    No badges earned yet.
                                                </CustomText>
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Drawer Footer */}
                        {studentDetail && !isLoadingDetail && (
                            <div className="mt-8 pt-4 flex items-center justify-between border-t border-neutral-100 gap-4">
                                <CustomText type="body-sm" className="text-neutral-400 text-xs">
                                    Joined: {formatDate(studentDetail.created_at)}
                                </CustomText>
                                <CustomText type="body-sm" className="text-neutral-400 text-xs">
                                    Last Active: {formatRelativeTime(studentDetail.updated_at)}
                                </CustomText>
                            </div>
                        )}
                    </aside>
                </>
            )}
        </section>
    );
}
