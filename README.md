# AJAX Email Sender

A small full-stack app that sends email without reloading the page.

- **Frontend:** HTML, Bootstrap 5, TypeScript. Sends JSON to the API with the Fetch API.
- **Backend:** ASP.NET Core Web API (.NET 10). A reusable `EmailSenderService` delivers the message over SMTP.

The SMTP credentials live only on the backend (user-secrets or environment variables). They are never sent to the browser and never committed.

## Project structure

```
email-sender/
├── backend/EmailSender.Api/
│   ├── Controllers/EmailsController.cs   POST /api/emails/send
│   ├── Services/                         IEmailSenderService + EmailSenderService (SMTP)
│   ├── Models/                           request and response DTOs with validation attributes
│   ├── Options/SmtpOptions.cs            strongly typed SMTP settings
│   ├── Exceptions/EmailExceptions.cs     configuration and delivery errors
│   ├── Program.cs                        DI, CORS, ProblemDetails, health endpoint
│   └── appsettings.json                  non-secret settings only
└── frontend/
    ├── index.html
    ├── css/styles.css
    └── src/                              api.ts, ui.ts, validation.ts, types.ts, main.ts
```

## API

`POST /api/emails/send`

```json
{ "to": "name@example.com", "subject": "Hello", "body": "Message text" }
```

| Status | When | Body |
|---|---|---|
| 200 | Email handed to the SMTP server | `{ "success": true, "message": "Email sent to ..." }` |
| 400 | Missing or invalid field, or malformed JSON | ProblemDetails with an `errors` map per field |
| 502 | SMTP rejected the message, login failed or timed out | ProblemDetails with a readable `detail` |
| 503 | SMTP username or password is not configured | ProblemDetails |
| 500 | Any other unexpected error | ProblemDetails |

`GET /api/health` returns `{ "status": "ok" }`. The frontend uses it for the API status badge.

Validation rules: recipient is required, a valid email, at most 254 characters. Subject is required, one line, at most 200 characters. Body is required, at most 10000 characters. The same rules run in the browser first and on the server again.

## Run it

### 1. Create a Gmail App Password

A normal Gmail password does not work for SMTP.

1. Open your Google Account, then Security.
2. Turn on 2-Step Verification.
3. Search for "App passwords", create one named `email-sender`, and copy the 16 characters.

### 2. Start the backend

Check the SDK first: `dotnet --version` should print 10.x. If you have a different SDK, change `TargetFramework` in `EmailSender.Api.csproj` to match it.

```bash
cd backend/EmailSender.Api
dotnet user-secrets set "Smtp:UserName" "your.address@gmail.com"
dotnet user-secrets set "Smtp:Password" "your16charapppassword"
dotnet run --launch-profile http
```

The API listens on `http://localhost:5080`. User-secrets are stored outside the project folder, so nothing sensitive can reach Git.

Environment variables work as well: `Smtp__UserName` and `Smtp__Password`.

### 3. Start the frontend

```bash
cd frontend
npm install
npm run build
npm run web
```

Open `http://localhost:5500`. The badge in the top bar turns green when the API is reachable.

### Try the API directly

```bash
curl -i -X POST http://localhost:5080/api/emails/send \
  -H "Content-Type: application/json" \
  -d '{"to":"name@example.com","subject":"Test","body":"Hello"}'
```

Send an invalid address to see the 400 response with per-field errors.

## Design notes

- `EmailSenderService` is registered behind `IEmailSenderService`, so any controller can reuse it and tests can replace it.
- SMTP errors are translated into short messages for the user. The raw exception is only written to the server log.
- The controller returns `ProblemDetails`, and the frontend reads `detail` and the `errors` map from it.
- CORS allows only the frontend origins listed in `Cors:AllowedOrigins`.
- The form is wrapped in a `fieldset` that is disabled while a request is running, and a state flag blocks any second submit, so one click means one email.
- The request has a 20 second timeout on the client and 15 seconds on the SMTP call.
- No jQuery and no third-party email API.
