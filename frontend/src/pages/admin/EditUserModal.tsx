import { useEffect, useState, type FormEvent } from "react";
import axios from "axios";
import PhoneInput, { isValidPhoneNumber } from "react-phone-number-input";
import flags from "react-phone-number-input/flags";
import "react-phone-number-input/style.css";
import PasswordInput from "../../components/PasswordInput";
import { adminRaisedDark, adminRaisedLight } from "../../components/ui/adminButtonStyles";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import {
  getUserForEdit,
  updateUser,
  type AdminUser,
  type ManagedUser,
} from "../../services/user.service";

type Props = {
  userId: string;
  currentUserId: string;
  currentUserRole: AdminUser["role"];
  onClose: () => void;
  onSaved: (user: ManagedUser) => void;
};

export default function EditUserModal({
  userId,
  currentUserId,
  currentUserRole,
  onClose,
  onSaved,
}: Props) {
  const [user, setUser] = useState<ManagedUser | null>(null);
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [phoneNumber, setPhoneNumber] = useState<string | undefined>();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"GUEST" | "ADMIN">("GUEST");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getUserForEdit(userId)
      .then((data) => {
        if (!active) return;
        setUser(data);
        setFirstName(data.firstName);
        setMiddleName(data.middleName ?? "");
        setLastName(data.lastName);
        setBirthdate(data.birthdate?.slice(0, 10) ?? "");
        setPhoneNumber(data.phoneNumber ?? undefined);
        setEmail(data.email);
        if (data.role !== "SUPERADMIN") setRole(data.role);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(
          axios.isAxiosError(loadError)
            ? loadError.response?.data?.message ?? "Unable to load user details."
            : "Unable to load user details.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [onClose, saving]);

  const canEditRole =
    currentUserRole === "SUPERADMIN" &&
    user?.role !== "SUPERADMIN" &&
    userId !== currentUserId;

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    if ((user.birthdate && !birthdate) || (user.phoneNumber && !phoneNumber)) {
      setError("Birthdate and phone number cannot be cleared.");
      return;
    }
    if (phoneNumber && !isValidPhoneNumber(phoneNumber)) {
      setError("Enter a valid phone number.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const updated = await updateUser(userId, {
        firstName: firstName.trim(),
        middleName: middleName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        ...(birthdate ? { birthdate } : {}),
        ...(phoneNumber ? { phoneNumber } : {}),
        ...(canEditRole && role !== user.role ? { role } : {}),
        ...(password ? { password } : {}),
      });
      onSaved(updated);
    } catch (saveError: unknown) {
      if (axios.isAxiosError(saveError)) {
        const data = saveError.response?.data as
          | { message?: string; errors?: Record<string, string[] | undefined> }
          | undefined;
        setError(
          Object.values(data?.errors ?? {}).flat()[0] ??
            data?.message ??
            "Unable to update user.",
        );
      } else {
        setError("An unexpected error occurred.");
      }
    } finally {
      setSaving(false);
    }
  }

  const inputClass = "mt-2 w-full rounded-xl border border-gray-300 px-4 py-3 text-sm";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-user-title"
        className="animate-ui-enter my-auto max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="edit-user-title" className="text-xl font-bold text-gray-900">Edit User</h2>
            <p className="mt-1 text-sm text-gray-500">Update account details and optionally reset the password.</p>
          </div>
          <button type="button" aria-label="Close edit user dialog" onClick={onClose} disabled={saving} className="rounded-lg px-3 py-2 text-gray-500 hover:bg-gray-100 disabled:opacity-50">Close</button>
        </div>

        {loading && <p className="mt-6">Loading user details...</p>}
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        {user && !loading && (
          <form onSubmit={handleSave} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-gray-800">First name
                <input required autoComplete="given-name" className={inputClass} value={firstName} onChange={(event) => setFirstName(event.target.value)} />
              </label>
              <label className="text-sm font-medium text-gray-800">Last name
                <input required autoComplete="family-name" className={inputClass} value={lastName} onChange={(event) => setLastName(event.target.value)} />
              </label>
              <label className="text-sm font-medium text-gray-800">Middle name (optional)
                <input autoComplete="additional-name" className={inputClass} value={middleName} onChange={(event) => setMiddleName(event.target.value)} />
              </label>
              <label className="text-sm font-medium text-gray-800">Birthdate
                <input type="date" autoComplete="bday" className={inputClass} value={birthdate} onChange={(event) => setBirthdate(event.target.value)} />
              </label>
            </div>
            <label htmlFor="edit-user-phone" className="block text-sm font-medium text-gray-800">Phone number</label>
            <PhoneInput id="edit-user-phone" international flags={flags} defaultCountry="PH" countryCallingCodeEditable={false} value={phoneNumber} onChange={setPhoneNumber} placeholder="Enter phone number" autoComplete="tel" className="phone-field" />
            <label className="block text-sm font-medium text-gray-800">Email address
              <input type="email" required autoComplete="email" className={inputClass} value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
            <div>
              <label htmlFor="edit-user-role" className="text-sm font-medium text-gray-800">Role</label>
              {canEditRole ? (
                <Select value={role} onValueChange={(value) => setRole(value as "GUEST" | "ADMIN")}>
                  <SelectTrigger id="edit-user-role" className="mt-2"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GUEST">GUEST</SelectItem>
                    <SelectItem value="ADMIN">ADMIN</SelectItem>
                  </SelectContent>
                </Select>
              ) : <p id="edit-user-role" className="mt-2 text-sm">{user.role}</p>}
            </div>
            <PasswordInput label="New password (optional)" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} />
            <PasswordInput label="Confirm new password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
            <p className="text-xs text-gray-500">Leave blank to keep the current password. Resetting it signs out existing refresh sessions.</p>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={onClose} disabled={saving} className={`rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50 ${adminRaisedLight}`}>Cancel</button>
              <button type="submit" disabled={saving} className={`rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50 ${adminRaisedDark}`}>{saving ? "Saving..." : "Save changes"}</button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
