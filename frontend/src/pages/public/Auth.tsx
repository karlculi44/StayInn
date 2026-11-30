import { useAuth } from "../../context/useAuth";
import { useMemo, useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import PhoneInput, { isValidPhoneNumber } from "react-phone-number-input";
import flags from "react-phone-number-input/flags";
import "react-phone-number-input/style.css";
import Input from "../../components/Input";
import PasswordInput from "../../components/PasswordInput";
import { Button } from "../../components/ui/Button";
import { ErrorState } from "../../components/ui/States";
import { notify } from "../../utils/toast";
import { isAdminRole } from "../../utils/roles";
import {
  login as loginUser,
  register as registerUser,
  getMe,
} from "../../services/auth.services";

const MINIMUM_AGE = 18;

function toDateInputValue(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${date.getFullYear()}-${month}-${day}`;
}

function getRegistrationErrorMessage(error: unknown) {
  if (axios.isAxiosError(error) && error.response?.status === 400) {
    const data = error.response.data as
      | { errors?: Record<string, string[] | undefined> }
      | undefined;

    return Object.values(data?.errors ?? {}).flat()[0];
  }

  return undefined;
}

export default function Auth({ register = false }: { register?: boolean }) {
  const { setUser } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [phoneNumber, setPhoneNumber] = useState<string | undefined>();

  const navigate = useNavigate();

  const latestBirthdate = useMemo(() => {
    const date = new Date();
    date.setFullYear(date.getFullYear() - MINIMUM_AGE);

    return toDateInputValue(date);
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setIsLoading(true);

    const formData = new FormData(event.currentTarget);
    let accountCreated = false;
    let loginAccepted = false;

    try {
      const email = formData.get("email") as string;
      const password = formData.get("password") as string;

      if (register) {
        const firstName = formData.get("first-name") as string;
        const middleName = formData.get("middle-name") as string;
        const lastName = formData.get("last-name") as string;
        const birthdate = formData.get("birthdate") as string;
        const confirmPassword = formData.get("confirm-password") as string;

        if (!phoneNumber || !isValidPhoneNumber(phoneNumber)) {
          setError("Enter a valid phone number.");
          setIsLoading(false);
          return;
        }

        if (password !== confirmPassword) {
          setError("Passwords do not match.");
          setIsLoading(false);
          return;
        }

        await registerUser({
          firstName,
          middleName,
          lastName,
          birthdate,
          phoneNumber,
          email,
          password,
        });
        accountCreated = true;
      }

      await loginUser(email, password);
      loginAccepted = true;
      const currentUser = await getMe();

      setUser(currentUser);
      notify.success(
        register ? "Account created" : "Signed in",
        register
          ? `Welcome to StayInn, ${currentUser.firstName}.`
          : `Welcome back, ${currentUser.firstName}.`,
      );
      navigate(isAdminRole(currentUser.role) ? "/admin" : "/dashboard");
    } catch (submitError) {
      if (accountCreated) {
        notify.warning(
          "Account created",
          "We couldn't sign you in automatically. Please sign in.",
        );
        navigate("/login");
        return;
      }

      const message = register
        ? (getRegistrationErrorMessage(submitError) ??
          "Unable to create your account.")
        : loginAccepted
          ? "Your credentials were accepted, but we couldn't establish your session. Please try again."
          : axios.isAxiosError(submitError) &&
              submitError.response?.status === 401
            ? "Invalid email or password."
            : "Unable to sign in. Please check your connection and try again.";

      setError(message);
      notify.errorMessage(message);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div
      className={`mx-auto px-5 ${
        register ? "max-w-4xl py-8" : "max-w-md py-16"
      }`}
    >
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
        Welcome to StayInn
      </p>

      <h1 className={`font-display ${register ? "mt-2 text-3xl" : "mt-3 text-4xl"}`}>
        {register ? "Create your account" : "Welcome back"}
      </h1>

      <p className={`text-sm text-muted ${register ? "mt-2" : "mt-3"}`}>
        {register
          ? "Create an account to manage every StayInn reservation."
          : "Sign in to manage your StayInn reservations."}
      </p>

      <form
        className={
          register ? "mt-5 grid gap-4 md:grid-cols-3" : "mt-8 space-y-4"
        }
        onSubmit={handleSubmit}
      >
        {register && (
          <>
            <Input
              id="first-name"
              name="first-name"
              label="First name"
              placeholder="Alex"
              autoComplete="given-name"
              required
            />

            <Input
              id="middle-name"
              name="middle-name"
              label="Middle name (optional)"
              placeholder="Jordan"
              autoComplete="additional-name"
            />

            <Input
              id="last-name"
              name="last-name"
              label="Last name"
              placeholder="Morgan"
              autoComplete="family-name"
              required
            />

            <Input
              id="birthdate"
              name="birthdate"
              label="Birthdate"
              type="date"
              max={latestBirthdate}
              autoComplete="bday"
              required
            />

            <div className="md:col-span-2">
              <label
                className="block text-sm font-medium text-ink"
                htmlFor="phone-number"
              >
                Phone number
              </label>
              <PhoneInput
                id="phone-number"
                international
                flags={flags}
                defaultCountry="PH"
                countryCallingCodeEditable={false}
                value={phoneNumber}
                onChange={setPhoneNumber}
                placeholder="Enter phone number"
                autoComplete="tel"
                className="phone-field mt-2"
                required
              />
            </div>
          </>
        )}

        <Input
          id="email"
          name="email"
          label="Email address"
          type="email"
          placeholder="you@example.com"
          required
        />

        <PasswordInput
          id="password"
          name="password"
          label="Password"
          placeholder="••••••••"
          minLength={8}
          required
        />

        {register && (
          <PasswordInput
            id="confirm-password"
            name="confirm-password"
            label="Confirm password"
            placeholder="••••••••"
            minLength={8}
            required
          />
        )}

        {error && (
          <div className="md:col-span-3">
            <ErrorState message={error} />
          </div>
        )}

        <Button
          className={`w-full ${register ? "md:col-span-3" : ""}`}
          type="submit"
          disabled={isLoading}
        >
          {isLoading
            ? "Please wait..."
            : register
              ? "Create account"
              : "Sign in"}
        </Button>
      </form>

      <p className={`text-center text-sm text-muted ${register ? "mt-4" : "mt-6"}`}>
        {register ? "Already have an account? " : "New to StayInn? "}

        <Link
          to={register ? "/login" : "/register"}
          className="font-semibold text-sage"
        >
          {register ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}
