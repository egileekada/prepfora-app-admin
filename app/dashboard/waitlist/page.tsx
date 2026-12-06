"use client";
import { useMemo } from "react";
import { LoadingLayout, ModalLayout } from "@/components/layouts";
import { Column, CustomButton, CustomTable, CustomText, FormikField, FormikRichTextEditor } from "@/components/ui";
import { dateFormat } from "@/config/dateFormat";
import useWaitList from "@/hooks/useWaitList";
import { useAnalyticsDashboard } from "@/hooks/useAnalytics";
import { IWaitlistData } from "@/types/waitlist";
import { Checkbox } from "@heroui/react";
import { FormikProvider } from "formik";

export default function WaitListPage() {
    const { data: analytics } = useAnalyticsDashboard();
    const { useGetWaitList, page, setPage, formik, isLoading: isLoadingInviteUser, setOpen, isOpen } = useWaitList();
    const { data: waitList, isLoading } = useGetWaitList();

    const summaryCards = useMemo(() => [
        {
            title: "Total Students on Waitlist",
            number: waitList?.pagination?.total
                ? waitList.pagination.total.toLocaleString()
                : (analytics?.total_students ? analytics.total_students.toLocaleString() : "5,200"),
        },
        {
            title: "Joined Today",
            number: analytics?.new_signups?.today !== undefined
                ? analytics.new_signups.today.toLocaleString()
                : "50",
        },
    ], [waitList, analytics]);


    const columns: Column<IWaitlistData>[] = [
        {
            id: "select",
            name: "",
            render: (_value, row) => {
                const selectedEmails: string[] = Array.isArray(formik.values.emails)
                    ? formik.values.emails
                    : [];
                const isChecked = Boolean(row?.email && selectedEmails.includes(row.email));

                const handleChange = (selected: boolean) => {
                    if (!row?.email) return;
                    if (selected) {
                        formik.setFieldValue("emails", [...selectedEmails, row.email]);
                    } else {
                        formik.setFieldValue(
                            "emails",
                            selectedEmails.filter((item: string) => item !== row.email)
                        );
                    }
                };

                return (
                    <Checkbox
                        aria-label={`Select ${row?.first_name || "row"}`}
                        isSelected={isChecked}
                        onChange={handleChange}
                    >
                        <Checkbox.Content className="border rounded-md">
                            <Checkbox.Control >
                                <Checkbox.Indicator />
                            </Checkbox.Control>
                        </Checkbox.Content>
                    </Checkbox>
                );
            },
        },
        {
            id: "name",
            name: "Name",
            render: (_value, row) => {
                return (
                    <div className=" flex flex-col text-sm ">
                        <CustomText type="body-lg-bold" className=" capitalize ">
                            {row?.first_name + " " + row?.last_name}
                        </CustomText>
                    </div>
                );
            },
        },
        { id: "email", name: "Email" },
        { id: "phone_number", name: "PHONE NUMBER" },
        {
            id: "created_at",
            name: "DATE JOINED",
            render: (_value, row) => {
                return (
                    <div>
                        <CustomText type="body-lg" className=" capitalize ">
                            {dateFormat(row?.created_at)}
                        </CustomText>
                    </div>
                );
            },
        },
    ];

    return (

        <FormikProvider value={formik} >
            <section className=" w-full flex flex-col gap-8 ">
                <CustomText type="headline-sm">Waitlist Management</CustomText>
                <div className=" w-full grid-cols-2 grid gap-6 ">
                    {summaryCards.map((item, index) => {
                        return (
                            <div
                                className=" w-full flex flex-col gap-4 bg-white rounded-lg p-4 "
                                key={index}
                            >
                                <CustomText type="body-sm">{item?.title}</CustomText>
                                <CustomText type="headline-lg" className=" font-semibold ">
                                    {item?.number}
                                </CustomText>
                            </div>
                        );
                    })}
                </div>
                <div className=" flex w-full flex-col gap-4 ">
                    <div className=" w-full flex justify-between items-center ">
                        <CustomText type="headline-sm">Students</CustomText>
                        <div className=" w-[198px] ">
                            <CustomButton
                                fullWidth
                                className=" font-semibold "
                                onPress={() => setOpen(true)}
                            >
                                {formik.values.emails.length > 0
                                    ? `Email Selected (${formik.values.emails.length})`
                                    : "Email All"}
                            </CustomButton>
                        </div>
                    </div>
                    <LoadingLayout
                        loading={isLoading}
                    // length={waitList?.data?.length}
                    >
                        <CustomTable<IWaitlistData>
                            columns={columns}
                            rows={waitList?.data ?? []}
                            rowKey="id"
                            total={waitList?.pagination?.total ?? 0}
                            page={page}
                            onPageChange={setPage}
                            rowsPerPage={10}
                        />
                    </LoadingLayout>
                </div>
                <ModalLayout open={isOpen} size="md" onOpenChange={setOpen}  >
                    <form onSubmit={formik.handleSubmit} className=" w-full flex flex-col gap-3 " >
                        <div className="flex flex-col gap-1">
                            <CustomText type="title-lg" >Send an Email</CustomText>
                            <CustomText type="body-sm" className="text-neutral-400">
                                {formik.values.emails.length > 0
                                    ? `Sending to ${formik.values.emails.length} selected ${formik.values.emails.length === 1 ? "user" : "users"}`
                                    : "Sending to all waitlisted users"}
                            </CustomText>
                        </div>
                        <FormikField
                            label="Email Subject*"
                            placeholder="Enter subject"
                            type="text"
                            name="subject"
                        />
                        <FormikRichTextEditor
                            label="Message*"
                            placeholder="Enter message"
                            name="message"
                        />
                        <div className=" w-full " >
                            <CustomButton
                                variant="primary"
                                type="submit"
                                fullWidth
                                loading={isLoadingInviteUser}
                                disabled={
                                    isLoadingInviteUser ||
                                    !formik.isValid ||
                                    !formik.values.subject.trim() ||
                                    !formik.values.message.trim()
                                }
                            >
                                {formik.values.emails.length > 0
                                    ? `Send to ${formik.values.emails.length} Selected`
                                    : "Send to All"}
                            </CustomButton>
                        </div>
                    </form>
                </ModalLayout>
            </section>
        </FormikProvider>
    );
}