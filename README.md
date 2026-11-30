# CloudBox

A mobile app (Expo / React Native) for storing files and photos in the cloud.

**Features:** email login, upload any file, photo gallery with full-screen viewer, expiring share links (1 or 7 days), starred items, trash with restore, search by name.

## Setup

1. **Create a Supabase project** at https://supabase.com (free tier is fine).
2. Open **SQL Editor**, paste the contents of `supabase/schema.sql`, and run it. This creates the private `cloudbox` bucket, the `files` table, and security rules so each user only sees their own files.
3. In **Project Settings -> API**, copy the Project URL and the `anon` key into `src/config.js`.
4. (Optional) In **Authentication -> Providers -> Email**, turn off "Confirm email" while testing so sign-up logs you in straight away.
5. Install and run:

   ```
   npm install
   npx expo start
   ```

   Scan the QR code with the **Expo Go** app on your phone.

## How it works

- `src/Browser.js` is one screen reused by all four tabs (Files, Gallery, Starred, Trash).
- Files go to Supabase Storage under `<user-id>/...`; metadata (name, size, starred, trashed) lives in the `files` table.
- Share links are signed URLs that stop working after the chosen time. Anyone with the link can open the file until then.
- "Move to trash" only flags the row. "Delete forever" removes the stored file too.

## Notes

- Uploads are read into memory as base64, so very large files (hundreds of MB) may be slow or fail. Supabase's free tier allows 50 MB per file by default.
- To publish to the app stores later, use Expo EAS Build (`npx eas build`).
