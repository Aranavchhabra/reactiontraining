# Put Reaction Training on Google Play

Rules checked on 1 January 2027. Allow at least three weeks, because Google makes new personal accounts run a 14-day test first.

## 1. Try the app on your phone

On an Android phone, open [Newest build](https://github.com/Aranavchhabra/reactiontraining/releases/tag/newest-build) and tap `reaction-training.apk`. Android asks you to allow installs from your browser the first time. If a later build refuses to install, uninstall the old one first. That page appears after the first merge to `main`.

## 2. Open a developer account

Sign up at https://play.google.com/console/signup. Choose **Personal**, pay the one-time fee and verify your identity. Google shows a public developer name on your listing.

## 3. Create the app

In Play Console choose **Create app**: type Game, Free. The name can be up to 30 characters. "Reaction training" is already used by another app, so pick something people can tell apart.

## 4. Fill in the listing

| Field | Use |
|---|---|
| Short description | Sharpen your reactions with twelve short drills, alone or with friends. |
| App icon | `store/icon-512.png` |
| Feature graphic | `store/feature-1024x500.png` |
| Phone screenshots | `store/screenshot-1.png` to `screenshot-5.png` |
| Privacy policy | https://github.com/Aranavchhabra/reactiontraining/blob/main/docs/privacy.md (works once this is merged) |

Full description:

> Twelve short drills that time how fast you see, hear, decide and tap. Each one takes under a minute.
>
> Train alone: light test, start lights, sound, targets, go or stop, color words, number table, quick math, odd one out, middle arrow, stop on the line and tap rush. A new five-drill session every day, with your streak, personal bests and a chart for each drill.
>
> Play together: open a room and race up to seven friends in any city, each on their own phone. Or share one phone: split the screen and go first to five, or pass it between two to six players.
>
> A calm, dark design keeps your eyes on the drill. No ads and no account. Everything except online races works offline.

## 5. Answer the App content forms

- **Ads:** no.
- **App access:** everything is available without a login.
- **Data safety:** yes, the app sends data, because online races share a typed name and race results with the other players. Declare **Name** and **App activity**, both optional, used for app functionality, encrypted in transit and processed only while the race runs. Nothing is stored online.
- **Content rating:** there is no violence or gambling. Say yes when asked whether users can interact, because players see names typed by other people. There is no chat.
- **Target audience:** 13 and over is simplest. Including younger children brings in Google's Families rules.

## 6. Run the closed test

Personal accounts created after 13 November 2023 need **at least 12 testers opted in for 14 days in a row** before the app can go public.

1. Go to **Testing > Closed testing**, create a track and upload the signed `.aab`. Accept **Play App Signing** when asked.
2. Add your testers' Gmail addresses and send them the opt-in link. Aim for 15 or more in case some drop out.
3. Ask them to keep the app installed and play it during the two weeks. Google looks at whether testers used it.

## 7. Go public

When the 14 days are done, choose **Apply for production** on the dashboard and describe your test. Google says this review usually takes up to seven days. Then create a production release.

## Updating the app later

Every upload needs a higher version number, which the cloud build sets for you. To have the build sign the app too, add two repository secrets under **Settings > Secrets and variables > Actions**: `UPLOAD_KEYSTORE_BASE64` (the output of `base64 -w0 upload.jks`, or `base64 -i upload.jks` on a Mac) and `UPLOAD_PASSWORD`. Never commit the key itself.

## Online races and the web version

- Races go through a free Supabase project called `reaction-training`, in your Supabase account. The free plan pauses a project after about a week without use. If online races stop connecting, open https://supabase.com/dashboard, pick the project and restore it. Before a public launch, think about a paid plan, which doesn't pause.
- iPhone and computer players use https://reaction-training-flax.vercel.app/. It is the same `web/` folder, hosted in your Vercel account.

## Sources

- [Testing requirements for new personal accounts](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)
- [Target API level: new apps must target Android 16, which this app does](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en)
