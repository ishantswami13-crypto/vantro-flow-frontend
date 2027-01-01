"use client";
import { SITE_ONLY } from "@/lib/site";
import EnquiryForm from "./EnquiryForm";
import ApplicationForm from "./ApplicationForm";

// The public website has no server behind it, so its form writes an email. The
// app keeps the full application, which its own API stores and reviews.
export default function AccessPage() {
  return SITE_ONLY ? <EnquiryForm /> : <ApplicationForm />;
}
