import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";
import { authFormAppearance } from "@/components/auth/appearance";
import { AuthCard } from "@/components/auth/auth-card";
import { adPhoto, photoIds } from "@/lib/data/sample-photos";

export const metadata = { title: "Sign in · AdMuse" };

/** /sign-in: email and password, or Google. Clerk's own form, our heading. */
export default function SignInPage() {
  return (
    <AuthCard
      eyebrow="Sign in"
      title={
        <>
          Continue
          <br />
          with AdMuse
        </>
      }
      subtitle="Sign in to create, edit, and generate product ads with AI."
      photo={{ src: adPhoto(photoIds.perfumeGold), alt: "A glass perfume bottle in warm light" }}
      quote="Turn your products into stunning ads with AI"
      photoSide="right"
    >
      {/* Clerk's catch-all components read the URL, so they need a Suspense boundary. */}
      <Suspense>
        <SignIn appearance={authFormAppearance} />
      </Suspense>
    </AuthCard>
  );
}
