import { useState, useRef } from "react";
import { motion } from "framer-motion";
import {
  Send,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import {
  CONTACT_SUBJECTS,
  validateContactForm,
  submitContactEnquiry,
} from "../../services/contact.service";

const INITIAL_FORM = {
  fullName: "",
  email: "",
  phone: "",
  subject: "",
  message: "",
};

const MAX_MESSAGE_CHARS = 2000;

/**
 * Validated Contact Form card backed by Firestore `contact_enquiries`.
 */
export default function ContactFormCard() {
  const { currentUser } = useAuth();
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(null);
  const [submitError, setSubmitError] = useState("");
  const submitLockRef = useRef(false);

  const handleChange = (field) => (e) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (submitError) setSubmitError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || submitLockRef.current) return;

    setSubmitSuccess(null);
    setSubmitError("");

    const validation = validateContactForm(form);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);

    try {
      const result = await submitContactEnquiry(form, currentUser?.uid || null);
      setSubmitSuccess({
        enquiryId: result.enquiryId,
      });
      setForm(INITIAL_FORM);
      setErrors({});
    } catch (err) {
      setSubmitError(
        err?.message ||
          "We could not send your message right now. Please try again or reach us by phone or email."
      );
    } finally {
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const inputBase =
    "w-full rounded-xl border bg-theme-input-bg px-4 py-3 text-[14.5px] text-theme-input-text placeholder:text-theme-input-placeholder focus:outline-none focus:ring-2 transition-colors duration-150";
  const inputNormal =
    "border-theme-input-border focus:border-orange focus:ring-orange/20";
  const inputError =
    "border-rose-400 dark:border-rose-500 focus:border-rose-500 focus:ring-rose-500/20";

  return (
    <section
      aria-labelledby="contact-form-heading"
      className="bg-theme-bg py-12 sm:py-16 lg:py-20 transition-colors duration-200"
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="bg-theme-card rounded-[20px] border border-theme-border-card shadow-theme-elevated p-6 sm:p-8 lg:p-10"
        >
          {/* Card Header */}
          <div className="mb-7 sm:mb-8 space-y-1.5">
            <h2
              id="contact-form-heading"
              className="font-heading font-bold text-[24px] sm:text-[28px] text-theme-text-primary tracking-tight"
            >
              Send Us a Message
            </h2>
            <p className="text-[14.5px] sm:text-[15px] text-theme-text-muted">
              Tell us how we can help you.
            </p>
          </div>

          {/* Success Alert */}
          {submitSuccess && (
            <div
              role="status"
              className="mb-6 rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-4 flex items-start gap-3"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-sm text-emerald-900 dark:text-emerald-200 space-y-1">
                <p className="font-semibold">
                  Thank you! Your message has been received.
                </p>
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  Reference ID:{" "}
                  <span className="font-mono font-bold">
                    {submitSuccess.enquiryId}
                  </span>
                  . Our team will get back to you shortly.
                </p>
              </div>
            </div>
          )}

          {/* Error Alert */}
          {submitError && (
            <div
              role="alert"
              className="mb-6 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-4 flex items-start gap-3"
            >
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <p className="text-sm font-medium text-rose-800 dark:text-rose-200">
                {submitError}
              </p>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Full Name */}
              <div>
                <label
                  htmlFor="contact-fullName"
                  className="block text-[13px] font-semibold text-theme-text-primary mb-1.5"
                >
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  id="contact-fullName"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  required
                  value={form.fullName}
                  onChange={handleChange("fullName")}
                  placeholder="Enter your full name"
                  aria-invalid={Boolean(errors.fullName)}
                  className={`${inputBase} ${errors.fullName ? inputError : inputNormal}`}
                />
                {errors.fullName && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {errors.fullName}
                  </p>
                )}
              </div>

              {/* Email Address */}
              <div>
                <label
                  htmlFor="contact-email"
                  className="block text-[13px] font-semibold text-theme-text-primary mb-1.5"
                >
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={form.email}
                  onChange={handleChange("email")}
                  placeholder="you@example.com"
                  aria-invalid={Boolean(errors.email)}
                  className={`${inputBase} ${errors.email ? inputError : inputNormal}`}
                />
                {errors.email && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {errors.email}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Phone Number */}
              <div>
                <label
                  htmlFor="contact-phone"
                  className="block text-[13px] font-semibold text-theme-text-primary mb-1.5"
                >
                  Phone Number <span className="text-rose-500">*</span>
                </label>
                <input
                  id="contact-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  required
                  value={form.phone}
                  onChange={handleChange("phone")}
                  placeholder="+91 98765 43210"
                  aria-invalid={Boolean(errors.phone)}
                  className={`${inputBase} ${errors.phone ? inputError : inputNormal}`}
                />
                {errors.phone && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {errors.phone}
                  </p>
                )}
              </div>

              {/* Subject */}
              <div>
                <label
                  htmlFor="contact-subject"
                  className="block text-[13px] font-semibold text-theme-text-primary mb-1.5"
                >
                  Subject <span className="text-rose-500">*</span>
                </label>
                <select
                  id="contact-subject"
                  name="subject"
                  required
                  value={form.subject}
                  onChange={handleChange("subject")}
                  aria-invalid={Boolean(errors.subject)}
                  className={`${inputBase} ${errors.subject ? inputError : inputNormal}`}
                >
                  <option value="" disabled>
                    Select a subject
                  </option>
                  {CONTACT_SUBJECTS.map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                </select>
                {errors.subject && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {errors.subject}
                  </p>
                )}
              </div>
            </div>

            {/* Message */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="contact-message"
                  className="block text-[13px] font-semibold text-theme-text-primary"
                >
                  Message <span className="text-rose-500">*</span>
                </label>
                <span className="text-[12px] text-theme-text-muted">
                  {form.message.length} / {MAX_MESSAGE_CHARS}
                </span>
              </div>
              <textarea
                id="contact-message"
                name="message"
                rows={5}
                maxLength={MAX_MESSAGE_CHARS}
                required
                value={form.message}
                onChange={handleChange("message")}
                placeholder="Write your question, booking ID (if applicable), or trip details here..."
                aria-invalid={Boolean(errors.message)}
                className={`${inputBase} resize-y min-h-[130px] ${
                  errors.message ? inputError : inputNormal
                }`}
              />
              {errors.message && (
                <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {errors.message}
                </p>
              )}
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-full bg-orange hover:bg-[#E65F00] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-[15px] shadow-md shadow-orange/20 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending Message...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Send Message</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </section>
  );
}
