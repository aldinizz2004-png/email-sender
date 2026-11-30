namespace EmailSender.Api.Services;

public interface IEmailSenderService
{
    Task SendAsync(string to, string subject, string body, CancellationToken cancellationToken);
}
