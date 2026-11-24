export type Examination = "waec" | "neco" | "utme" | "jamb";

export interface StudentPagination {
    total: number;
    page: number;
    per_page: number;
}

export interface StudentListItem {
    id: string;
    first_name: string | null;
    last_name: string | null;
    email: string;
    phone: string | null;
    state: string | null;
    university: string | null;
    examinations: Examination[] | null;
    current_expectation: string | null;
    current_examination_date: string | null;
    prep_points: number | null;
    best_score: number | null;
    profile_picture: string | null;
    referral_code: string | null;
    total_exams: number;
    created_at: string | null;
    updated_at: string | null;
}

export interface StudentBadge {
    id: string;
    title: string;
    description: string;
    image: string;
    points_required: number;
    is_active: boolean;
}

export interface StudentDetail extends StudentListItem {
    total_mock_exams: number;
    total_practice_exams: number;
    total_badges: number;
    badges: StudentBadge[];
}

export interface StudentsListApiResponse {
    success: boolean;
    message: string;
    data: StudentListItem[] | null;
    pagination: StudentPagination | null;
}

export interface StudentDetailApiResponse {
    success: boolean;
    message: string;
    data: StudentDetail | null;
}
