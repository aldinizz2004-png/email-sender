using System.ComponentModel.DataAnnotations;

namespace EmailSender.Api.Models;

public sealed class SendEmailRequest
{
    [Required(ErrorMessage = "Recipient email is required.")]
    [EmailAddress(ErrorMessage = "Enter a valid email address.")]
    [StringLength(254, ErrorMessage = "Recipient email is too long.")]
    public string? To { get; set; }

    [Required(ErrorMessage = "Subject is required.")]
    [StringLength(200, ErrorMessage = "Subject must be 200 characters or fewer.")]
    [RegularExpression(@"^[^\r\n]*$", ErrorMessage = "Subject must be a single line.")]
    public string? Subject { get; set; }

    [Required(ErrorMessage = "Email body is required.")]
    [StringLength(10000, ErrorMessage = "Email body must be 10000 characters or fewer.")]
    public string? Body { get; set; }
}
