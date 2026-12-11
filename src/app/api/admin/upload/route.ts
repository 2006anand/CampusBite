import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { apiError, apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireRole } from "@/lib/auth/session";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};
const MAX_FILE_BYTES = 3 * 1024 * 1024; // 3MB

function hasValidImageMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  if (mimeType === "image/jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mimeType === "image/webp") {
    return (
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

export async function POST(request: Request) {
  try {
    await requireRole(["ADMIN"]);
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return apiError("Image file is required", 400);
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return apiError("Only JPEG, PNG, and WebP images are allowed", 400);
    }

    if (file.size > MAX_FILE_BYTES) {
      return apiError("Image file must be 3MB or smaller", 400);
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    if (!hasValidImageMagicBytes(buffer, file.type)) {
      return apiError("Invalid image file contents", 400);
    }

    if (isCloudinaryConfigured()) {
      cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET,
      });

      const uploadedUrl = await new Promise<string>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: "campusbite/menu", resource_type: "image" },
          (error, result) => {
            if (error || !result) reject(error ?? new Error("Upload failed"));
            else resolve(result.secure_url);
          }
        );
        stream.end(buffer);
      });

      return apiSuccess({ url: uploadedUrl, provider: "cloudinary" });
    }

    if (process.env.VERCEL === "1" || Boolean(process.env.RAILWAY_ENVIRONMENT)) {
      return apiError(
        "Cloudinary credentials are required for image uploads in cloud deployments (Vercel/Railway). Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.",
        503
      );
    }

    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(uploadsDir, { recursive: true });
    const filename = `${crypto.randomUUID()}${ext}`;
    await fs.writeFile(path.join(uploadsDir, filename), buffer);

    return apiSuccess({ url: `/uploads/${filename}`, provider: "local" });
  } catch (err) {
    return handleApiError(err);
  }
}
