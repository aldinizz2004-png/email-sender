using System.Net;
using System.Net.Mail;
using System.Text;
using EmailSender.Api.Exceptions;
using EmailSender.Api.Options;
using Microsoft.Extensions.Options;

namespace EmailSender.Api.Services;

public sealed class EmailSenderService(
    IOptions<SmtpOptions> options,
    ILogger<EmailSenderService> logger) : IEmailSenderService
{
    private readonly SmtpOptions _smtp = options.Value;

    public async Task SendAsync(string to, string subject, string body, CancellationToken cancellationToken)
    {
        if (!_smtp.IsConfigured)
        {
            logger.LogError("SMTP credentials are missing. Set Smtp:UserName and Smtp:Password with user-secrets.");
            throw new EmailConfigurationException("The email service is not configured.");
        }

        using var message = BuildMessage(to, subject, body);
        using var client = BuildClient();
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(_smtp.TimeoutSeconds));

        try
        {
            await client.SendMailAsync(message, timeout.Token);
            logger.LogInformation("Email sent to {Recipient}.", to);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning("SMTP server did not answer within {Seconds} seconds.", _smtp.TimeoutSeconds);
            throw new EmailDeliveryException("The mail server took too long to respond.");
        }
        catch (SmtpException ex)
        {
            logger.LogError(ex, "SMTP error {StatusCode} while sending to {Recipient}.", ex.StatusCode, to);
            throw new EmailDeliveryException(DescribeSmtpError(ex), ex);
        }
        catch (InvalidOperationException ex)
        {
            logger.LogError(ex, "SMTP client is in an invalid state.");
            throw new EmailDeliveryException("The mail server could not deliver the message.", ex);
        }
    }

    private MailMessage BuildMessage(string to, string subject, string body)
    {
        var message = new MailMessage
        {
            From = new MailAddress(_smtp.SenderAddress, _smtp.FromName, Encoding.UTF8),
            Subject = subject,
            SubjectEncoding = Encoding.UTF8,
            Body = body,
            BodyEncoding = Encoding.UTF8,
            IsBodyHtml = false
        };
        message.To.Add(new MailAddress(to));
        return message;
    }

    private SmtpClient BuildClient() => new(_smtp.Host, _smtp.Port)
    {
        EnableSsl = _smtp.EnableSsl,
        DeliveryMethod = SmtpDeliveryMethod.Network,
        UseDefaultCredentials = false,
        Credentials = new NetworkCredential(_smtp.UserName, _smtp.Password)
    };

    private static bool IsAuthenticationError(SmtpException ex) =>
        ex.Message.Contains("Authentication", StringComparison.OrdinalIgnoreCase) ||
        ex.Message.Contains("5.7.8", StringComparison.Ordinal) ||
        ex.Message.Contains("5.7.0", StringComparison.Ordinal);

    private static string DescribeSmtpError(SmtpException ex) => ex.StatusCode switch
    {
        _ when IsAuthenticationError(ex) =>
            "The mail server rejected the sign in. Check the SMTP username and App Password.",
        SmtpStatusCode.MustIssueStartTlsFirst or SmtpStatusCode.ClientNotPermitted =>
            "The mail server requires a secure, signed in connection. Check the SMTP settings.",
        SmtpStatusCode.MailboxUnavailable or SmtpStatusCode.MailboxNameNotAllowed =>
            "The recipient address was rejected by the mail server.",
        SmtpStatusCode.ServiceNotAvailable or SmtpStatusCode.ServiceClosingTransmissionChannel =>
            "The mail server is not available right now. Try again later.",
        _ => "The mail server could not deliver the message."
    };
}
