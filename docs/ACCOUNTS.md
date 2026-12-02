# Accounts (Supabase + Google)

When the app is built with a Supabase project configured, users sign in and their workouts are stored
in their account instead of on the device. Without it, the app keeps working in on-device mode.

## How it works

- **Sign-in:** "Continue with Google". Optionally, a 6-digit code sent by email and typed into the app. The code
  option matters on iPhone: a home-screen web app can open Google's page or an email link in Safari,
  which signs in Safari instead of the app.
- **Storage:** one table, `user_data`, with one row per record (settings, templates, each workout, the
  workout in progress). Row-level security means each user can only read and write their own rows.
- **In the app:** `RemoteKV` loads the user's rows into memory, so reads are instant. Writes update memory
  right away and are sent to the server in the background, retried if the connection drops. Only the
  sign-in session is kept on the device.
- **First sign-in:** if the device has workouts from before accounts existed, the app offers to move them
  into the account and then removes them from the device.

## One-time setup

### 1. Create the Supabase project (about 5 minutes)

1. Sign up at supabase.com and create a new project (the free plan is fine). Pick a region near you and save the database password somewhere safe.
2. **Create the table:** open **SQL Editor**, click **New query**, paste the contents of
   `supabase/migrations/0001_user_data.sql`, and click **Run**.
3. **URLs:** go to **Authentication → URL Configuration**:
   - Site URL: `https://haleyfletch.github.io/overload/`
   - Redirect URLs: add `https://haleyfletch.github.io/overload/**`
4. **Email code (optional, skip for now):** Supabase's built-in email sender doesn't allow editing templates,
   and the default email only has a link, which on iPhone opens in Safari instead of the app. To turn on
   email-code sign-in later: add custom SMTP (Authentication → Emails → SMTP settings; a Gmail account with
   an app password works), add `Your Overload code: {{ .Token }}` to the Magic Link template, then set the
   repo variable `EMAIL_CODE_LOGIN` to `true`.
5. **Keys:** go to **Project Settings → API** (or **API Keys**) and copy the **Project URL** and the
   **publishable** (or `anon`) key. Never use the `service_role` / secret key in the app.

### 2. Add Google sign-in (about 10 minutes)

1. In Google Cloud Console (console.cloud.google.com), create a project, for example "Overload".
2. **APIs & Services → OAuth consent screen:** choose *External*, set the app name "Overload" and your
   email, and save. While it's in *Testing*, add your friends' Gmail addresses as test users, or publish it.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID:**
   - Application type: *Web application*
   - Authorized JavaScript origins: `https://haleyfletch.github.io`
   - Authorized redirect URIs: the callback URL shown in Supabase under
     **Authentication → Sign In / Providers → Google**. It looks like `https://<project-ref>.supabase.co/auth/v1/callback`.
4. Copy the **Client ID** and **Client secret** into Supabase (**Authentication → Sign In / Providers → Google**),
   turn the provider on, and save.

### 3. Point the app at the project

Add two repository variables on GitHub: **Settings → Secrets and variables → Actions → Variables → New repository variable**.

| Name                | Value                         |
|---------------------|-------------------------------|
| `SUPABASE_URL`      | the Project URL               |
| `SUPABASE_ANON_KEY` | the publishable / anon key    |

Then re-run the CI workflow (Actions → CI → Run workflow), or push any change. The next deploy shows the sign-in screen.

These two values are designed to be public. Your data is protected by row-level security, not by keeping
them secret. The database password and the `service_role` key must stay private.

## Notes

- **Free plan:** Supabase pauses free projects after about a week with no activity. Opening the app
  regularly keeps it awake, and a paused project can be resumed from the dashboard.
- **Email limits:** Supabase's built-in email sender is rate-limited, to a few emails per hour. That's fine
  for a handful of friends. For more, add your own email provider under Authentication → Emails → SMTP settings.
- **Testing:** the CI smoke test runs in on-device mode by setting `localStorage['overload:localMode'] = '1'`.
