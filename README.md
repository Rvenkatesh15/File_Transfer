# File Manager

A modern, responsive React file-selection and cross-device file transfer application powered by **Vite**, **React**, and **Supabase Storage**.

## Features

- Multi-file selection via **Choose Files** or drag-and-drop
- Supports `ZIP`, `TXT`, `PDF`, `DOC / DOCX`, `CSV`, `JSON`, and `JPG / PNG`
- File-type icons, formatted sizes, validation errors, individual removal, and **Clear All**
- **Cloud Upload & Cross-Device Download (Supabase)**:
  - Upload `.zip` or individual files to Supabase Storage
  - Access the deployed site from any computer to download individual files or click **Download All as ZIP**

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in your Supabase credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   VITE_SUPABASE_BUCKET=transfers
   ```

3. Run the SQL in [supabase/schema.sql](supabase/schema.sql) inside your Supabase **SQL Editor**.

4. Start the development server:
   ```bash
   npm run dev
   ```

## Deploying to Vercel

1. Push this repository to GitHub.
2. Import the repository in Vercel (framework preset: **Vite**).
3. Add these **Environment Variables** in Vercel Project Settings:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_SUPABASE_BUCKET` (`transfers`)
4. Deploy! Files uploaded from one computer will now be available to download from any other computer visiting your Vercel URL.

## Deploying to GitHub Pages (Alternative to Vercel)

If `vercel.app` is blocked on your network (e.g., inside a corporate VDI) while `github.io` is reachable:

1. In your GitHub repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.
2. Open **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_SUPABASE_BUCKET` (set to `transfers`)
3. Push to `main` (or trigger the **Deploy to GitHub Pages** workflow manually under **Actions**).
4. Access the app at `https://rvenkatesh15.github.io/File_Transfer/`.
