// The one configured Cloudinary SDK. Server only: it holds the API secret, so never
// import lib/cloudinary from a client component.

import { v2 as cloudinary } from "cloudinary";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing. Add it to .env (see .env.example).`);
  return value;
}

/** The SDK, configured from .env. Read on each call, so a build without the keys still works. */
export function cloudinaryClient() {
  const cloudName = required("CLOUDINARY_CLOUD_NAME");
  const apiKey = required("CLOUDINARY_API_KEY");
  const apiSecret = required("CLOUDINARY_API_SECRET");
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
  return { cloudinary, cloudName, apiKey, apiSecret };
}
