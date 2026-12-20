import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";
import { authFormAppearance } from "@/components/auth/appearance";
import { AuthCard } from "@/components/auth/auth-card";
import { adPhoto, photoIds } from "@/lib/data/sample-photos";

export const metadata = { title: "Sign up · AdMuse" };

/** /sign-up: a new account with email and password, or Google. */
export default function SignUpPage() {
  return (
    <AuthCard
      eyebrow="Sign up"
      title="Create your AdMuse account"
      subtitle="Start creating polished product ads in minutes."
      photo={{ src: adPhoto(photoIds.headphones), alt: "Black headphones on a yellow background" }}
      quote="Turn products into stunning ads"
      photoSide="left"
    >
      {/* Clerk's catch-all components read the URL, so they need a Suspense boundary. */}
      <Suspense>
        <SignUp appearance={authFormAppearance} />
      </Suspense>
    </AuthCard>
  );
}
