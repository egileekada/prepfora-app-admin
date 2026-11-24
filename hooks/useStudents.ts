"use client";

import httpService, { tokenStorage } from "@/config/httpService";
import { URLS } from "@/config/urls";
import {
    StudentDetail,
    StudentDetailApiResponse,
    StudentListItem,
    StudentPagination,
    StudentsListApiResponse,
} from "@/types/student";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

export interface UseGetStudentsParams {
    page?: number;
    limit?: number;
    search?: string;
}

export interface StudentsQueryResult {
    users: StudentListItem[];
    pagination: StudentPagination;
}

export const useGetStudents = ({
    page = 1,
    limit = 20,
    search = "",
}: UseGetStudentsParams = {}) => {
    const trimmedSearch = search.trim();

    return useQuery<StudentsQueryResult>({
        queryKey: ["students-all", page, limit, trimmedSearch],
        queryFn: async () => {
            const params: Record<string, string | number> = {
                page,
                limit,
            };
            if (trimmedSearch) {
                params.search = trimmedSearch;
            }

            const response = await httpService.get<StudentsListApiResponse>(
                URLS.USERS_ALL,
                { params }
            );
            const raw = response.data;
            const users = Array.isArray(raw?.data) ? raw.data : [];
            const pagination: StudentPagination = raw?.pagination ?? {
                total: users.length,
                page,
                per_page: limit,
            };

            return { users, pagination };
        },
        enabled: typeof window !== "undefined" && !!tokenStorage.getAccess(),
        placeholderData: keepPreviousData,
        staleTime: 30 * 1000,
        refetchOnWindowFocus: false,
    });
};

export const useGetStudentById = (id: string | null) => {
    return useQuery<StudentDetail | null>({
        queryKey: ["student-detail", id],
        queryFn: async () => {
            if (!id) return null;
            const response = await httpService.get<StudentDetailApiResponse>(
                URLS.USER_BY_ID(id)
            );
            return response.data?.data ?? null;
        },
        enabled: typeof window !== "undefined" && !!tokenStorage.getAccess() && !!id,
        staleTime: 60 * 1000,
        refetchOnWindowFocus: false,
    });
};
