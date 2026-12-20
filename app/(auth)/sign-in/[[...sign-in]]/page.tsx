import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";
import { authFormAppearance } from "@/components/auth/appearance";
import { AuthCard } from "@/components/auth/auth-card";
import { adPhotos } from "@/lib/data/sample-photos";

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
      photo={{ src: adPhotos.perfume.src, alt: "A perfume bottle on water among white lilies" }}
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
