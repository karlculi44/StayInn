import { Toaster } from "sonner";
import { useTheme } from "../../context/useTheme";

export function AppToaster() {
  const { theme } = useTheme();

  return (
    <Toaster
      theme={theme}
      position="top-right"
      duration={4000}
      visibleToasts={4}
      closeButton
      offset={{ top: 16, right: 16 }}
      mobileOffset={{ top: 12, left: 12, right: 12 }}
      toastOptions={{ classNames: { toast: "stayinn-toast" } }}
    />
  );
}
