import {
  doc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../config/firebase";

export const CONTACT_SUBJECTS = [
  "General Enquiry",
  "Booking Assistance",
  "Trip-Related Query",
  "Payment Issues",
  "Cancellation & Refund",
  "Fleet Enquiry",
  "Package Enquiry",
  "Technical Support",
  "Other",
] as const;

export const ENQUIRY_STATUSES = ["New", "Pending", "Resolved", "Closed"] as const;

export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export interface ContactFormInput {
  fullName: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}

export interface ContactValidationResult {
  isValid: boolean;
  errors: Partial<Record<keyof ContactFormInput, string>>;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates all Contact Us form fields before submission.
 */
export function validateContactForm(data: ContactFormInput): ContactValidationResult {
  const errors: Partial<Record<keyof ContactFormInput, string>> = {};

  const fullName = data.fullName.trim();
  const email = data.email.trim();
  const phoneDigits = data.phone.replace(/[^\d+]/g, "");
  const numericDigits = data.phone.replace(/\D/g, "");
  const subject = data.subject.trim();
  const message = data.message.trim();

  if (!fullName) {
    errors.fullName = "Please enter your full name.";
  } else if (fullName.length < 2 || fullName.length > 100) {
    errors.fullName = "Full name must be between 2 and 100 characters.";
  }

  if (!email) {
    errors.email = "Please enter your email address.";
  } else if (!EMAIL_REGEX.test(email) || email.length > 120) {
    errors.email = "Please enter a valid email address.";
  }

  if (!phoneDigits) {
    errors.phone = "Please enter your phone number.";
  } else if (numericDigits.length < 10 || numericDigits.length > 15) {
    errors.phone = "Please enter a valid 10 to 15 digit phone number.";
  }

  if (!subject || !CONTACT_SUBJECTS.includes(subject as (typeof CONTACT_SUBJECTS)[number])) {
    errors.subject = "Please select a valid subject.";
  }

  if (!message) {
    errors.message = "Please enter your message.";
  } else if (message.length < 10) {
    errors.message = "Message must be at least 10 characters long.";
  } else if (message.length > 2000) {
    errors.message = "Message cannot exceed 2000 characters.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Persists a validated contact enquiry to Firestore `contact_enquiries`.
 */
export async function submitContactEnquiry(
  data: ContactFormInput,
  userId?: string | null
): Promise<{ enquiryId: string }> {
  const validation = validateContactForm(data);
  if (!validation.isValid) {
    const firstError = Object.values(validation.errors)[0] || "Invalid form details.";
    throw new Error(firstError);
  }

  const randomSuffix = Math.random().toString(36).substring(2, 7).toUpperCase();
  const enquiryId = `ENQ-${Date.now().toString(36).toUpperCase()}-${randomSuffix}`;
  const cleanPhone = data.phone.trim();

  const payload: Record<string, unknown> = {
    enquiryId,
    fullName: data.fullName.trim(),
    email: data.email.trim().toLowerCase(),
    phone: cleanPhone,
    subject: data.subject.trim(),
    message: data.message.trim(),
    status: "New",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (userId) {
    payload.userId = userId;
  }

  await setDoc(doc(db, "contact_enquiries", enquiryId), payload);

  return { enquiryId };
}

/**
 * Updates an enquiry's workflow status (Admin only, enforced by Firestore rules).
 */
export async function updateContactEnquiryStatus(
  enquiryId: string,
  status: EnquiryStatus
): Promise<void> {
  if (!enquiryId || !ENQUIRY_STATUSES.includes(status)) {
    throw new Error("Invalid enquiry ID or status.");
  }

  await updateDoc(doc(db, "contact_enquiries", enquiryId), {
    status,
    updatedAt: serverTimestamp(),
  });
}
