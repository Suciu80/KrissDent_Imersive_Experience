# Google Cloud Translation

Products Admin sends Romanian names and descriptions to Cloud Translation API and keeps English, Hungarian, and Italian editable before they are saved. Credentials stay in server environment variables. The browser never receives them.

The application does not create a Google project, enable an API, or turn on billing. Do those steps in Google Cloud Console. Until `GOOGLE_CLOUD_PROJECT` and a server credential are set, or `TRANSLATION_API_KEY` is set, Products Admin shows that translation is not configured and does not call Google.

The application stops at 400,000 source characters in a calendar month. Each target language counts separately, so one Romanian word sent to English, Hungarian, and Italian counts three times. Saved translations of the same Romanian text are reused. Names that still contain both Romanian and Hungarian are not sent until those portions are confirmed in Products.

## Preferred authentication

Use a service account. It works on this Windows machine through a key file, and in production through the platform service account.

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select a project. Copy its project id.
3. Open Billing and attach a billing account to that project. Cloud Translation is a paid API. Skip this only if you are not ready to make requests.
4. Open APIs & Services, then Library. Search for **Cloud Translation API** (`translate.googleapis.com`). Enable that API. Do not enable an unofficial translate endpoint.
5. Open IAM & Admin, then Service Accounts. Create a service account, for example `csikisor-translation`.
6. Grant that account the role **Cloud Translation API User** (`roles/cloudtranslate.user`).
7. Open the service account, then Keys, then Add key, then JSON. Download the key once.
8. Store the JSON file outside this repository, for example `C:\Users\suciu\.config\csikisor\translation-service-account.json`. Do not put it in the project and do not commit it.
9. In gitignored `.env.local`, set:

```
GOOGLE_CLOUD_PROJECT=your-project-id
GOOGLE_APPLICATION_CREDENTIALS=C:\Users\suciu\.config\csikisor\translation-service-account.json
```

Leave `TRANSLATION_API_KEY` and `TRANSLATION_API_URL` empty when the service account is used. The server calls `https://translation.googleapis.com/v3/projects/{project}/locations/global:translateText` with an OAuth token created from the key file.

On Cloud Run or another Google runtime, attach the same service account to the service and set only `GOOGLE_CLOUD_PROJECT`. The server then uses the runtime identity. Do not copy the JSON key into the production image.

Restart the development server after changing `.env.local`. This application does not restart it for you.

## API key alternative

Cloud Translation Basic accepts an API key. Use this only when a service account is not available.

1. Complete the project, billing, and Cloud Translation API steps above.
2. Open APIs & Services, then Credentials, then Create credentials, then API key.
3. Edit the key. Under API restrictions, restrict it to Cloud Translation API.
4. In `.env.local`, set `TRANSLATION_API_KEY` to that key.
5. Set `TRANSLATION_API_URL` to `https://translation.googleapis.com/language/translate/v2`, or leave it empty. An empty URL uses that official address.
6. Do not put the key in client code, a commit, or a log. Restart the development server.

The server sends the key in the `x-goog-api-key` header, not in the browser.

## What an administrator does next

Open Products. The translation panel shows the characters used this month. Translate one product, edit the English, Hungarian, and Italian fields if needed, then save that product. For many products, choose Prepare preview, edit the rows, confirm, and then save. Saving does not call Google again.
