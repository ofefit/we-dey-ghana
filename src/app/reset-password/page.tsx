import { ResetPasswordForm } from "@/modules/identity/components/ResetPasswordForm";

export const metadata = {
  title: "Choose a new password | We Dey Ghana",
};

export default function ResetPasswordPage() {
  return (
    <main>
      <h1>Choose a new password</h1>
      <ResetPasswordForm />
    </main>
  );
}
