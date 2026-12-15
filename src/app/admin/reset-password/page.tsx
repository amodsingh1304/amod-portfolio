import { redirect } from 'next/navigation';

// Reset links were replaced by emailed codes, entered on the forgot password page.
export default function ResetPasswordPage() {
  redirect('/admin/forgot-password');
}
