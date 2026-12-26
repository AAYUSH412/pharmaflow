import { toast } from "sonner";

type ApiErrorDetail = { field: string; message: string };
type ApiErrorData = {
  message?: string;
  error?: string;
  details?: ApiErrorDetail[];
};
type ApiError = { response?: { data?: ApiErrorData } };

export function extractApiMessage(err: unknown): string {
  const data = (err as ApiError)?.response?.data;
  if (!data) return "Something went wrong. Please try again.";

  const details = data.details;
  if (details?.length) {
    const fieldMessages = details.map((d) => d.message).join(" · ");
    const prefix = data.error ?? data.message ?? "Validation failed";
    return `${prefix}: ${fieldMessages}`;
  }

  return data.message ?? data.error ?? "Something went wrong. Please try again.";
}

export function extractApiDetails(err: unknown): ApiErrorDetail[] {
  return (err as ApiError)?.response?.data?.details ?? [];
}

export const showToast = {
  success: (message: string) => toast.success(message),

  error: (message: string) =>
    toast.error(message, { duration: 8000 }),

  info: (message: string) => toast.info(message),

  warning: (message: string) => toast.warning(message),

  loading: (message: string) => toast.loading(message),

  /** Pass any Axios/API error — extracts `.message` or `.error` automatically */
  apiError: (err: unknown) =>
    toast.error(extractApiMessage(err), { duration: 8000 }),

  /**
   * Long-running actions: shows a loading toast that updates to success/error.
   * @example showToast.promise(saveMutation(), { loading: "Saving…", success: "Saved", error: "Failed" })
   */
  promise: <T>(
    promise: Promise<T>,
    messages: {
      loading: string;
      success: string | ((data: T) => string);
      error?: string | ((err: unknown) => string);
    },
  ) =>
    toast.promise(promise, {
      loading: messages.loading,
      success: messages.success,
      error: messages.error ?? extractApiMessage,
    }),
};
