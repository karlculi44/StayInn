import { isAxiosError } from "axios";
import { toast } from "sonner";

export function getApiErrorMessage(error: unknown, fallback: string) {
  if (isAxiosError(error)) {
    const message = error.response?.data?.message;

    if (typeof message === "string" && message.trim()) {
      return message;
    }

    if (Array.isArray(message) && typeof message[0] === "string") {
      return message[0];
    }

    if (!error.response) {
      return "Unable to reach the server. Check your connection and try again.";
    }
  }

  return fallback;
}

export const notify = {
  success: (message: string, description?: string) =>
    toast.success(message, { description }),
  error: (error: unknown, fallback: string) =>
    toast.error(getApiErrorMessage(error, fallback)),
  errorMessage: (message: string) => toast.error(message),
  warning: (message: string, description?: string) =>
    toast.warning(message, { description }),
  info: (message: string, description?: string) =>
    toast.info(message, { description }),
  // Shows one loading toast that becomes a success or error toast.
  async promise<T>(
    action: Promise<T>,
    messages: { loading: string; success: string; error: string },
  ) {
    toast.promise(action, {
      loading: messages.loading,
      success: messages.success,
      error: (error) => getApiErrorMessage(error, messages.error),
    });

    return action;
  },
};
