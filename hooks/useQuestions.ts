"use client";

import { handleApiError } from "@/config/handleApiError";
import httpService, { tokenStorage } from "@/config/httpService";
import { showSuccess } from "@/config/toast";
import { URLS } from "@/config/urls";
import {
    CreateCustomQuestionPayload,
    CsvQuestionUploadApiResponse,
    CustomQuestion,
    CustomQuestionApiResponse,
    CustomQuestionPagination,
    CustomQuestionsListApiResponse,
} from "@/types/question";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";

export interface UseGetCustomQuestionsParams {
    page?: number;
    limit?: number;
    subject?: string;
    category?: string;
    examtype?: string;
    enabled?: boolean;
}

export interface CustomQuestionsQueryResult {
    questions: CustomQuestion[];
    pagination: CustomQuestionPagination;
}

export const useGetCustomQuestions = ({
    page = 1,
    limit = 20,
    subject = "",
    category = "",
    examtype = "",
    enabled = true,
}: UseGetCustomQuestionsParams = {}) => {
    const trimmedSubject = subject.trim();
    const trimmedCategory = category.trim();
    const trimmedExamtype = examtype.trim();

    return useQuery<CustomQuestionsQueryResult>({
        queryKey: [
            "custom-questions",
            page,
            limit,
            trimmedSubject,
            trimmedCategory,
            trimmedExamtype,
        ],
        queryFn: async () => {
            const params: Record<string, string | number> = {
                page,
                limit,
            };
            if (trimmedSubject) params.subject = trimmedSubject;
            if (trimmedCategory) params.category = trimmedCategory;
            if (trimmedExamtype) params.examtype = trimmedExamtype;

            const response = await httpService.get<CustomQuestionsListApiResponse>(
                URLS.QUESTIONS_CUSTOM,
                { params }
            );
            const raw = response.data;
            const questions = Array.isArray(raw?.data) ? raw.data : [];
            const pagination: CustomQuestionPagination = raw?.pagination ?? {
                total: questions.length,
                page,
                per_page: limit,
            };

            return { questions, pagination };
        },
        enabled: enabled && typeof window !== "undefined" && !!tokenStorage.getAccess(),
        placeholderData: keepPreviousData,
        staleTime: 30 * 1000,
        refetchOnWindowFocus: false,
    });
};

export const useCreateCustomQuestion = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (payload: CreateCustomQuestionPayload) => {
            const response = await httpService.post<CustomQuestionApiResponse>(
                URLS.QUESTIONS_CUSTOM,
                payload
            );
            return response.data;
        },
        onError: (error: AxiosError) => {
            handleApiError(error as AxiosError<{ message?: string; detail?: string }>);
        },
        onSuccess: (data) => {
            showSuccess(data?.message || "Custom question created successfully!");
            queryClient.invalidateQueries({ queryKey: ["custom-questions"] });
        },
    });
};

export const useUploadQuestionsCsv = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (file: File) => {
            const formData = new FormData();
            formData.append("file", file);

            const response = await httpService.post<CsvQuestionUploadApiResponse>(
                URLS.QUESTIONS_UPLOAD_CSV,
                formData,
                {
                    headers: {
                        "Content-Type": "multipart/form-data",
                    },
                    timeout: 60_000,
                }
            );
            return response.data;
        },
        onError: (error: AxiosError) => {
            handleApiError(error as AxiosError<{ message?: string; detail?: string }>);
        },
        onSuccess: (res) => {
            const inserted = res?.data?.inserted_count;
            const total = res?.data?.total_rows;
            const summary =
                inserted !== undefined && total !== undefined
                    ? `Imported ${inserted} of ${total} questions successfully!`
                    : res?.message || "Questions imported successfully!";
            showSuccess(summary);
            queryClient.invalidateQueries({ queryKey: ["custom-questions"] });
        },
    });
};
