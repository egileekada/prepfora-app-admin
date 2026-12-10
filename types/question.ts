export type CustomQuestionExamType = "waec" | "utme" | "neco" | "post-utme";

export interface QuestionOption {
    a?: string | null;
    b?: string | null;
    c?: string | null;
    d?: string | null;
    e?: string | null;
    [key: string]: string | null | undefined;
}

export interface CustomQuestion {
    id: number;
    subject: string | null;
    question: string;
    option: QuestionOption | null;
    section: string | null;
    image: string | null;
    answer: string | null;
    solution: string | null;
    examtype: CustomQuestionExamType | string | null;
    examyear: string | null;
    has_passage: boolean | null;
    category: string | null;
    created_at: string | null;
    updated_at: string | null;
    isDeleted: boolean;
}

export interface CreateCustomQuestionPayload {
    question: string;
    subject?: string | null;
    option?: QuestionOption | null;
    section?: string | null;
    image?: string | null;
    answer?: string | null;
    solution?: string | null;
    examtype?: CustomQuestionExamType | null;
    examyear?: string | null;
    has_passage?: boolean | null;
    category?: string | null;
}

export interface CustomQuestionPagination {
    total: number;
    page: number;
    per_page: number;
}

export interface CustomQuestionsListApiResponse {
    success: boolean;
    message: string;
    data: CustomQuestion[] | null;
    pagination: CustomQuestionPagination | null;
}

export interface CustomQuestionApiResponse {
    success: boolean;
    message: string;
    data: CustomQuestion | null;
}

export interface CsvQuestionUploadData {
    total_rows: number;
    inserted_count: number;
    question_ids?: number[];
}

export interface CsvQuestionUploadApiResponse {
    success: boolean;
    message: string;
    data: CsvQuestionUploadData | null;
}

export type UpdateCustomQuestionPayload = Partial<CreateCustomQuestionPayload>;

export interface SubjectItem {
    name: string;
    displayName: string;
    code: string;
    category: string;
    aliases?: string[];
    questionCount?: number;
    examTypes?: string[];
}

export interface SubjectsListApiResponse {
    success: boolean;
    message: string;
    data: {
        subjects: SubjectItem[];
    } | null;
}
