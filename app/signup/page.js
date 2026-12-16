import { redirect } from 'next/navigation';

// One page handles both. /signup just opens it on the "Create account" tab.
export default function SignupPage() {
  redirect('/login?mode=signup');
}
